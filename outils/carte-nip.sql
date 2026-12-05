-- 4 déc. 2026 (Jeremy : Paramètres de Mon accès → « Changer mon NIP ») : l'élève change son NIP lui-même.
-- À exécuter UNE fois dans Supabase (SQL Editor), après outils/carte-connexion.sql. Ne change aucune autre fonction.
-- Le NIP actuel est vérifié ici (bcrypt, mêmes erreurs comptées et mêmes pauses qu'à la connexion); le nouvel « env » (Kg chiffrée avec code + nouveau NIP)
-- est calculé sur le cellulaire : le serveur ne voit jamais les NIP.
create or replace function public.carte_acces_nip_changer(p_code_h text, p_verif text, p_sel text, p_verif_nv text, p_env text, p_app text default null)
returns jsonb language plpgsql volatile security definer set search_path = public, extensions as $$
declare r public.carte_acces; s int;
begin
  s := public.carte_pause(p_app); if s > 0 then return jsonb_build_object('r', 'pause', 's', s); end if;
  if coalesce(p_verif_nv, '') !~ '^[0-9a-f]{64}$' or length(coalesce(p_sel, '')) not between 16 and 64 or length(coalesce(p_env, '')) not between 40 and 400 then return jsonb_build_object('r', 'non'); end if;
  select * into r from public.carte_acces where code_h = p_code_h for update;
  if not found or r.etat <> 'active' or r.nip_h is null then perform public.carte_inconnue(p_app); return jsonb_build_object('r', 'non'); end if;
  if r.echecs >= 10 then return jsonb_build_object('r', 'bloquee'); end if;
  if coalesce(p_verif, '') !~ '^[0-9a-f]{64}$' or extensions.crypt(p_verif, r.nip_h) <> r.nip_h then return public.carte_apres_echec(p_code_h, p_app); end if;
  update public.carte_acces set sel = p_sel, nip_h = extensions.crypt(p_verif_nv, extensions.gen_salt('bf', 8)),
    env = extensions.pgp_sym_encrypt(p_env, public.carte_cle_serveur()), echecs = 0, derniere = now() where code_h = p_code_h;
  perform public.audit_noter('carte_nip_change', null, left(r.id, 10));
  return jsonb_build_object('r', 'ok');
end $$;
revoke all on function public.carte_acces_nip_changer(text, text, text, text, text, text) from public;
grant execute on function public.carte_acces_nip_changer(text, text, text, text, text, text) to anon, authenticated;
select 'carte-nip ok' as resultat;
