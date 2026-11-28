-- Métier+ · Sécurité du serveur (28 nov. 2026)
-- À exécuter UNE fois dans Supabase → SQL Editor → Run, APRÈS (dans cet ordre) :
--   outils/magasin-boites.sql, outils/magasin-avis-prof.sql, outils/magasin-rappel.sql.
-- Le fichier peut être relancé sans danger (idempotent) : « if not exists », « create or replace », « on conflict do nothing ».
-- Il prend la DERNIÈRE définition de chaque fonction (tous les fichiers outils/*.sql) et la remplace par une version plus stricte.
--
-- Étapes manuelles AVANT d'exécuter (la valeur est choisie par Jérémy; elle n'est écrite dans aucun fichier) :
--   1. Supabase → SQL Editor :  select vault.create_secret('<valeur choisie>', 'mp_secret');
--      (secret partagé entre la base et la fonction « panier-avis »; sans lui, aucun avis ne part : voir mp_avis plus bas)
--   2. Supabase → Edge Functions → Secrets : MP_SECRET = la même valeur.
--   3. (facultatif, pour la tâche planifiée) select vault.create_secret('<autre valeur, 24 caractères ou plus>', 'mp_lecture');
-- APRÈS l'exécution : redéployer la fonction panier-avis (outils/supabase/panier-avis/index.ts).
--
-- Résumé :
--   B. table enseignants (seuls ces comptes peuvent avoir une clé d'approbation), administrateurs, enseignant_ajouter,
--      NIP du comptoir protégé (10 erreurs en 15 min = pause de 15 min), lectures réservées (boîte, journal, pièces à commander),
--      cartes publiées par un enseignant seulement, carte d'essai limitée au groupe ESSAI et aux administrateurs.
--   C. avis : un secret partagé (mp_avis) + drapeaux « déjà avisé » (un rejeu ne renvoie rien).
--   D. plafonds (journal, boîte, coffre, statistiques), journal des approbations (audit, 1 an), sauvegarde sans jeton en clair.

create extension if not exists pg_net;
create extension if not exists pgcrypto with schema extensions;

-- =====================================================================================================================
-- B1. Comptes enseignants connus du serveur (identifiants seulement, aucun nom). Rempli avec comptes.json du 28 nov.
--     (comptes non élèves; admin = admin:true). Les comptes de groupe d'élèves n'y sont pas.
-- =====================================================================================================================
create table if not exists public.enseignants (
  id    text primary key,
  admin boolean not null default false,
  t     timestamptz not null default now()
);
alter table public.enseignants enable row level security;   -- aucune règle : lisible seulement par les fonctions ci-dessous
revoke all on public.enseignants from anon, authenticated;
grant all on public.enseignants to service_role;             -- la fonction panier-avis y lit les administrateurs
insert into public.enseignants (id, admin) values
  ('jeremy.raymond', true),
  ('michel.beauchesne', false),
  ('claude.assistant', false),
  ('mathieu.ouellet', false),
  ('marc.michaud', false)
on conflict (id) do nothing;

-- Journal des approbations (D) : qui a fait quoi, quand. Aucune donnée d'élève sauf son code à 5 chiffres. Gardé 1 an.
create table if not exists public.audit (
  id     bigint generated always as identity primary key,
  t      timestamptz not null default now(),
  action text not null,     -- panier_approuve | panier_refuse | nip_defini | enseignant_ajoute | enseignant_modifie | carte_publiee | carte_remplacee
  ens    text,              -- compte enseignant qui a agi
  cible  text               -- code de l'élève, compte ajouté, ou rien
);
create index if not exists audit_t on public.audit (t);
alter table public.audit enable row level security;
revoke all on public.audit from anon, authenticated;

create or replace function public.audit_noter(p_action text, p_ens text, p_cible text)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into public.audit (action, ens, cible) values (left(p_action, 40), left(p_ens, 60), left(p_cible, 80));
  delete from public.audit where t < now() - interval '1 year';
end $$;

-- Clé d'approbation : seulement pour un compte de la table enseignants (remplace la version de magasin.sql)
create or replace function public.panier_prof_ok(p_ens text, p_jeton text) returns boolean language sql stable security definer set search_path = public, extensions as $$
  select exists (select 1 from public.panier_prof p join public.enseignants e on e.id = p.ens
                 where p.ens = p_ens and p.jeton_h = public.panier_h(p_jeton));
$$;
-- administrateur : clé d'approbation valide ET enseignants.admin
create or replace function public.admin_ok(p_ens text, p_jeton text) returns boolean language sql stable security definer set search_path = public, extensions as $$
  select public.panier_prof_ok(p_ens, p_jeton) and exists (select 1 from public.enseignants where id = p_ens and admin);
$$;
-- lecture des rapports (boîte, journal) : un administrateur, ou la clé de lecture « mp_lecture » du coffre Supabase
-- (pour la tâche planifiée : p_ens = 'lecture', p_jeton = cette clé; elle ne permet rien d'autre que lire)
create or replace function public.lecture_ok(p_ens text, p_jeton text) returns boolean language plpgsql stable security definer set search_path = public, extensions as $$
begin
  if p_ens = 'lecture' then
    return length(coalesce(p_jeton, '')) >= 24 and exists (select 1 from vault.decrypted_secrets where name = 'mp_lecture' and decrypted_secret = p_jeton);
  end if;
  return public.admin_ok(p_ens, p_jeton);
exception when others then return false;   -- coffre (vault) absent : seulement les administrateurs
end $$;

-- premier réglage de la clé d'approbation : refusé pour un compte inconnu du serveur (même logique que magasin.sql sinon)
create or replace function public.panier_prof_regler(p_ens text, p_jeton text, p_sujet text)
returns boolean language plpgsql security definer set search_path = public, extensions as $$
declare h text := public.panier_h(p_jeton);
begin
  if p_ens !~ '^[a-z0-9._-]{3,60}$' or length(coalesce(p_jeton, '')) < 24 or (p_sujet is not null and p_sujet !~ '^[A-Za-z0-9_-]{16,64}$') then return false; end if;
  if not exists (select 1 from public.enseignants where id = p_ens) then return false; end if;
  insert into public.panier_prof (ens, jeton_h, sujet) values (p_ens, h, p_sujet) on conflict (ens) do nothing;
  update public.panier_prof set sujet = p_sujet, t = now() where ens = p_ens and jeton_h = h;
  return found;
end; $$;

-- Nettoyage : les clés d'approbation (et leurs appareils abonnés) de comptes qui ne sont pas des enseignants sont effacées.
-- Ex. : un identifiant inventé qui s'était donné une clé avant cette mise à jour. Les vrais enseignants ne perdent rien.
delete from public.panier_prof where ens not in (select id from public.enseignants);

-- Ajouter (ou changer) un enseignant : par un administrateur avec sa clé d'approbation (Administration → Publier)
create or replace function public.enseignant_ajouter(p_admin text, p_jeton text, p_id text, p_admin_flag boolean)
returns boolean language plpgsql security definer set search_path = public, extensions as $$
declare avant public.enseignants;
begin
  if not public.admin_ok(p_admin, p_jeton) or coalesce(p_id, '') !~ '^[a-z0-9._-]{3,60}$' or p_id = 'lecture' then return false; end if;
  if p_id = p_admin and not coalesce(p_admin_flag, false) then return false; end if;   -- un administrateur ne se retire pas lui-même ses droits
  select * into avant from public.enseignants where id = p_id;
  if not found then
    insert into public.enseignants (id, admin) values (p_id, coalesce(p_admin_flag, false));
    perform public.audit_noter('enseignant_ajoute', p_admin, p_id);
  elsif avant.admin is distinct from coalesce(p_admin_flag, false) then
    update public.enseignants set admin = coalesce(p_admin_flag, false) where id = p_id;
    perform public.audit_noter('enseignant_modifie', p_admin, p_id);
  end if;
  return true;
end $$;

-- =====================================================================================================================
-- C1. Avis : un seul chemin vers la fonction panier-avis, avec le secret partagé lu dans le coffre (vault) de Supabase.
--     Sans secret « mp_secret », rien ne part (avertissement dans les journaux de la base) : la fonction refuserait de toute façon.
-- =====================================================================================================================
create or replace function public.mp_avis(p_body jsonb) returns void language plpgsql security definer set search_path = public, extensions as $$
declare s text;
begin
  begin
    select decrypted_secret into s from vault.decrypted_secrets where name = 'mp_secret' limit 1;
  exception when others then s := null;
  end;
  if s is null then raise warning 'mp_avis : secret « mp_secret » absent du coffre Supabase (vault); avis non envoyé'; return; end if;
  perform net.http_post(url := 'https://nhxhfiaznuifcbobjuuv.supabase.co/functions/v1/panier-avis',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-mp-secret', s), body := p_body);
end $$;

-- drapeaux « déjà avisé » : la fonction panier-avis les met à true avant d'envoyer (un rejeu ne renvoie rien)
alter table public.absence      add column if not exists avise boolean not null default false;
alter table public.magasin_avis add column if not exists avise boolean not null default false;
alter table public.boite        add column if not exists avise boolean not null default false;
alter table public.panier       add column if not exists avise_comptoir boolean not null default false;
alter table public.panier       add column if not exists avise_rappel boolean not null default false;
-- colonnes des fichiers du 28 nov. (sans effet si déjà là : ce fichier ne plante pas si l'un d'eux a été oublié)
alter table public.panier add column if not exists avis_a text;
alter table public.panier add column if not exists rappel boolean not null default false;
alter table public.panier add column if not exists lieu text;
alter table public.panier add column if not exists avise_pret boolean not null default false;
alter table public.panier add column if not exists t_recupere timestamptz;
-- les avis déjà envoyés avant aujourd'hui ne doivent plus repartir
update public.absence set avise = true where not avise and t < now() - interval '10 minutes';
update public.magasin_avis set avise = true where not avise and t < now() - interval '10 minutes';
update public.boite set avise = true where not avise and t < now() - interval '10 minutes';
update public.panier set avise_comptoir = true where not avise_comptoir and etat <> 'attente' and t_app < now() - interval '10 minutes';
update public.panier set avise_rappel = true where not avise_rappel and rappel;

-- =====================================================================================================================
-- B2. Carte de l'élève. carte_reelle_ok = la vraie carte (code + clé secrète), sans le code d'essai.
--     Le code d'essai de l'administrateur (absence_carte_ok, absences.sql) reste accepté pour lire ou annuler ses propres essais,
--     mais une commande ou une absence d'essai n'est acceptée que pour le groupe « ESSAI » et vers des administrateurs :
--     quelqu'un qui retrouve ce code ne peut plus envoyer de commandes ni d'absences aux autres enseignants.
-- =====================================================================================================================
create or replace function public.carte_reelle_ok(p_code text, p_cle text) returns boolean language sql stable security definer set search_path = public, extensions as $$
  select p_code ~ '^[0-9]{5}$' and exists (select 1 from public.carte_code where code = p_code
    and jeton = encode(extensions.digest('metier+|carte-code-jeton|' || p_code || '|' || upper(coalesce(p_cle, '')), 'sha256'), 'hex'));
$$;
create or replace function public.carte_dest_ok(p_code text, p_cle text, p_groupe text, p_dest text[]) returns boolean language sql stable security definer set search_path = public, extensions as $$
  select public.carte_reelle_ok(p_code, p_cle) or (p_groupe = 'ESSAI' and coalesce(array_length(p_dest, 1), 0) > 0
    and not exists (select 1 from unnest(p_dest) x where not exists (select 1 from public.enseignants e where e.id = x and e.admin)));
$$;

-- Publier la carte (registre, carte perdue) : seulement un enseignant avec sa clé d'approbation (p_ens, p_ens_jeton).
-- L'ancienne signature (n'importe qui pouvait publier une carte pour un code encore libre) est retirée.
drop function if exists public.carte_code_ecrire(text, text, text, text, text);
drop function if exists public.carte_code_ecrire(text, text, text, text);
create or replace function public.carte_code_ecrire(p_ens text, p_ens_jeton text, p_code text, p_jeton text, p_nouveau text default null, p_data text default null, p_ph text default null)
returns boolean language plpgsql security definer set search_path = public, extensions as $$
declare avant text;
begin
  if not public.panier_prof_ok(p_ens, p_ens_jeton) then return false; end if;
  if coalesce(p_code, '') !~ '^[0-9]{5}$' or length(coalesce(p_data, '')) > 2000 or length(coalesce(p_jeton, '')) <> 64
     or (p_nouveau is not null and length(p_nouveau) <> 64) or (p_ph is not null and length(p_ph) <> 64) then return false; end if;
  select jeton into avant from public.carte_code where code = p_code;
  insert into public.carte_code (code, jeton, data, ph) values (p_code, coalesce(p_nouveau, p_jeton), p_data, p_ph)
  on conflict (code) do update set jeton = excluded.jeton, data = excluded.data, ph = excluded.ph, maj = now()
    where carte_code.jeton = p_jeton or carte_code.jeton = coalesce(p_nouveau, p_jeton);
  if not found then return false; end if;
  if avant is distinct from coalesce(p_nouveau, p_jeton) then
    perform public.audit_noter(case when avant is null then 'carte_publiee' else 'carte_remplacee' end, p_ens, p_code);
  end if;
  return true;
end $$;

-- =====================================================================================================================
-- B3. Magasin : commande de l'élève (dernière version : magasin-avis-prof.sql, avec p_cle et p_avis).
--     p_ens doit être un enseignant; p_profs et p_avis ne gardent que des enseignants existants; avis par mp_avis.
-- =====================================================================================================================
drop function if exists public.panier_envoyer(text, text, text, text, jsonb, text, text, text[]);   -- ancienne enveloppe (déjà retirée par magasin-avis-prof.sql)
drop function if exists public.panier_envoyer(text, text, text, jsonb, text, text, text[]);         -- ancienne version interne, plus appelée depuis magasin-avis-prof.sql
create or replace function public.panier_envoyer(p_ens text, p_groupe text, p_code text, p_cle text, p_items jsonb, p_note text default null, p_prenom text default null, p_profs text[] default null, p_avis text default null)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare r public.panier; n int := jsonb_array_length(coalesce(p_items, '[]'::jsonb)); pr text := left(split_part(trim(coalesce(p_prenom, '')), ' ', 1), 20);
  pf text[] := array(select distinct x from unnest(coalesce(p_profs, '{}')) x
                     where x ~ '^[a-z0-9._-]{3,60}$' and x <> p_ens and exists (select 1 from public.enseignants e where e.id = x) limit 8);
  av text;
begin
  if not public.absence_carte_ok(p_code, p_cle) then return jsonb_build_object('ok', false, 'err', 'carte'); end if;
  if p_ens !~ '^[a-z0-9._-]{3,60}$' or p_code !~ '^[0-9]{5}$' or length(coalesce(p_groupe, '')) not between 1 and 60 or n < 1 or n > 80 or length(coalesce(p_note, '')) > 300
     or not exists (select 1 from public.enseignants where id = p_ens) then
    return jsonb_build_object('ok', false, 'err', 'panier refusé'); end if;
  if not public.carte_dest_ok(p_code, p_cle, p_groupe, array[p_ens] || pf) then return jsonb_build_object('ok', false, 'err', 'carte'); end if;   -- carte d'essai : groupe ESSAI, administrateurs
  if (select count(*) from public.panier where ens = p_ens and code = p_code and etat = 'attente') >= 2 then
    return jsonb_build_object('ok', false, 'err', 'trop de paniers en attente'); end if;
  if (select count(*) from public.panier where t > now() - interval '1 hour') >= 300 then
    return jsonb_build_object('ok', false, 'err', 'magasin trop occupé'); end if;
  av := case when p_avis = p_ens or p_avis = any(pf) then p_avis end;
  insert into public.panier (ens, groupe, code, items, note, prenom, profs, avis_a) values (p_ens, p_groupe, p_code, p_items, nullif(trim(p_note), ''), nullif(pr, ''), pf, av) returning * into r;
  if exists (select 1 from public.panier_prof where (case when av is not null then ens = av else (ens = p_ens or ens = any(pf)) end) and jsonb_array_length(abonnements) > 0) then
    perform public.mp_avis(jsonb_build_object('id', r.id));
  end if;
  return jsonb_build_object('ok', true, 'id', r.id);
end; $$;
grant execute on function public.panier_envoyer(text, text, text, text, jsonb, text, text, text[], text) to anon, authenticated;

-- décision de l'enseignant (dernière version : magasin.sql, prénom chiffré) + journal des approbations + mp_avis
create or replace function public.panier_decider(p_ens text, p_jeton text, p_id uuid, p_ok boolean, p_motif text default null, p_prenom text default null)
returns boolean language plpgsql security definer set search_path = public, extensions as $$
declare a jsonb; c text; pr text := case when p_prenom ~ '^E[A-Za-z0-9+/=]+$' and length(p_prenom) between 61 and 401 then p_prenom else null end;
begin
  if not public.panier_prof_ok(p_ens, p_jeton) then return false; end if;   -- panier_prof_ok exige un compte de la table enseignants
  update public.panier set etat = case when p_ok then 'approuve' else 'refuse' end, t_app = now(), motif = left(nullif(trim(p_motif), ''), 200), prenom = pr
    where id = p_id and (ens = p_ens or p_ens = any(profs)) and etat = 'attente' returning abo, code into a, c;
  if not found then return false; end if;
  perform public.audit_noter(case when p_ok then 'panier_approuve' else 'panier_refuse' end, p_ens, c);
  if a is not null then perform public.mp_avis(jsonb_build_object('id', p_id, 'eleve', true)); end if;
  if p_ok and exists (select 1 from public.magasin_abo) then perform public.mp_avis(jsonb_build_object('id', p_id, 'comptoir', true)); end if;
  return true;
end; $$;

-- règlement du magasin (dernière version : magasin.sql) : avis par mp_avis
create or replace function public.panier_signaler(p_id uuid, p_regle int)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare p public.panier; a uuid;
begin
  if p_regle not between 1 and 6 then return jsonb_build_object('ok', false); end if;
  select * into p from public.panier where id = p_id and etat in ('approuve', 'remis') and t > now() - interval '7 days';
  if not found then return jsonb_build_object('ok', false, 'err', 'commande introuvable'); end if;
  if exists (select 1 from public.magasin_avis where panier = p_id and regle = p_regle) then return jsonb_build_object('ok', true, 'deja', true); end if;
  if (select count(*) from public.magasin_avis where t > now() - interval '1 hour') >= 100 then return jsonb_build_object('ok', false, 'err', 'trop d''avis'); end if;
  insert into public.magasin_avis (panier, ens, groupe, code, prenom, regle, profs) values (p.id, p.ens, p.groupe, p.code, p.prenom, p_regle, p.profs) returning id into a;
  if exists (select 1 from public.panier_prof where (ens = p.ens or ens = any(p.profs)) and jsonb_array_length(abonnements) > 0) then
    perform public.mp_avis(jsonb_build_object('avis', a));
  end if;
  return jsonb_build_object('ok', true);
end; $$;

-- commande placée dans une boîte (dernière version : magasin-boites.sql) : avis par mp_avis
create or replace function public.panier_remettre(p_id uuid, p_remis boolean default true, p_lieu text default null)
returns boolean language plpgsql security definer set search_path = public as $$
declare l text := case when p_remis and p_lieu in ('1', '2', '3', '4', 'comptoir') then p_lieu end; a jsonb;
begin
  update public.panier set etat = case when p_remis then 'remis' else 'approuve' end, t_remis = case when p_remis then now() else null end,
    lieu = l, t_recupere = null, avise_pret = case when p_remis then avise_pret else false end
    where id = p_id and etat in ('approuve', 'remis') returning abo into a;
  if not found then return false; end if;
  if l is not null and a is not null then perform public.mp_avis(jsonb_build_object('id', p_id, 'pret', true)); end if;
  return true;
end; $$;

-- rappel de 5 minutes (dernière version : magasin-rappel.sql) : avis par mp_avis (la tâche pg_cron « magasin-rappels » ne change pas)
create or replace function public.panier_rappels()
returns integer language plpgsql security definer set search_path = public, extensions as $$
declare r record; n integer := 0;
begin
  for r in
    update public.panier p set rappel = true
     where p.etat = 'attente' and not p.rappel
       and p.t < now() - interval '5 minutes' and p.t > now() - interval '2 hours'
       and exists (select 1 from public.panier_prof q where (case when p.avis_a is not null then q.ens = p.avis_a else (q.ens = p.ens or q.ens = any(coalesce(p.profs, '{}'))) end) and jsonb_array_length(q.abonnements) > 0)
    returning p.id
  loop
    perform public.mp_avis(jsonb_build_object('id', r.id, 'rappel', true));
    n := n + 1;
  end loop;
  return n;
end $$;

-- absence signalée (dernière version : absences.sql, données chiffrées) : enseignants existants seulement, carte d'essai limitée, mp_avis
create or replace function public.absence_signaler(p_code text, p_cle text, p_groupe text, p_profs text[], p_du date, p_au date, p_data jsonb)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare r public.absence;
  brut text[] := array(select distinct x from unnest(coalesce(p_profs, '{}')) x where x ~ '^[a-z0-9._-]{3,60}$' limit 4);
  pf text[] := array(select x from unnest(brut) x where exists (select 1 from public.enseignants e where e.id = x));
  d jsonb;
begin
  if not public.absence_carte_ok(p_code, p_cle) then return jsonb_build_object('ok', false, 'err', 'carte'); end if;
  if array_length(pf, 1) is null or p_du is null or p_au is null or p_au < p_du or p_au - p_du > 30 or p_du < current_date - 30 or p_du > current_date + 120
     or length(coalesce(p_groupe, '')) not between 1 and 60 or jsonb_typeof(p_data) is distinct from 'object'
     or exists (select 1 from jsonb_each(p_data) e where not (e.key = '_e' or e.key = any(brut)) or jsonb_typeof(e.value) <> 'string' or length(e.value #>> '{}') not between 20 and 1500)
     or exists (select 1 from unnest(pf) x where not (p_data ? x)) or not (p_data ? '_e') then
    return jsonb_build_object('ok', false, 'err', 'refusé'); end if;
  if not public.carte_dest_ok(p_code, p_cle, p_groupe, pf) then return jsonb_build_object('ok', false, 'err', 'carte'); end if;
  if (select count(*) from public.absence where code = p_code and t > now() - interval '1 day') >= 10 then return jsonb_build_object('ok', false, 'err', 'trop'); end if;
  select jsonb_object_agg(key, value) into d from jsonb_each(p_data) where key = '_e' or key = any(pf);   -- enveloppes des comptes retirés : pas gardées
  insert into public.absence (code, groupe, profs, genre, du, au, part, motif, data)
    values (p_code, p_groupe, pf, 'chiffre', p_du, p_au, 'j', 0, d) returning * into r;
  delete from public.absence where t < now() - interval '1 year';
  if exists (select 1 from public.panier_prof where ens = any(pf) and jsonb_array_length(abonnements) > 0) then
    perform public.mp_avis(jsonb_build_object('absence', r.id));
  end if;
  return jsonb_build_object('ok', true, 'id', r.id);
end; $$;

-- =====================================================================================================================
-- B4. NIP du comptoir : réservé à un administrateur; compteur d'erreurs global.
--     10 mauvais NIP en 15 minutes = le NIP est refusé partout (même le bon) pendant 15 minutes.
--     Une clé « prof:<compte>:<jeton> » (enseignant, depuis l'Administration) n'est pas touchée par la pause.
--     L'ancienne empreinte (NIP changé) ne compte pas comme une erreur : un comptoir resté ouvert ne bloque rien.
-- =====================================================================================================================
create table if not exists public.nip_echecs (t timestamptz not null default now(), verrou boolean not null default false);
create index if not exists nip_echecs_t on public.nip_echecs (t);
alter table public.nip_echecs enable row level security;
revoke all on public.nip_echecs from anon, authenticated;
alter table public.magasin_cle add column if not exists anciennes text[] not null default '{}';
alter table public.magasin_cle add column if not exists pub jsonb, add column if not exists priv text;

create or replace function public.nip_bloque() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.nip_echecs where verrou and t > now() - interval '15 minutes');
$$;
create or replace function public.nip_echec() returns void language plpgsql volatile security definer set search_path = public as $$
begin
  insert into public.nip_echecs default values;
  if (select count(*) from public.nip_echecs where not verrou and t > now() - interval '15 minutes') >= 10 then
    insert into public.nip_echecs (verrou) values (true);
    delete from public.nip_echecs where not verrou;   -- le compte repart à zéro après la pause
  end if;
  delete from public.nip_echecs where t < now() - interval '1 day';
end $$;

-- p_cle : empreinte du NIP du comptoir, ou « prof:<compte>:<jeton> » (le compte doit être dans enseignants, via panier_prof_ok)
create or replace function public.magasin_cle_ok(p_cle text) returns boolean language plpgsql volatile security definer set search_path = public as $$
declare a text[];
begin
  if p_cle like 'prof:%' then
    a := regexp_split_to_array(p_cle, ':');
    return coalesce(array_length(a, 1) >= 3, false) and public.panier_prof_ok(a[2], array_to_string(a[3:], ':'));
  end if;
  if coalesce(p_cle, '') !~ '^[0-9a-f]{64}$' then return false; end if;   -- clé vide ou mal formée : refusée, sans compter (appareil pas encore déverrouillé)
  if public.nip_bloque() then return false; end if;
  if exists (select 1 from public.magasin_cle where id = 1 and empreinte = p_cle) then return true; end if;
  if not exists (select 1 from public.magasin_cle where id = 1 and p_cle = any(anciennes)) then perform public.nip_echec(); end if;
  return false;
end $$;
-- vérifier le NIP : null = pause (trop d'erreurs) : le comptoir garde sa clé et affiche « Trop d'essais »
create or replace function public.magasin_cle_verifier(p_cle text) returns boolean language plpgsql volatile security definer set search_path = public as $$
begin
  if coalesce(p_cle, '') not like 'prof:%' and public.nip_bloque() then return null; end if;
  return public.magasin_cle_ok(p_cle);
end $$;
create or replace function public.magasin_priv(p_cle text) returns text language plpgsql volatile security definer set search_path = public as $$
declare v text;
begin
  if coalesce(p_cle, '') !~ '^[0-9a-f]{64}$' or public.nip_bloque() then return null; end if;
  select priv into v from public.magasin_cle where id = 1 and empreinte = p_cle;
  if not found then
    if not exists (select 1 from public.magasin_cle where id = 1 and p_cle = any(anciennes)) then perform public.nip_echec(); end if;
    return null;
  end if;
  return v;
end $$;
-- définir le NIP : administrateur seulement; l'ancienne empreinte est gardée (5 dernières) et la pause est levée
create or replace function public.magasin_cle_definir(p_ens text, p_jeton text, p_empreinte text, p_pub jsonb default null, p_priv text default null)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if not public.admin_ok(p_ens, p_jeton) or coalesce(p_empreinte, '') !~ '^[0-9a-f]{64}$' or length(coalesce(p_priv, '')) > 2000 then return false; end if;
  insert into public.magasin_cle as m (id, empreinte, pub, priv) values (1, p_empreinte, p_pub, p_priv)
    on conflict (id) do update set empreinte = excluded.empreinte, pub = excluded.pub, priv = excluded.priv, maj = now(),
      anciennes = case when m.empreinte = excluded.empreinte then m.anciennes else (array[m.empreinte] || m.anciennes)[1:5] end;
  delete from public.nip_echecs where true;   -- 28 nov. : pg-safeupdate refuse un delete sans where par l'API
  perform public.audit_noter('nip_defini', p_ens, null);
  return true;
end $$;

-- les fonctions du comptoir appellent magasin_cle_ok, qui écrit maintenant le compteur : elles doivent être « volatile »
do $$
declare f text;
begin
  foreach f in array array['public.panier_magasin_c(text)', 'public.panier_signalements_c(text, uuid[])', 'public.panier_boites_c(text)'] loop
    if to_regprocedure(f) is not null then execute 'alter function ' || f || ' volatile'; end if;
  end loop;
end $$;

-- pièces à commander : la liste passe aussi par la clé du comptoir (l'ancienne porte sans clé est fermée plus bas)
create or replace function public.magasin_acommander_liste_c(p_cle text)
returns setof public.magasin_acommander language plpgsql volatile security definer set search_path = public as $$
begin
  if not public.magasin_cle_ok(p_cle) then return; end if;
  return query select * from public.magasin_acommander where not fait or t_fait > now() - interval '60 days' order by fait, t desc limit 500;
end $$;
grant execute on function public.magasin_acommander_liste_c(text) to anon, authenticated;

-- =====================================================================================================================
-- B5. Lectures réservées : boîte (demandes d'accès, signalements) et journal de fluidité → administrateur ou clé de lecture.
--     Les anciennes signatures (sans compte) sont retirées. boite_ping : vérification de santé publique et inoffensive.
-- =====================================================================================================================
drop function if exists public.boite_lire(text, integer);
create or replace function public.boite_lire(p_sujet text, p_heures int, p_ens text, p_jeton text) returns setof jsonb language sql stable security definer set search_path = public, extensions as $$
  select jsonb_build_object('id', 'b' || id, 'time', extract(epoch from t)::bigint, 'event', 'message', 'title', titre, 'message', corps,
    'priority', prio, 'tags', coalesce(to_jsonb(string_to_array(tags, ',')), '[]'::jsonb))
  from public.boite where public.lecture_ok(p_ens, p_jeton) and sujet = p_sujet
    and t > now() - make_interval(hours => least(greatest(coalesce(p_heures, 12), 1), 336)) order by t limit 2000;
$$;
grant execute on function public.boite_lire(text, int, text, text) to anon, authenticated;

create or replace function public.boite_ping() returns boolean language sql stable security definer set search_path = public as $$ select true; $$;
grant execute on function public.boite_ping() to anon, authenticated;

drop function if exists public.journal_lire(integer);
create or replace function public.journal_lire(p_heures integer, p_ens text, p_jeton text)
returns table(t timestamptz, titre text, texte text)
language sql stable security definer set search_path = public, extensions as $$
  select j.t, j.titre, j.texte from public.journal j
  where public.lecture_ok(p_ens, p_jeton) and j.t > now() - make_interval(hours => least(greatest(coalesce(p_heures, 24), 1), 168))
  order by j.t desc limit 300;
$$;
grant execute on function public.journal_lire(integer, text, text) to anon, authenticated;

-- =====================================================================================================================
-- D. Plafonds
-- =====================================================================================================================
-- journal : 80 / 6000 caractères par rapport, 240 rapports par heure pour tout le site, 20 000 rapports au plus
create or replace function public.journal_ecrire(p_titre text, p_texte text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_titre is null or p_texte is null or length(p_titre) > 80 or length(p_texte) > 6000 then return; end if;
  if (select count(*) from public.journal where t > now() - interval '1 hour') >= 240 then return; end if;
  if (select count(*) from public.journal) >= 20000 then return; end if;
  insert into public.journal (titre, texte) values (p_titre, p_texte);
  delete from public.journal where t < now() - interval '30 days';
end; $$;

-- boîte : mêmes limites qu'avant + 500 messages par heure pour les deux boîtes ensemble + 5000 messages gardés au plus; avis par mp_avis
create or replace function public.boite_poster(p_sujet text, p_corps text, p_titre text default null, p_prio int default 3, p_tags text default null)
returns boolean language plpgsql security definer set search_path = public, extensions as $$
declare r public.boite;
begin
  if p_sujet not in ('metierplus-signal-f3ce60fd2f6c0f46', 'biblio-pavillon-5edf93926a704efe') or length(coalesce(p_corps, '')) not between 1 and 8000
     or length(coalesce(p_titre, '')) > 200 or length(coalesce(p_tags, '')) > 200 or coalesce(p_prio, 3) not between 1 and 5 then return false; end if;
  if (select count(*) from public.boite where sujet = p_sujet and t > now() - interval '1 hour') >= 400 then return false; end if;
  if (select count(*) from public.boite where t > now() - interval '1 hour') >= 500 or (select count(*) from public.boite) >= 5000 then return false; end if;
  insert into public.boite (sujet, titre, corps, prio, tags) values (p_sujet, nullif(p_titre, ''), p_corps, coalesce(p_prio, 3), nullif(p_tags, '')) returning * into r;
  delete from public.boite where t < now() - interval '14 days';
  if (r.prio >= 3 and coalesce(r.tags, '') !~ 'chart') or p_sujet = 'biblio-pavillon-5edf93926a704efe' then
    perform public.mp_avis(jsonb_build_object('boite', r.id));
  end if;
  return true;
end; $$;

-- coffre : une NOUVELLE rangée exige un id = empreinte sha256 (64 caractères hexadécimaux, comme coffre.js et toutes les pages),
-- une enveloppe permise (« public », « partage » ou une clé enveloppée en base64) et au plus 1000 nouvelles rangées par heure.
-- Les rangées existantes se mettent à jour comme avant. Le jeton peut aussi être gardé sous forme « h:<sha256> » (sauvegarde restaurée).
alter table public.coffre add column if not exists cree timestamptz;       -- vide pour les rangées d'avant (elles ne comptent pas dans le plafond)
alter table public.coffre alter column cree set default now();
create index if not exists coffre_cree on public.coffre (cree);
create or replace function public.coffre_ecrire(p_id text, p_jeton text, p_env text, p_data text)
returns boolean language plpgsql security definer set search_path = public, extensions as $$
begin
  if length(coalesce(p_id, '')) < 20 or length(coalesce(p_jeton, '')) < 20 or length(coalesce(p_data, '')) > 12000000 then return false; end if;
  if length(coalesce(p_data, '')) > 300000 and pg_database_size(current_database()) > 400 * 1024 * 1024 then return false; end if;
  if not exists (select 1 from public.coffre where id = p_id) then
    if p_id !~ '^[0-9a-f]{64}$' or length(p_jeton) > 200 or not coalesce(p_env in ('public', 'partage') or (p_env ~ '^[A-Za-z0-9+/]+={0,2}$' and length(p_env) between 100 and 1400), false) then return false; end if;
    if (select count(*) from public.coffre where cree > now() - interval '1 hour') >= 1000 then return false; end if;
  end if;
  insert into public.coffre as c (id, env, jeton, data, cree) values (p_id, p_env, p_jeton, p_data, now())
  on conflict (id) do update set data = excluded.data, maj = now() where c.jeton = p_jeton or c.jeton = 'h:' || public.panier_h(p_jeton);
  return found;
end; $$;
create or replace function public.coffre_effacer(p_id text, p_jeton text)
returns boolean language plpgsql security definer set search_path = public, extensions as $$
begin
  delete from public.coffre where id = p_id and (jeton = p_jeton or jeton = 'h:' || public.panier_h(p_jeton));
  return found;
end; $$;

-- statistiques : liste blanche des clés envoyées par le site (coffre.js stat) et 600 clés différentes par mois au plus
create or replace function public.stats_plus(p_cle text)
returns void language plpgsql security definer set search_path = public as $$
declare m text := to_char(now() at time zone 'America/Toronto', 'YYYY-MM');
begin
  if coalesce(p_cle, '') !~ '^(outil:(tableau|plans|accueil|activites|labo|telecommande)|simu:(defi|libre)|quiz:[a-z0-9._-]{1,80}|livre:[a-z0-9._-]{1,80})$' then return; end if;
  if not exists (select 1 from public.stats where cle = p_cle and mois = m) and (select count(*) from public.stats where mois = m) >= 600 then return; end if;
  insert into public.stats (cle, mois, n) values (p_cle, m, 1)
  on conflict (cle, mois) do update set n = public.stats.n + 1;
end; $$;

-- sauvegarde : le jeton d'écriture du coffre n'est plus copié en clair (seulement « h:<sha256> », accepté par coffre_ecrire
-- si la sauvegarde est un jour restaurée). Même mot de passe, même signature (outils/sauvegarde.sql).
create or replace function public.sauvegarde_lire(p_mdp text, p_table text, p_depart integer default 0)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare e text; r jsonb;
begin
  if p_mdp is null or length(p_mdp) < 20 then return null; end if;
  e := encode(extensions.digest(p_mdp, 'sha256'), 'hex');
  if not exists (select 1 from public.sauvegarde_cle) then return null; end if;   -- l'empreinte s'enregistre seulement par le SQL Editor
  if (select empreinte from public.sauvegarde_cle) <> e then return null; end if;
  if p_table = 'coffre' then select coalesce(jsonb_agg(to_jsonb(x)), '[]') into r from (
      select id, env, case when jeton like 'h:%' then jeton else 'h:' || public.panier_h(jeton) end as jeton, data, maj, cree
      from public.coffre order by id offset greatest(p_depart, 0) limit 50) x;
  elsif p_table = 'stats' then select coalesce(jsonb_agg(to_jsonb(x)), '[]') into r from (select * from public.stats order by cle, mois offset greatest(p_depart, 0) limit 1000) x;
  elsif p_table = 'journal' then select coalesce(jsonb_agg(to_jsonb(x)), '[]') into r from (select * from public.journal order by id offset greatest(p_depart, 0) limit 1000) x;
  else return null; end if;
  return r;
end; $$;

-- =====================================================================================================================
-- Vérification des droits : fonctions internes et anciennes signatures fermées au public (anon, authenticated).
-- Supabase donne EXECUTE à anon sur toute nouvelle fonction : on le retire explicitement ici.
-- Une fonction absente (fichier pas exécuté, signature déjà retirée) est sautée sans erreur.
-- =====================================================================================================================
do $$
declare f text;
begin
  foreach f in array array[
    -- internes
    'public.panier_h(text)', 'public.panier_prof_ok(text, text)', 'public.admin_ok(text, text)', 'public.lecture_ok(text, text)',
    'public.magasin_cle_ok(text)', 'public.absence_carte_ok(text, text)', 'public.carte_reelle_ok(text, text)', 'public.carte_dest_ok(text, text, text, text[])',
    'public.mp_avis(jsonb)', 'public.audit_noter(text, text, text)', 'public.nip_bloque()', 'public.nip_echec()', 'public.panier_rappels()',
    'public.panier_sorties_maj()', 'public.magasin_menage()', 'public.sans_prenom_clair()',
    -- portes sans clé (remplacées par les versions _c ou par la carte)
    'public.panier_magasin()', 'public.panier_remettre(uuid, boolean, text)', 'public.panier_signaler(uuid, integer)', 'public.panier_signalements(uuid[])',
    'public.magasin_abonner(jsonb, boolean)', 'public.magasin_acommander_ajouter(text, text, integer, text)', 'public.magasin_acommander_maj(bigint, boolean, boolean)',
    'public.magasin_acommander_liste()',
    'public.panier_modifier(uuid, text, jsonb, text)', 'public.panier_annuler(uuid, text)', 'public.panier_materiel_eleve(text, date)',
    -- anciennes signatures (normalement déjà retirées; fermées si elles existent encore)
    'public.panier_envoyer(text, text, text, jsonb, text)', 'public.panier_envoyer(text, text, text, jsonb, text, text)',
    'public.panier_envoyer(text, text, text, jsonb, text, text, text[])', 'public.panier_envoyer(text, text, text, text, jsonb, text, text, text[])',
    'public.panier_decider(text, text, uuid, boolean, text)', 'public.panier_remettre(uuid, boolean)', 'public.panier_remettre_c(text, uuid, boolean)',
    'public.magasin_cle_definir(text, text, text)', 'public.carte_code_ecrire(text, text, text, text)', 'public.carte_code_ecrire(text, text, text, text, text)',
    'public.carte_code_lire(text)', 'public.carte_code_lire(text, text)', 'public.carte_ou_poste_ok(text, text)',
    'public.absence_signaler(text, text, text, text, text[], text, date, date, text, text, integer)',
    'public.boite_lire(text, integer)', 'public.journal_lire(integer)'
  ] loop
    if to_regprocedure(f) is not null then execute 'revoke all on function ' || f || ' from public, anon, authenticated'; end if;
  end loop;
end $$;

-- fonctions publiques de ce fichier (au cas où les droits par défaut auraient été changés)
grant execute on function public.panier_prof_regler(text, text, text), public.enseignant_ajouter(text, text, text, boolean), public.panier_decider(text, text, uuid, boolean, text, text),
  public.magasin_cle_definir(text, text, text, jsonb, text), public.magasin_cle_verifier(text), public.magasin_priv(text), public.absence_signaler(text, text, text, text[], date, date, jsonb),
  public.carte_code_ecrire(text, text, text, text, text, text, text), public.boite_poster(text, text, text, int, text), public.journal_ecrire(text, text),
  public.coffre_ecrire(text, text, text, text), public.coffre_effacer(text, text), public.stats_plus(text), public.sauvegarde_lire(text, text, integer) to anon, authenticated;

-- Contrôle : chaque fonction de public et si anon peut l'exécuter (true = ouverte au site). Les internes ci-dessus doivent être à false.
select proname, pg_get_function_identity_arguments(oid), has_function_privilege('anon', oid, 'execute') from pg_proc where pronamespace = 'public'::regnamespace order by 1;
