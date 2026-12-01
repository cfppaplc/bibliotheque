-- 30 nov. (Jeremy : « sur le dossier de l'élève, on pourrait supprimer toutes les infos présentes; plusieurs ont servi de test ») :
-- l'ADMINISTRATEUR seulement (admin_ok) efface, pour UN élève (son numéro), les données choisies :
--   a = absences signalées, c = commandes au magasin, v = avis du magasinier, s = santé-sécurité.
-- Effacé pour de bon (Loi 25 : rien n'est gardé). Retourne le nombre de lignes effacées par sorte. Peut être relancé sans danger.
create or replace function public.dossier_vider(p_admin text, p_jeton text, p_code text, p_quoi text[]) returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare na int := 0; nc int := 0; nv int := 0; ns int := 0;
begin
  if not public.admin_ok(p_admin, p_jeton) or p_code !~ '^\d{5}$' then return jsonb_build_object('ok', false); end if;
  if 'a' = any(p_quoi) then delete from public.absence where code = p_code; get diagnostics na = row_count; end if;
  if 'v' = any(p_quoi) then delete from public.magasin_avis where code = p_code; get diagnostics nv = row_count; end if;
  if 'c' = any(p_quoi) then delete from public.panier where code = p_code; get diagnostics nc = row_count; end if;
  if 's' = any(p_quoi) then delete from public.sst_signal where code = p_code; get diagnostics ns = row_count; end if;
  return jsonb_build_object('ok', true, 'a', na, 'c', nc, 'v', nv, 's', ns);
end; $$;
revoke all on function public.dossier_vider(text, text, text, text[]) from public;
grant execute on function public.dossier_vider(text, text, text, text[]) to anon, authenticated;

-- 30 nov. (Jeremy : « on peut choisir la catégorie, mais des fois on veut juste en supprimer une ») : une seule donnée à la fois.
create or replace function public.dossier_effacer(p_admin text, p_jeton text, p_sorte text, p_id uuid) returns boolean language plpgsql security definer set search_path = public, extensions as $$
begin
  if not public.admin_ok(p_admin, p_jeton) then return false; end if;
  if p_sorte = 'a' then delete from public.absence where id = p_id;
  elsif p_sorte = 'v' then delete from public.magasin_avis where id = p_id;
  elsif p_sorte = 'c' then delete from public.panier where id = p_id;
  elsif p_sorte = 's' then delete from public.sst_signal where id = p_id;
  else return false; end if;
  return found;
end; $$;
revoke all on function public.dossier_effacer(text, text, text, uuid) from public;
grant execute on function public.dossier_effacer(text, text, text, uuid) to anon, authenticated;
