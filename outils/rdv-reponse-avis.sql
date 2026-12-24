-- 23 déc. 2026 (Jeremy, point 8) : avis sur le téléphone de l'enseignant quand un élève accepte ou refuse un rendez-vous.
-- À exécuter UNE fois dans Supabase (SQL Editor), APRÈS messages-rdv.sql. Idempotent.
-- Il faut aussi redéployer la fonction « panier-avis » (outils/supabase/panier-avis/index.ts, branche rdvrep).
create or replace function public.rdv_repondre(p_code text, p_cle text, p_id bigint, p_rep text)
returns boolean language plpgsql security definer set search_path = public, extensions as $$
declare v text; trouve boolean := false;
begin
  if not public.absence_carte_ok(p_code, p_cle) or p_rep not in ('oui', 'non') then return false; end if;
  select reponse, true into v, trouve from public.groupe_message where id = p_id and code_h = public.eleve_code_h(p_code) and rdv is not null and not retire for update;
  if not coalesce(trouve, false) then return false; end if;
  update public.groupe_message set reponse = p_rep where id = p_id;
  if v is distinct from p_rep then
    begin perform public.mp_avis(jsonb_build_object('rdvrep', p_id)); exception when others then null; end;   -- l'avis ne doit jamais empêcher la réponse
  end if;
  return true;
end $$;
grant execute on function public.rdv_repondre(text, text, bigint, text) to anon, authenticated;
