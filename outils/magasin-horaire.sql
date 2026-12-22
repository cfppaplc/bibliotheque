-- 21 déc. 2026 : horaire du magasin en ligne dans la base (Jeremy : « modifier l'horaire directement dans mon Portail, avec les mêmes options que dans Administration »).
-- NOUVEAU fichier, idempotent (peut être relancé). À exécuter APRÈS securite-28nov.sql (utilise admin_ok et audit_noter).
-- Sans ce fichier, le site se replie sur reglages.json (magasinHeures), effectif après « Publier ».
create table if not exists public.magasin_horaire (
  id   int primary key default 1 check (id = 1),
  h    jsonb not null,
  maj  timestamptz not null default now(),
  par  text
);
alter table public.magasin_horaire enable row level security;   -- aucune politique : seulement par les fonctions ci-dessous

-- Lecture par tous (élèves compris) : l'horaire seulement (null tant que rien n'a été enregistré).
create or replace function public.magasin_horaire_lire() returns jsonb
language sql stable security definer set search_path = public, extensions as $$
  select (select h from public.magasin_horaire where id = 1);
$$;

-- Modification : administrateur seulement (admin_ok), journalisée dans audit. Forme vérifiée : objet avec jours et plages, moins de 20 Ko.
create or replace function public.magasin_horaire_regler(p_ens text, p_jeton text, p_h jsonb) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
begin
  if p_h is null or jsonb_typeof(p_h) <> 'object' or jsonb_typeof(p_h->'jours') <> 'array' or jsonb_typeof(p_h->'plages') <> 'array'
     or length(p_h::text) > 20000 or not public.admin_ok(p_ens, p_jeton) then return false; end if;
  insert into public.magasin_horaire (id, h, maj, par) values (1, p_h, now(), p_ens)
    on conflict (id) do update set h = excluded.h, maj = excluded.maj, par = excluded.par;
  perform public.audit_noter('magasin_horaire', p_ens, null);
  return true;
end $$;

revoke all on function public.magasin_horaire_lire(), public.magasin_horaire_regler(text, text, jsonb) from public;
grant execute on function public.magasin_horaire_lire(), public.magasin_horaire_regler(text, text, jsonb) to anon, authenticated;
