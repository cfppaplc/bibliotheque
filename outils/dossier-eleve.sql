-- 29 nov. : dossier de l'élève en tableau de bord (js/dossier-eleve.js) — à exécuter une fois dans Supabase (SQL Editor), après securite-28nov.sql.
-- Avis du magasinier d'un élève avec la commande liée et « vu » (pour l'enseignant qui demande, et si un autre enseignant l'a vu).
-- Aucune nouvelle donnée : mêmes lignes et même vérification que panier_eleve_avis (panier_prof_ok). Tant que cette fonction
-- n'existe pas, la fiche se rabat sur panier_eleve_avis (date et règle seulement).
create or replace function public.panier_dossier_avis(p_ens text, p_jeton text, p_code text)
returns table(id uuid, t timestamptz, regle smallint, panier uuid, vu boolean, vus int) language sql stable security definer set search_path = public as $$
  select a.id, a.t, a.regle, a.panier, p_ens = any(a.vu), coalesce(array_length(a.vu, 1), 0)
  from public.magasin_avis a
  where (a.ens = p_ens or p_ens = any(a.profs)) and a.code = p_code and public.panier_prof_ok(p_ens, p_jeton)
  order by a.t desc limit 100;
$$;
revoke all on function public.panier_dossier_avis(text, text, text) from public;
grant execute on function public.panier_dossier_avis(text, text, text) to anon, authenticated;
