-- 4 déc. 2026 (Jeremy : « comment renforcer notre site pour la Loi 25 » → 1 registre des incidents, 2 fermer les dossiers à la fin du DEP, 3 journal des consultations)
-- À exécuter UNE fois dans Supabase (SQL Editor), après outils/securite-28nov.sql (audit, admin_ok) et outils/dossier-vider.sql. Peut être relancé sans danger.
-- Aucun prénom ni nom d'élève : codes à 5 chiffres et groupes seulement.

-- 1. Registre des incidents de confidentialité (Loi 25, art. 3.8; règlement : gardé au moins 5 ans après que l'incident est connu)
create table if not exists public.incident_conf (
  id bigserial primary key, t timestamptz not null default now(), ens text,
  survenu date, connu date not null default current_date,
  quoi text not null check (length(quoi) <= 600),          -- ce qui s'est passé (sans nom d'élève)
  donnees text check (length(donnees) <= 300),             -- renseignements touchés
  personnes text check (length(personnes) <= 120),         -- nombre / catégorie de personnes touchées
  risque text check (risque in ('faible', 'serieux')),     -- risque de préjudice sérieux ?
  mesures text check (length(mesures) <= 600),             -- mesures prises
  avis_cai boolean not null default false, avis_personnes boolean not null default false);
alter table public.incident_conf enable row level security;
revoke all on public.incident_conf from anon, authenticated;

create or replace function public.incident_lire(p_admin text, p_jeton text) returns jsonb language plpgsql stable security definer set search_path = public, extensions as $$
begin
  if not public.admin_ok(p_admin, p_jeton) then return null; end if;
  return coalesce((select jsonb_agg(to_jsonb(i) order by i.connu desc, i.id desc) from public.incident_conf i), '[]'::jsonb);
end $$;

create or replace function public.incident_noter(p_admin text, p_jeton text, p_id bigint, p_data jsonb) returns bigint language plpgsql security definer set search_path = public, extensions as $$
declare i bigint;
begin
  if not public.admin_ok(p_admin, p_jeton) or coalesce(trim(p_data->>'quoi'), '') = '' then return null; end if;
  if p_id is null then
    insert into public.incident_conf (ens, survenu, connu, quoi, donnees, personnes, risque, mesures, avis_cai, avis_personnes)
    values (p_admin, nullif(p_data->>'survenu', '')::date, coalesce(nullif(p_data->>'connu', '')::date, current_date), left(p_data->>'quoi', 600), left(p_data->>'donnees', 300),
            left(p_data->>'personnes', 120), nullif(p_data->>'risque', ''), left(p_data->>'mesures', 600), coalesce((p_data->>'avis_cai')::boolean, false), coalesce((p_data->>'avis_personnes')::boolean, false))
    returning id into i;
  else
    update public.incident_conf set survenu = nullif(p_data->>'survenu', '')::date, connu = coalesce(nullif(p_data->>'connu', '')::date, connu), quoi = left(p_data->>'quoi', 600),
      donnees = left(p_data->>'donnees', 300), personnes = left(p_data->>'personnes', 120), risque = nullif(p_data->>'risque', ''), mesures = left(p_data->>'mesures', 600),
      avis_cai = coalesce((p_data->>'avis_cai')::boolean, false), avis_personnes = coalesce((p_data->>'avis_personnes')::boolean, false)
    where id = p_id returning id into i;
  end if;
  perform public.audit_noter('incident_note', p_admin, i::text);
  delete from public.incident_conf where connu < current_date - interval '5 years';
  return i;
end $$;

-- 3. Journal des consultations : l'ouverture du dossier d'un élève est notée (compte, code, heure), au plus une fois aux 10 minutes
create or replace function public.dossier_consulte(p_ens text, p_jeton text, p_code text) returns boolean language plpgsql security definer set search_path = public, extensions as $$
begin
  if not public.panier_prof_ok(p_ens, p_jeton) or coalesce(p_code, '') !~ '^\d{5}$' then return false; end if;
  if not exists (select 1 from public.audit where action = 'dossier_vu' and ens = p_ens and cible = p_code and t > now() - interval '10 minutes') then
    perform public.audit_noter('dossier_vu', p_ens, p_code); end if;
  return true;
end $$;

create or replace function public.audit_lire(p_admin text, p_jeton text, p_jours int, p_action text) returns jsonb language plpgsql stable security definer set search_path = public, extensions as $$
begin
  if not public.admin_ok(p_admin, p_jeton) then return null; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('t', a.t, 'action', a.action, 'ens', a.ens, 'cible', a.cible) order by a.t desc)
    from (select * from public.audit where t > now() - make_interval(days => least(greatest(coalesce(p_jours, 30), 1), 365))
          and (p_action is null or action = p_action) order by t desc limit 500) a), '[]'::jsonb);
end $$;

-- 2. Fin du DEP : données gardées par groupe (pour le rappel) et fermeture de tous les dossiers d'un groupe
create or replace function public.groupe_donnees(p_admin text, p_jeton text) returns jsonb language plpgsql stable security definer set search_path = public, extensions as $$
begin
  if not public.admin_ok(p_admin, p_jeton) then return null; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('g', g, 'n', n, 'der', der) order by der) from (
    select upper(replace(groupe, ' ', '')) g, count(*) n, max(t) der from (
      select groupe, t from public.absence union all select groupe, t from public.panier union all select groupe, t from public.magasin_avis
      union all select groupe, t from public.sst_signal union all select groupe, t from public.eleve_mention union all select groupe, t from public.groupe_message) x
    where coalesce(groupe, '') <> '' group by 1) y), '[]'::jsonb);
end $$;

create or replace function public.groupe_fermer(p_admin text, p_jeton text, p_groupe text) returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare g text := upper(replace(coalesce(p_groupe, ''), ' ', '')); na int; nc int; nv int; ns int; nm int; ng int;
begin
  if not public.admin_ok(p_admin, p_jeton) or length(g) < 4 then return jsonb_build_object('ok', false); end if;
  delete from public.absence where upper(replace(groupe, ' ', '')) = g; get diagnostics na = row_count;
  delete from public.panier where upper(replace(groupe, ' ', '')) = g; get diagnostics nc = row_count;
  delete from public.magasin_avis where upper(replace(coalesce(groupe, ''), ' ', '')) = g; get diagnostics nv = row_count;
  delete from public.sst_signal where upper(replace(coalesce(groupe, ''), ' ', '')) = g; get diagnostics ns = row_count;
  delete from public.eleve_mention where upper(replace(groupe, ' ', '')) = g; get diagnostics nm = row_count;
  delete from public.groupe_message where upper(replace(groupe, ' ', '')) = g; get diagnostics ng = row_count;
  perform public.audit_noter('groupe_ferme', p_admin, g);
  return jsonb_build_object('ok', true, 'n', na + nc + nv + ns + nm + ng);
end $$;

revoke all on function public.incident_lire(text, text), public.incident_noter(text, text, bigint, jsonb), public.dossier_consulte(text, text, text),
  public.audit_lire(text, text, int, text), public.groupe_donnees(text, text), public.groupe_fermer(text, text, text) from public;
grant execute on function public.incident_lire(text, text), public.incident_noter(text, text, bigint, jsonb), public.dossier_consulte(text, text, text),
  public.audit_lire(text, text, int, text), public.groupe_donnees(text, text), public.groupe_fermer(text, text, text) to anon, authenticated;

-- Le journal (audit) garde 1 an; les consultations aussi. Les incidents : 5 ans.
select 'loi25 ok' as resultat;
