-- © 2026 Jérémy Raymond. Métier+ — sécurité, 29 nov. (audit « intrus de l'extérieur », failles 1 et 3)
-- À exécuter UNE fois dans Supabase → SQL Editor, APRÈS securite-28nov.sql (déjà exécuté le 28 nov.).
-- Idempotent : peut être relancé sans danger.
-- IMPORTANT : après ce fichier, NE PLUS RELANCER securite-28nov.sql ni magasin.sql : ils remettraient l'ancienne
-- panier_prof_regler (« premier arrivé, premier servi »).
--
-- Faille 1 : avant, le premier qui appelait panier_prof_regler avec le nom d'un enseignant sans clé choisissait sa clé
--   d'approbation (les noms de compte sont publics). Maintenant :
--   - panier_prof_regler ne CRÉE plus rien : elle confirme seulement une clé déjà connue du serveur;
--   - la clé d'un enseignant est créée par l'administrateur (Administration → Publier, automatique), qui la dépose
--     chiffrée pour la clé publique du compte (comptes.json). Seul le vrai enseignant (son mot de passe déverrouille
--     sa clé privée) peut l'ouvrir : c'est la preuve. Rien à faire pour l'enseignant : elle arrive toute seule.
--   - prof_cle_amorcer : réparation de la clé de l'administrateur lui-même, dans le SQL Editor seulement.
-- Faille 3 : les propositions de livres passent par une table réservée (proposition_poster exige la clé d'approbation de
--   l'enseignant; proposition_lire est réservée à l'administrateur). Les « PROPOSITION- » de la boîte ne sont plus crues.

create extension if not exists pgcrypto with schema extensions;

-- =====================================================================================================================
-- 1. Clés d'approbation : enveloppe déposée par l'administrateur
-- =====================================================================================================================
alter table public.panier_prof add column if not exists env  text;          -- clé chiffrée pour le compte (ouverte par sa clé privée)
alter table public.panier_prof add column if not exists cree timestamptz;   -- création par le nouveau chemin (vide = ancien chemin, avant le 29 nov.)
alter table public.panier_prof add column if not exists par  text;          -- administrateur qui l'a créée, ou « sql » (amorçage)

-- confirme une clé déjà connue (même réponse qu'avant pour une bonne clé); ne crée plus jamais de rangée
create or replace function public.panier_prof_regler(p_ens text, p_jeton text, p_sujet text)
returns boolean language plpgsql security definer set search_path = public, extensions as $$
declare h text := public.panier_h(p_jeton);
begin
  if coalesce(p_ens, '') !~ '^[a-z0-9._-]{3,60}$' or length(coalesce(p_jeton, '')) < 24 or (p_sujet is not null and p_sujet !~ '^[A-Za-z0-9_-]{16,64}$') then return false; end if;
  update public.panier_prof p set sujet = p_sujet, t = now()
   where p.ens = p_ens and p.jeton_h = h and exists (select 1 from public.enseignants e where e.id = p_ens);
  return found;
end; $$;

-- l'administrateur crée la clé d'un enseignant qui n'en a pas (jamais de remplacement ici : effacer d'abord, voir en bas)
-- retour : 'cree' | 'deja' (une clé existe déjà) | 'refus'
create or replace function public.prof_cle_deposer(p_admin text, p_jeton text, p_id text, p_cle text, p_env text)
returns text language plpgsql security definer set search_path = public, extensions as $$
begin
  if not public.admin_ok(p_admin, p_jeton) then return 'refus'; end if;
  if not exists (select 1 from public.enseignants where id = p_id) then return 'refus'; end if;
  if coalesce(p_cle, '') !~ '^[A-Za-z0-9_-]{32,80}$' or coalesce(p_env, '') !~ '^[A-Za-z0-9+/=]+$' or length(p_env) not between 40 and 1500 then return 'refus'; end if;
  insert into public.panier_prof (ens, jeton_h, env, cree, par) values (p_id, public.panier_h(p_cle), p_env, now(), p_admin)
  on conflict (ens) do nothing;
  if not found then return 'deja'; end if;
  perform public.audit_noter('cle_deposee', p_admin, p_id);
  return 'cree';
end $$;

-- l'enseignant reprend son enveloppe (chiffrée : inutile à qui n'a pas sa clé privée)
-- null = aucune clé (l'administrateur doit toucher « Publier »); '' = clé de l'ancien chemin, sans enveloppe (déjà sur un autre appareil)
create or replace function public.prof_cle_env(p_ens text)
returns text language sql stable security definer set search_path = public as $$
  select coalesce(p.env, '') from public.panier_prof p join public.enseignants e on e.id = p.ens where p.ens = p_ens;
$$;

-- RÉPARATION (SQL Editor seulement, jamais ouverte au site) : nouvelle clé pour un ADMINISTRATEUR dont la clé a été effacée.
--   select public.prof_cle_amorcer('jeremy.raymond');
--   → donne une clé; l'ouvrir sur ton appareil : https://metierplus.app/magasin.html?mode=prof#cle=<la clé>
--   (elle est ensuite recopiée dans ton coffre pour tes autres appareils).
create or replace function public.prof_cle_amorcer(p_ens text)
returns text language plpgsql security definer set search_path = public, extensions as $$
declare j text := translate(encode(extensions.gen_random_bytes(24), 'base64'), '+/=', '-_');
begin
  if not exists (select 1 from public.enseignants where id = p_ens and admin) then raise exception 'pas un administrateur : %', p_ens; end if;
  insert into public.panier_prof (ens, jeton_h, cree, par) values (p_ens, public.panier_h(j), now(), 'sql')
  on conflict (ens) do update set jeton_h = excluded.jeton_h, env = null, cree = now(), par = 'sql';
  perform public.audit_noter('cle_amorcee', 'sql', p_ens);
  return j;
end $$;

-- =====================================================================================================================
-- 2. Propositions de livres : seulement d'un enseignant reconnu (clé d'approbation), lues par l'administrateur
-- =====================================================================================================================
create table if not exists public.propositions (
  id    bigint generated always as identity primary key,
  t     timestamptz not null default now(),
  ens   text not null,       -- compte vérifié par le serveur (pas celui écrit dans la proposition)
  corps text not null        -- « PROPOSITION-… » (titre, programme, numéro du fichier déposé au coffre)
);
create index if not exists propositions_t on public.propositions (t);
alter table public.propositions enable row level security;
revoke all on public.propositions from anon, authenticated;

create or replace function public.proposition_poster(p_ens text, p_jeton text, p_corps text)
returns boolean language plpgsql security definer set search_path = public, extensions as $$
begin
  if not public.panier_prof_ok(p_ens, p_jeton) then return false; end if;
  if coalesce(p_corps, '') !~ '^PROPOSITION-[A-Za-z0-9_-]+$' or length(p_corps) not between 22 and 6012 then return false; end if;
  if (select count(*) from public.propositions where ens = p_ens and t > now() - interval '1 hour') >= 30 then return false; end if;
  delete from public.propositions where t < now() - interval '30 days';
  insert into public.propositions (ens, corps) values (p_ens, p_corps);
  return true;
end $$;

create or replace function public.proposition_lire(p_ens text, p_jeton text, p_heures int default 336)
returns jsonb language plpgsql stable security definer set search_path = public, extensions as $$
begin
  if not public.admin_ok(p_ens, p_jeton) then return null; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('ens', ens, 't', t, 'corps', corps) order by t desc)
                   from public.propositions where t > now() - make_interval(hours => least(greatest(coalesce(p_heures, 336), 1), 720))), '[]'::jsonb);
end $$;

-- =====================================================================================================================
-- 3. Droits
-- =====================================================================================================================
revoke all on function public.prof_cle_amorcer(text) from public, anon, authenticated;
grant execute on function public.panier_prof_regler(text, text, text), public.prof_cle_deposer(text, text, text, text, text),
  public.prof_cle_env(text), public.proposition_poster(text, text, text), public.proposition_lire(text, text, int) to anon, authenticated;

-- =====================================================================================================================
-- 4. CONTRÔLE (lecture seulement) : quels enseignants ont une clé d'approbation, depuis quand, par quel chemin.
--    « ancien chemin » = clé créée avant ce fichier, par le premier appareil qui l'a demandée : vérifier que c'est bien
--    l'enseignant (il a déjà ouvert le Portail, le magasin ou les avis). En cas de doute : effacer (ci-dessous).
-- =====================================================================================================================
select e.id as enseignant, e.admin,
       case when p.ens is null then 'aucune clé' when p.cree is null then 'ancien chemin (à vérifier)' else 'créée par ' || p.par end as cle,
       p.cree as creee_le, p.t as derniere_utilisation, coalesce(jsonb_array_length(p.abonnements), 0) as appareils_avis
  from public.enseignants e left join public.panier_prof p on p.ens = e.id
 order by e.admin desc, e.id;

-- EFFACER une clé suspecte (exemple; remplacer le nom). L'enseignant en reçoit une nouvelle au prochain « Publier » de
-- l'Administration, toute seule. Ses appareils devront réactiver les avis sur le cellulaire.
-- NE PAS effacer la tienne (administrateur) : sinon, réparer avec prof_cle_amorcer ci-dessus.
--   delete from public.panier_prof where ens = 'michel.beauchesne';
