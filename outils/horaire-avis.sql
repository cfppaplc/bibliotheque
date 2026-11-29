-- Métier+ · Avis au prof selon l'horaire (29 nov.)
-- Jeremy : « Maintenant tu vas pouvoir déduire à qui envoyer les notifications des commandes et des absences avec l'horaire. »
--
-- Avant : nouvelle commande + rappel de 5 min → l'enseignant choisi par l'élève (« Avec qui es-tu ? », panier.avis_a),
--         sinon le propriétaire du groupe + ses collègues (panier.ens + panier.profs). Absence → tous les enseignants choisis (absence.profs).
-- Maintenant : au moment de l'envoi, si l'horaire dit qu'un enseignant donne un cours à CE groupe EN CE MOMENT (heure de Montréal,
--   15 min de marge avant le début, jusqu'à la fin de la case), qu'il a un compte, qu'il fait partie des enseignants de la commande
--   (ens + profs) ou de l'absence (profs, donc il peut la lire), et qu'il a un appareil abonné aux avis → l'avis va à lui seul.
--   Sinon (plage verte, congé, pédago, soir sans prof, horaire pas chargé, prof sans compte ou sans abonnement, réglage désactivé)
--   → comportement d'avant, inchangé (repli). Le rappel de 5 min garde le destinataire choisi (même colonne avis_a).
--   Les autres enseignants voient toujours la commande et l'absence dans leurs pages : seul l'avis change.
--
-- L'horaire du site est chiffré dans le navigateur : le serveur ne le lit pas. outils/horaire-outlook.py écrit aussi un petit fichier
-- d'insertion (HORS du dépôt : /home/claude/originaux/horaires/horaire-prof-<date>.sql) avec seulement : groupe, date, plage, début, fin,
-- identifiant du compte de l'enseignant (aucun module, local, note ni élève). Table fermée (RLS sans politique, aucun droit à anon).
--
-- Ordre : exécuter APRÈS outils/securite-28nov.sql (table enseignants, admin_ok, mp_avis, audit_noter). Idempotent (relançable).
-- Ne modifie aucune fonction existante : deux déclencheurs BEFORE INSERT (panier, absence) choisissent le destinataire.
-- Puis : exécuter le fichier horaire-prof-<date>.sql, et redéployer la fonction panier-avis (branche absence : avis_a).

-- ---------------------------------------------------------------------------------------------------------------------
-- 1. Tables (fermées)
-- ---------------------------------------------------------------------------------------------------------------------
create table if not exists public.horaire_prof (
  groupe text not null,                 -- code du groupe de l'horaire (ex. 2608PLC1)
  d      date not null,                 -- jour
  plage  text not null check (plage in ('am', 'pm', 'soir', 'jour')),
  debut  time not null,
  fin    time not null,
  ens    text not null,                 -- identifiant du compte de l'enseignant (ex. jeremy.raymond)
  primary key (groupe, d, debut)
);
alter table public.horaire_prof enable row level security;
revoke all on public.horaire_prof from public, anon, authenticated;

create table if not exists public.horaire_avis_reglage (
  id     int primary key default 1 check (id = 1),
  actif  boolean not null default true,  -- Administration → Site : « Avis au prof selon l'horaire »
  maj    date,                           -- date de l'horaire chargé (champ maj de horaire-outlook.py)
  charge timestamptz,                    -- moment du chargement dans Supabase
  n      int not null default 0          -- nombre de cases chargées
);
insert into public.horaire_avis_reglage (id) values (1) on conflict (id) do nothing;
alter table public.horaire_avis_reglage enable row level security;
revoke all on public.horaire_avis_reglage from public, anon, authenticated;

alter table public.absence add column if not exists avis_a text;   -- enseignant avisé selon l'horaire (null = tous les enseignants choisis)

-- ---------------------------------------------------------------------------------------------------------------------
-- 2. Choix de l'enseignant
-- ---------------------------------------------------------------------------------------------------------------------
-- clé de groupe : « 2608PLCA1 », « 2608PLC1 », « 2608 PLC-1 » → 2608PLC (même cohorte); autre code → code sans espaces ni tirets
create or replace function public.hp_cle(g text) returns text language sql immutable as $$
  select coalesce(substring(upper(regexp_replace(coalesce(g, ''), '[^A-Za-z0-9]', '', 'g')) from '^([0-9]{4}PLC)'),
                  upper(regexp_replace(coalesce(g, ''), '[^A-Za-z0-9]', '', 'g')));
$$;

-- enseignant (compte existant) qui a ce groupe à ce moment selon l'horaire; null = aucun (repli)
create or replace function public.prof_du_moment(p_groupe text, p_quand timestamptz default now())
returns text language sql stable security definer set search_path = public, extensions as $$
  with l as (select (coalesce(p_quand, now()) at time zone 'America/Montreal') as t)
  select h.ens from public.horaire_prof h, l
   where coalesce((select actif from public.horaire_avis_reglage where id = 1), true)
     and coalesce(p_groupe, '') <> '' and public.hp_cle(h.groupe) = public.hp_cle(p_groupe)
     and h.d = l.t::date
     and l.t::time >= h.debut - interval '15 minutes' and l.t::time < h.fin
     and exists (select 1 from public.enseignants e where e.id = h.ens)
   order by (l.t::time >= h.debut) desc, h.debut desc
   limit 1;
$$;

-- même chose, mais seulement s'il fait partie des enseignants donnés (p_parmi) et qu'il a un appareil abonné aux avis
create or replace function public.prof_a_aviser(p_groupe text, p_parmi text[], p_quand timestamptz default now())
returns text language plpgsql stable security definer set search_path = public, extensions as $$
declare h text := public.prof_du_moment(p_groupe, p_quand);
begin
  if h is null or not (h = any(coalesce(p_parmi, '{}'))) then return null; end if;
  if not exists (select 1 from public.panier_prof where ens = h and jsonb_array_length(abonnements) > 0) then return null; end if;
  return h;
end $$;

revoke all on function public.hp_cle(text), public.prof_du_moment(text, timestamptz), public.prof_a_aviser(text, text[], timestamptz) from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------------------------------
-- 3. Déclencheurs (indépendants des versions de panier_envoyer et absence_signaler)
-- ---------------------------------------------------------------------------------------------------------------------
-- Commande : avis_a = prof du moment. Si l'élève avait choisi un enseignant SANS abonnement, panier_envoyer n'appellera pas
-- l'avis (son test porte sur le choix de l'élève) : on l'appelle ici (envoyé après la validation; la fonction ne l'envoie qu'une fois).
create or replace function public.panier_avis_horaire() returns trigger language plpgsql security definer set search_path = public, extensions as $$
declare h text;
begin
  if coalesce(new.etat, 'attente') <> 'attente' then return new; end if;
  h := public.prof_a_aviser(new.groupe, array[new.ens] || coalesce(new.profs, '{}'), coalesce(new.t, now()));
  if h is not null and h is distinct from new.avis_a then
    if new.avis_a is not null and not exists (select 1 from public.panier_prof where ens = new.avis_a and jsonb_array_length(abonnements) > 0) then
      perform public.mp_avis(jsonb_build_object('id', new.id));
    end if;
    new.avis_a := h;
  end if;
  return new;
exception when others then return new;   -- jamais bloquer une commande à cause de l'horaire
end $$;
drop trigger if exists panier_avis_horaire on public.panier;
create trigger panier_avis_horaire before insert on public.panier for each row execute function public.panier_avis_horaire();

-- Absence : avis_a = prof du moment s'il est parmi les enseignants choisis (il a l'enveloppe chiffrée); absence_signaler
-- appelle l'avis dès qu'un des enseignants choisis est abonné, ce qui est le cas du prof du moment.
create or replace function public.absence_avis_horaire() returns trigger language plpgsql security definer set search_path = public, extensions as $$
begin
  new.avis_a := public.prof_a_aviser(new.groupe, new.profs, coalesce(new.t, now()));
  return new;
exception when others then new.avis_a := null; return new;
end $$;
drop trigger if exists absence_avis_horaire on public.absence;
create trigger absence_avis_horaire before insert on public.absence for each row execute function public.absence_avis_horaire();

revoke all on function public.panier_avis_horaire(), public.absence_avis_horaire() from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------------------------------
-- 4. Administration → Site : interrupteur et date de l'horaire chargé (administrateur avec sa clé d'approbation)
-- ---------------------------------------------------------------------------------------------------------------------
create or replace function public.horaire_avis_etat(p_ens text, p_jeton text) returns jsonb
language plpgsql stable security definer set search_path = public, extensions as $$
declare r public.horaire_avis_reglage;
begin
  if not public.admin_ok(p_ens, p_jeton) then return null; end if;
  select * into r from public.horaire_avis_reglage where id = 1;
  return jsonb_build_object('actif', coalesce(r.actif, true), 'maj', r.maj, 'charge', r.charge, 'n', coalesce(r.n, 0),
    'fin', (select max(d) from public.horaire_prof));
end $$;

create or replace function public.horaire_avis_regler(p_ens text, p_jeton text, p_actif boolean) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
begin
  if p_actif is null or not public.admin_ok(p_ens, p_jeton) then return false; end if;
  insert into public.horaire_avis_reglage (id, actif) values (1, p_actif) on conflict (id) do update set actif = excluded.actif;
  perform public.audit_noter(case when p_actif then 'horaire_avis_on' else 'horaire_avis_off' end, p_ens, null);
  return true;
end $$;

revoke all on function public.horaire_avis_etat(text, text), public.horaire_avis_regler(text, text, boolean) from public;
grant execute on function public.horaire_avis_etat(text, text), public.horaire_avis_regler(text, text, boolean) to anon, authenticated;
