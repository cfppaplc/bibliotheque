-- 21 déc. 2026 (Jeremy : « je veux une façon de modifier l'horaire sans publier »; administrateurs seulement; les élèves le voient tout de suite)
-- À exécuter UNE fois dans Supabase (SQL Editor). Idempotent. Après securite-28nov.sql (admin_ok, audit_noter).
-- Les fichiers d'horaire, déjà CHIFFRÉS par l'Administration (mêmes fichiers que horaires/*.json sur le site), sont gardés ici.
-- La lecture est publique comme les fichiers du site (contenu chiffré pour les mêmes comptes); l'écriture : administrateur seulement.

create table if not exists public.horaire_fichier (nom text primary key, contenu text not null, maj timestamptz not null default now(), par text);
alter table public.horaire_fichier enable row level security;   -- aucune politique : seulement par les fonctions ci-dessous

create or replace function public.horaire_fichiers_lire() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_object_agg(nom, contenu), '{}'::jsonb) from public.horaire_fichier;
$$;

create or replace function public.horaire_fichiers_ecrire(p_ens text, p_jeton text, p_fichiers jsonb) returns integer
language plpgsql security definer set search_path = public, extensions as $$
declare k text; v jsonb; n integer := 0;
begin
  if not public.admin_ok(p_ens, p_jeton) or jsonb_typeof(p_fichiers) <> 'object' then return -1; end if;
  for k, v in select * from jsonb_each(p_fichiers) loop
    if k !~ '^horaires/(groupes\.chiffre\.json|groupe-[A-Za-z0-9]+\.chiffre\.json|eleves\.json|fermetures\.json)$' or jsonb_typeof(v) <> 'string' or length(v #>> '{}') > 600000 then continue; end if;
    insert into public.horaire_fichier (nom, contenu, maj, par) values (k, v #>> '{}', now(), p_ens)
      on conflict (nom) do update set contenu = excluded.contenu, maj = excluded.maj, par = excluded.par;
    n := n + 1;
  end loop;
  -- ensemble complet (eleves.json fourni) : un groupe retiré de l'horaire perd son fichier
  if p_fichiers ? 'horaires/eleves.json' then
    delete from public.horaire_fichier where nom like 'horaires/groupe-%' and not (p_fichiers ? nom);
  end if;
  perform public.audit_noter('horaire_enregistre', p_ens, null);
  return n;
end $$;

revoke all on function public.horaire_fichiers_lire(), public.horaire_fichiers_ecrire(text, text, jsonb) from public;
grant execute on function public.horaire_fichiers_lire(), public.horaire_fichiers_ecrire(text, text, jsonb) to anon, authenticated;
