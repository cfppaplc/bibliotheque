-- Connexion Face ID / empreinte (clés d'accès, « passkeys ») — 3 déc. 2026 (Jeremy : « on travaille sur les connexions bio »).
-- À exécuter UNE fois dans Supabase (SQL Editor). Ne remplace rien d'existant.
--   La biométrie ne quitte jamais l'appareil (Face ID, empreinte, NIP de l'appareil). Le serveur garde seulement, par clé d'accès :
--   cred  = identifiant de la clé d'accès (aléatoire, donné par l'appareil)
--   compte = identifiant Métier+ (prenom.nom)
--   blob  = la clé privée du compte, CHIFFRÉE avec un secret que seule la clé d'accès sait produire (extension PRF) : illisible pour le serveur
--   preuve_h = empreinte d'une preuve tirée du même secret : sans la clé d'accès, impossible de lire ou de retirer l'enveloppe.

create table if not exists public.passkey (
  cred text primary key,
  compte text not null,
  blob text not null,
  preuve_h text not null,
  t timestamptz not null default now(),
  vu timestamptz
);
alter table public.passkey enable row level security;   -- aucune politique : accès seulement par les fonctions ci-dessous

create or replace function public.passkey_ajouter(p_cred text, p_compte text, p_blob text, p_preuve text)
returns boolean language plpgsql security definer set search_path = public, extensions as $$
begin
  if p_cred !~ '^[A-Za-z0-9_-]{16,400}$' or p_compte !~ '^[a-z0-9._-]{3,64}$' or length(p_blob) > 4000 or p_preuve !~ '^[A-Za-z0-9_-]{40,60}$' then return false; end if;
  if (select count(*) from public.passkey where compte = p_compte) >= 10 then return false; end if;
  insert into public.passkey (cred, compte, blob, preuve_h) values (p_cred, p_compte, p_blob, encode(extensions.digest(p_preuve, 'sha256'), 'hex'))
    on conflict (cred) do nothing;
  return true;
end $$;

create or replace function public.passkey_lire(p_cred text, p_preuve text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare r public.passkey;
begin
  select * into r from public.passkey where cred = p_cred and preuve_h = encode(extensions.digest(coalesce(p_preuve, ''), 'sha256'), 'hex');
  if not found then return null; end if;
  update public.passkey set vu = now() where cred = p_cred;
  return jsonb_build_object('compte', r.compte, 'blob', r.blob);
end $$;

create or replace function public.passkey_retirer(p_cred text, p_preuve text)
returns boolean language plpgsql security definer set search_path = public, extensions as $$
begin
  delete from public.passkey where cred = p_cred and preuve_h = encode(extensions.digest(coalesce(p_preuve, ''), 'sha256'), 'hex');
  return found;
end $$;

revoke all on function public.passkey_ajouter(text, text, text, text) from public;
revoke all on function public.passkey_lire(text, text) from public;
revoke all on function public.passkey_retirer(text, text) from public;
grant execute on function public.passkey_ajouter(text, text, text, text) to anon, authenticated;
grant execute on function public.passkey_lire(text, text) to anon, authenticated;
grant execute on function public.passkey_retirer(text, text) to anon, authenticated;
