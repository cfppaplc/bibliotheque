-- 29 nov. (Jeremy : « L'onglet Raccords sortis est laid et pas à jour ») : tableau de bord des raccords sortis.
-- À exécuter une fois dans l'éditeur SQL de Supabase. Ne touche à aucune autre fonction (les avis restent ceux de securite-28nov.sql).
-- Tout reste ANONYME : aucun code d'élève ni prénom n'est lu ni renvoyé (Loi 25).

-- 1) Rattrapage : une commande « remise » qui n'aurait pas été comptée (déclencheur absent ou désactivé un moment) est ajoutée.
--    Sans effet si tout est déjà compté (même requête que magasin.sql).
insert into public.magasin_sorties (panier, jour, ens, groupe, n, nom, r, q)
  select p.id, (coalesce(p.t_remis, p.t) at time zone 'America/Toronto')::date, p.ens, p.groupe, i->>'n', i->>'nom', i->>'r', greatest(1, coalesce((i->>'q')::int, 1))
  from public.panier p, jsonb_array_elements(coalesce(p.items, '[]'::jsonb)) i
  where p.etat = 'remis' and not exists (select 1 from public.magasin_sorties s where s.panier = p.id);

-- 2) Classement par raccord : deux raccords sans numéro (ou de même numéro mais de nom différent) ne sont plus fusionnés en une ligne;
--    « aujourd'hui » = date de Montréal (pas la date UTC du serveur). Même signature et mêmes colonnes qu'avant.
create or replace function public.panier_stats(p_depuis date, p_jusqua date default null, p_groupe text default null)
returns table(n text, nom text, q bigint, fois bigint) language sql stable security definer set search_path = public as $$
  select max(s.n), max(s.nom), sum(s.q)::bigint, count(distinct s.panier)::bigint from public.magasin_sorties s
  where s.jour >= p_depuis and s.jour <= coalesce(p_jusqua, (now() at time zone 'America/Toronto')::date) and (p_groupe is null or s.groupe = p_groupe)
  group by coalesce(s.n, ''), lower(coalesce(s.nom, '')) order by 3 desc, 2 limit 500;
$$;

-- 3) Nouveau : résumé de la période en une seule requête (total de pièces, nombre de commandes remises, articles différents, pièces par jour).
create or replace function public.panier_sorties_resume(p_depuis date, p_jusqua date default null, p_groupe text default null)
returns jsonb language sql stable security definer set search_path = public as $$
  with s as (select jour, panier, coalesce(nullif(n, ''), lower(nom)) a, q from public.magasin_sorties
             where jour >= p_depuis and jour <= coalesce(p_jusqua, (now() at time zone 'America/Toronto')::date) and (p_groupe is null or groupe = p_groupe))
  select jsonb_build_object(
    'q', coalesce((select sum(q) from s), 0), 'c', (select count(distinct panier) from s), 'art', (select count(distinct a) from s),
    'jours', coalesce((select jsonb_agg(jsonb_build_object('j', jour, 'q', q, 'c', c) order by jour)
                       from (select jour, sum(q) q, count(distinct panier) c from s group by jour) x), '[]'::jsonb));
$$;

revoke all on function public.panier_stats(date, date, text), public.panier_sorties_resume(date, date, text) from public;
grant execute on function public.panier_stats(date, date, text), public.panier_sorties_resume(date, date, text) to anon, authenticated;
