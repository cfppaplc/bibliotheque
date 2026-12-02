-- Statistiques du magasin (2 déc. 2026; Jeremy : « le magasinier voudrait voir les statistiques », « aussi le temps de traitement des commandes »).
-- À exécuter UNE fois dans Supabase (SQL Editor). Totaux seulement : aucun numéro ni prénom d'élève.
--   magasin_stats_c(p_cle, p_jours) : comptoir (clé du comptoir); magasin_stats_p(p_ens, p_jeton, p_jours) : enseignant.
--   Délais : envoi → approbation (enseignant), approbation → remise (magasinier), envoi → remise (total), en minutes.

create or replace function public.magasin_stats(p_jours int)
returns jsonb language sql stable security definer set search_path = public as $$
  with p as (
    select *, (t at time zone 'America/Toronto') as tl,
      extract(epoch from (t_app - t)) / 60.0 as m_app, extract(epoch from (t_remis - t_app)) / 60.0 as m_prep, extract(epoch from (t_remis - t)) / 60.0 as m_tot
    from public.panier where t > now() - make_interval(days => greatest(1, least(coalesce(p_jours, 30), 366)))),
  ok as (select * from p where etat in ('approuve', 'remis')),
  r as (select * from p where etat = 'remis' and t_remis is not null and t_app is not null and t_remis >= t_app and t_remis - t_app < interval '12 hours'),
  a as (select * from p where t_app is not null and t_app >= t and t_app - t < interval '12 hours'),
  it as (select coalesce(nullif(i->>'nom', ''), i->>'id', '?') as nom, coalesce(nullif(i->>'q', '')::numeric, 1) as q from ok, jsonb_array_elements(coalesce(ok.items, '[]'::jsonb)) i)
  select jsonb_build_object('ok', true, 'jours', p_jours,
    'total', (select count(*) from p), 'acceptes', (select count(*) from ok), 'remis', (select count(*) from p where etat = 'remis'),
    'refuses', (select count(*) from p where etat = 'refuse'), 'raccords', (select coalesce(sum(q), 0) from it),
    'delais', jsonb_build_object(
      'approb_med', (select round(percentile_cont(.5) within group (order by m_app)::numeric, 1) from a),
      'approb_moy', (select round(avg(m_app)::numeric, 1) from a),
      'prep_med', (select round(percentile_cont(.5) within group (order by m_prep)::numeric, 1) from r),
      'prep_moy', (select round(avg(m_prep)::numeric, 1) from r),
      'prep_p90', (select round(percentile_cont(.9) within group (order by m_prep)::numeric, 1) from r),
      'prep_sous10', (select round(100.0 * count(*) filter (where m_prep <= 10) / nullif(count(*), 0)) from r),
      'total_med', (select round(percentile_cont(.5) within group (order by m_tot)::numeric, 1) from r),
      'n', (select count(*) from r)),
    'par_jour', (select coalesce(jsonb_agg(jsonb_build_object('d', d, 'n', n, 'prep', prep) order by d), '[]'::jsonb) from
      (select tl::date as d, count(*) n, round(percentile_cont(.5) within group (order by m_prep) filter (where etat = 'remis' and m_prep is not null and m_prep >= 0 and m_prep < 720)::numeric, 1) prep
       from ok group by 1) j),
    'par_heure', (select coalesce(jsonb_object_agg(h, n), '{}'::jsonb) from (select extract(hour from tl)::int h, count(*) n from ok group by 1) x),
    'par_jsem', (select coalesce(jsonb_object_agg(js, n), '{}'::jsonb) from (select extract(isodow from tl)::int js, count(*) n from ok group by 1) x),
    'par_groupe', (select coalesce(jsonb_object_agg(g, n), '{}'::jsonb) from (select coalesce(groupe, '?') g, count(*) n from ok group by 1) x),
    'top', (select coalesce(jsonb_agg(jsonb_build_object('nom', nom, 'q', q, 'n', n) order by q desc), '[]'::jsonb) from
      (select nom, sum(q) q, count(*) n from it group by nom order by sum(q) desc limit 12) t));
$$;
revoke execute on function public.magasin_stats(int) from public, anon, authenticated;

create or replace function public.magasin_stats_c(p_cle text, p_jours int)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin if not public.magasin_cle_ok(p_cle) then return jsonb_build_object('ok', false, 'err', 'cle'); end if; return public.magasin_stats(p_jours); end $$;

create or replace function public.magasin_stats_p(p_ens text, p_jeton text, p_jours int)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin if not public.panier_prof_ok(p_ens, p_jeton) then return jsonb_build_object('ok', false, 'err', 'cle'); end if; return public.magasin_stats(p_jours); end $$;

grant execute on function public.magasin_stats_c(text, int), public.magasin_stats_p(text, text, int) to anon, authenticated;
