-- Sondages, ajouts du 1er déc. 2026 (Jeremy : sondage du souper de Noël « pour demain », avec une note et « Suggère une date »).
-- À exécuter UNE fois dans Supabase (SQL Editor), APRÈS outils/vote.sql et outils/vote-sondages.sql.
-- Ne plus relancer vote-sondages.sql ensuite (il remettrait les anciennes versions de vote_ouvrir / vote_resultats / vote_liste).
--   data.n  = note affichée aux élèves sous la question (300 caractères max.)
--   data.d  = ouverture programmée (date et heure ISO) : avant, l'élève ne voit rien et ne peut pas répondre
--   data.dq = question date facultative (ex. « Suggère une date »), data.dmin / data.dmax = dates permises (AAAA-MM-JJ)
--   La date suggérée est gardée avec le bulletin (colonne d), toujours sans nom : le total par date seulement.

alter table public.vote_bulletin add column if not exists d date;

create or replace function public.vote_debut_ok(p_data jsonb) returns boolean language sql immutable as $$
  select p_data->>'d' is null or (p_data->>'d')::timestamptz <= now();
$$;

create or replace function public.vote_ouvrir(p_ens text, p_jeton text, p_groupe text, p_mois text, p_data jsonb)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare t text := coalesce(p_data->>'t', 'el');
begin
  if not public.panier_prof_ok(p_ens, p_jeton) then return jsonb_build_object('ok', false, 'err', 'cle'); end if;
  if p_groupe !~ '^[A-Z0-9]{3,20}$' or p_mois !~ '^[A-Za-z0-9-]{4,40}$' or jsonb_typeof(p_data) <> 'object'
     or jsonb_typeof(p_data->'c') <> 'object' or length(p_data::text) > 120000 or length(coalesce(p_data->>'q', '')) > 160
     or length(coalesce(p_data->>'n', '')) > 300 or length(coalesce(p_data->>'dq', '')) > 100
     or (p_data->>'d' is not null and p_data->>'d' !~ '^\d{4}-\d\d-\d\dT\d\d:\d\d')
     or (p_data->>'dmin' is not null and p_data->>'dmin' !~ '^\d{4}-\d\d-\d\d$') or (p_data->>'dmax' is not null and p_data->>'dmax' !~ '^\d{4}-\d\d-\d\d$')
     or t not in ('el', 'op')
     or (t = 'el' and jsonb_typeof(p_data->'l') <> 'string')
     or (t = 'op' and (jsonb_typeof(p_data->'o') <> 'array' or jsonb_array_length(p_data->'o') not between 2 and 8)) then
    return jsonb_build_object('ok', false, 'err', 'donnees'); end if;
  update public.vote_scrutin set ouvert = false, ferme = now() where groupe = p_groupe and mois <> p_mois and ouvert;
  insert into public.vote_scrutin (groupe, mois, ouvert, data, ens) values (p_groupe, p_mois, true, p_data, p_ens)
    on conflict (groupe, mois) do update set ouvert = true, data = excluded.data, ferme = null;
  return jsonb_build_object('ok', true);
end $$;

-- élève : le sondage ouvert du groupe, seulement s'il est commencé
create or replace function public.vote_lire(p_groupe text)
returns jsonb language sql stable security definer set search_path = public, extensions as $$
  select coalesce((select jsonb_build_object('mois', mois, 'data', data) from public.vote_scrutin
    where groupe = p_groupe and ouvert and public.vote_debut_ok(data) order by cree desc limit 1), 'null'::jsonb);
$$;

-- répondre avec (ou sans) une date suggérée
create or replace function public.vote_envoyer_d(p_code text, p_cle text, p_groupe text, p_mois text, p_choix text, p_date text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare s public.vote_scrutin; v text; t text; dd date := null;
begin
  if not public.absence_carte_ok(p_code, p_cle) then return jsonb_build_object('ok', false, 'err', 'carte'); end if;
  select * into s from public.vote_scrutin where groupe = p_groupe and mois = p_mois;
  if not found or not s.ouvert or not public.vote_debut_ok(s.data) then return jsonb_build_object('ok', false, 'err', 'ferme'); end if;
  if not (s.data->'c') ? p_code then return jsonb_build_object('ok', false, 'err', 'groupe'); end if;
  t := coalesce(s.data->>'t', 'el');
  if t = 'op' then
    if p_choix !~ '^o[1-8]$' or substr(p_choix, 2)::int > jsonb_array_length(s.data->'o') then return jsonb_build_object('ok', false, 'err', 'choix'); end if;
  elsif not (s.data->'c') ? p_choix or (p_choix = p_code and coalesce((s.data->>'s')::boolean, false) = false) then
    return jsonb_build_object('ok', false, 'err', 'choix'); end if;
  if p_date is not null and p_date <> '' then
    if s.data->>'dq' is null or p_date !~ '^\d{4}-\d\d-\d\d$' then return jsonb_build_object('ok', false, 'err', 'date'); end if;
    dd := p_date::date;
    if (s.data->>'dmin' is not null and dd < (s.data->>'dmin')::date) or (s.data->>'dmax' is not null and dd > (s.data->>'dmax')::date) then return jsonb_build_object('ok', false, 'err', 'date'); end if;
  end if;
  v := encode(extensions.digest('metier+|vote|' || p_groupe || '|' || p_mois || '|' || p_code, 'sha256'), 'hex');
  insert into public.vote_bulletin (groupe, mois, votant, choix, d) values (p_groupe, p_mois, v, p_choix, dd) on conflict do nothing;
  if not found then return jsonb_build_object('ok', false, 'err', 'deja'); end if;
  return jsonb_build_object('ok', true);
end $$;

-- l'ancienne façon de répondre (sans date) respecte aussi l'ouverture programmée
create or replace function public.vote_envoyer(p_code text, p_cle text, p_groupe text, p_mois text, p_choix text)
returns jsonb language sql security definer set search_path = public, extensions as $$
  select public.vote_envoyer_d(p_code, p_cle, p_groupe, p_mois, p_choix, null);
$$;

create or replace function public.vote_resultats(p_ens text, p_jeton text, p_groupe text, p_mois text)
returns jsonb language plpgsql stable security definer set search_path = public, extensions as $$
declare s public.vote_scrutin;
begin
  if not public.panier_prof_ok(p_ens, p_jeton) then return jsonb_build_object('ok', false, 'err', 'cle'); end if;
  select * into s from public.vote_scrutin where groupe = p_groupe and mois = p_mois;
  if not found then return jsonb_build_object('ok', true, 'existe', false); end if;
  return jsonb_build_object('ok', true, 'existe', true, 'ouvert', s.ouvert, 'cree', s.cree, 'ferme', s.ferme,
    't', coalesce(s.data->>'t', 'el'), 'q', s.data->'q', 'o', s.data->'o', 'n', s.data->'n', 'd', s.data->'d', 'dq', s.data->'dq',
    'inscrits', (select count(*) from jsonb_object_keys(s.data->'c')),
    'votes', (select coalesce(jsonb_object_agg(choix, n), '{}'::jsonb) from (select choix, count(*) n from public.vote_bulletin where groupe = p_groupe and mois = p_mois group by choix) q),
    'dates', (select coalesce(jsonb_object_agg(d, n), '{}'::jsonb) from (select d::text d, count(*) n from public.vote_bulletin where groupe = p_groupe and mois = p_mois and d is not null group by d) q),
    'total', (select count(*) from public.vote_bulletin where groupe = p_groupe and mois = p_mois));
end $$;

create or replace function public.vote_liste(p_ens text, p_jeton text, p_groupe text)
returns jsonb language plpgsql stable security definer set search_path = public, extensions as $$
begin
  if not public.panier_prof_ok(p_ens, p_jeton) then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', s.mois, 'ouvert', s.ouvert, 'cree', s.cree, 't', coalesce(s.data->>'t', 'el'), 'q', s.data->'q', 'd', s.data->'d',
      'total', (select count(*) from public.vote_bulletin b where b.groupe = s.groupe and b.mois = s.mois)) order by s.cree desc)
    from public.vote_scrutin s where s.groupe = p_groupe), '[]'::jsonb);
end $$;

revoke execute on function public.vote_liste(text, text, text) from public;
grant execute on function public.vote_ouvrir(text, text, text, text, jsonb), public.vote_lire(text), public.vote_envoyer_d(text, text, text, text, text, text), public.vote_envoyer(text, text, text, text, text),
  public.vote_resultats(text, text, text, text), public.vote_liste(text, text, text) to anon, authenticated;
