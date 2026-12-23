-- 23 déc. 2026 (Jeremy : « l'admin pourrait modifier les articles avec un appui long »). À exécuter UNE fois dans Supabase (SQL Editor). Idempotent.
-- Corrections d'articles du magasin faites par un administrateur depuis le Portail : elles s'ajoutent par-dessus magasin-catalogue.json
-- (lecture publique comme le catalogue; écriture : administrateur seulement, admin_ok de securite-28nov.sql).
create table if not exists public.magasin_article (id text primary key, donnees jsonb not null, maj timestamptz not null default now(), par text);
alter table public.magasin_article enable row level security;   -- aucune politique : seulement par les fonctions ci-dessous

create or replace function public.magasin_articles_lire() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_object_agg(id, donnees), '{}'::jsonb) from public.magasin_article;
$$;

-- p_donnees = { nom, n, cat, mat, d, r, prix, cache } (seulement ces champs); null = retirer la correction (retour au catalogue)
create or replace function public.magasin_article_ecrire(p_ens text, p_jeton text, p_id text, p_donnees jsonb) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare d jsonb := '{}'::jsonb; k text;
begin
  if not public.admin_ok(p_ens, p_jeton) then return jsonb_build_object('ok', false, 'err', 'admin'); end if;
  if coalesce(p_id, '') !~ '^[A-Za-z0-9._-]{1,40}$' then return jsonb_build_object('ok', false, 'err', 'id'); end if;
  if p_donnees is null or jsonb_typeof(p_donnees) = 'null' then delete from public.magasin_article where id = p_id; return jsonb_build_object('ok', true); end if;
  if jsonb_typeof(p_donnees) <> 'object' then return jsonb_build_object('ok', false, 'err', 'donnees'); end if;
  foreach k in array array['nom', 'n', 'cat', 'mat', 'd', 'r'] loop
    if p_donnees ? k and jsonb_typeof(p_donnees -> k) = 'string' and length(p_donnees ->> k) <= 160 then d := d || jsonb_build_object(k, p_donnees ->> k); end if;
  end loop;
  if p_donnees ? 'prix' and jsonb_typeof(p_donnees -> 'prix') = 'number' and (p_donnees ->> 'prix')::numeric between 0 and 100000 then d := d || jsonb_build_object('prix', (p_donnees ->> 'prix')::numeric); end if;
  if p_donnees ? 'cache' and jsonb_typeof(p_donnees -> 'cache') = 'boolean' then d := d || jsonb_build_object('cache', (p_donnees ->> 'cache')::boolean); end if;
  if d = '{}'::jsonb or (d ? 'nom' and length(trim(d ->> 'nom')) < 2) then return jsonb_build_object('ok', false, 'err', 'donnees'); end if;
  insert into public.magasin_article (id, donnees, maj, par) values (p_id, d, now(), p_ens)
    on conflict (id) do update set donnees = excluded.donnees, maj = excluded.maj, par = excluded.par;
  return jsonb_build_object('ok', true);
end $$;

grant execute on function public.magasin_articles_lire(), public.magasin_article_ecrire(text, text, text, jsonb) to anon, authenticated;
