-- 18 déc. 2026 (Jeremy : « quand j'efface un élève du groupe, il doit perdre ses accès ») :
-- le code de carte d'un élève retiré est effacé du magasin : sa carte ne peut plus envoyer de commandes (carte_reelle_ok ne la reconnaît plus).
-- Appelé par la Gestion de classe (js/admin-sec-classe.js, cartesRetirees) avec la désactivation de la carte (carte_acces_desactiver).
-- Administrateur seulement. À exécuter une fois dans Supabase (SQL Editor). Ne touche à aucune autre fonction.
create or replace function public.carte_code_retirer(p_ens text, p_jeton text, p_codes text[]) returns int language plpgsql volatile security definer set search_path = public, extensions as $$
declare n int;
begin
  if not public.admin_ok(p_ens, p_jeton) then return -1; end if;
  delete from public.carte_code where code = any (coalesce(p_codes, '{}'));
  get diagnostics n = row_count;
  perform public.audit_noter('carte_code_retire', p_ens, '×' || n);
  return n;
end $$;
revoke all on function public.carte_code_retirer(text, text, text[]) from public;
grant execute on function public.carte_code_retirer(text, text, text[]) to anon, authenticated;
