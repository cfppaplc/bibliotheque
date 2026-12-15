-- 15 déc. 2026 (Jeremy : « envoie une commande test à Marc Michaud ») :
-- la carte d'essai (groupe ESSAI) peut envoyer une commande à n'importe quel compte de la table enseignants,
-- plus seulement aux administrateurs. Les vraies cartes ne changent pas (carte_reelle_ok).
-- À exécuter une fois dans Supabase (SQL Editor). Remplace seulement carte_dest_ok de securite-28nov.sql.
create or replace function public.carte_dest_ok(p_code text, p_cle text, p_groupe text, p_dest text[]) returns boolean language sql stable security definer set search_path = public, extensions as $$
  select public.carte_reelle_ok(p_code, p_cle) or (p_groupe = 'ESSAI' and coalesce(array_length(p_dest, 1), 0) > 0
    and not exists (select 1 from unnest(p_dest) x where not exists (select 1 from public.enseignants e where e.id = x)));
$$;
