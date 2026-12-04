-- Rendez-vous dans l'horaire de l'ENSEIGNANT (3 déc. 2026; Jeremy : « le rendez-vous doit aussi se mettre dans l'horaire du prof »).
-- À exécuter UNE fois dans Supabase (SQL Editor), APRÈS outils/rdv-eleve.sql. Ne change rien d'autre.
--   Rend les rendez-vous que l'enseignant a créés (groupe_message.ens = lui), des 14 derniers jours et à venir. Aucun nom d'élève (rdv.c = numéro).
create or replace function public.rdv_liste_prof(p_ens text, p_jeton text)
returns jsonb language plpgsql stable security definer set search_path = public, extensions as $$
begin
  if not public.panier_prof_ok(p_ens, p_jeton) then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', id, 'groupe', groupe, 'rdv', rdv) order by (rdv->>'d'))
    from public.groupe_message where ens = p_ens and rdv is not null and not retire and (rdv->>'d')::date >= current_date - 14), '[]'::jsonb);
end $$;
grant execute on function public.rdv_liste_prof(text, text) to anon, authenticated;
