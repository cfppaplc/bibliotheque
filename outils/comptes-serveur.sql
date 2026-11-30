-- © 2026 Jérémy Raymond. Métier+ — clés des comptes enseignants gardées au serveur (audit du 29 nov., faille 2, solution 2)
-- À exécuter UNE fois dans Supabase → SQL Editor, APRÈS securite-28nov.sql ET securite-29nov.sql.
-- (securite-29nov.sql donne à chaque enseignant sa clé d'approbation : elle sert ici à son inscription automatique.)
-- Idempotent : peut être relancé sans danger. Ne touche à aucune table existante ni aux comptes de groupe d'élèves.
--
-- Avant : comptes.json (public) contenait, pour chaque compte, le sel + la clé privée chiffrée par le mot de passe.
--   N'importe qui pouvait essayer des mots de passe chez lui, sans limite (la marque AES-GCM dit « bon / pas bon »).
-- Maintenant, pour les comptes enseignants (et l'administrateur) :
--   - l'enveloppe (clé privée chiffrée par le mot de passe) est gardée ici, table fermée (RLS, aucun droit direct);
--   - pour la recevoir, il faut une PREUVE tirée du mot de passe : PBKDF2(mot de passe, sel) = clé K (ouvre l'enveloppe,
--     ne sort jamais du navigateur); preuve = HMAC-SHA-256(K, "metier+|preuve-connexion|v1"); le serveur ne garde que
--     sha256(preuve). Le serveur ne peut donc pas ouvrir l'enveloppe, et l'empreinte ne sert à rien sans le serveur;
--   - essais limités : 5 erreurs de suite par compte ou par appareil = pause de 15 min, puis 30, 60… (24 h au plus);
--     30 erreurs par adresse Internet (toute l'école partage la même) = pause de 15 min. Message toujours le même.
--   - 5 erreurs de suite sur un compte administrateur = avis dans la boîte des signalements.

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.compte_cle (
  id       text primary key,          -- identifiant du compte (prenom.nom)
  sel      text not null,             -- sel PBKDF2 (base64, pas secret)
  env      text not null,             -- {"i":iv,"c":clé privée chiffrée} (base64) : ouverte seulement avec le mot de passe
  preuve_h text not null,             -- sha256 de la preuve (hexadécimal)
  migre    boolean not null default false,   -- l'enveloppe a été retirée de comptes.json (Administration → Comptes)
  par      text,                      -- 'soi' (inscription à la connexion), compte admin qui l'a écrite, ou 'mdp' (changé par la personne)
  maj      timestamptz not null default now()
);
alter table public.compte_cle enable row level security;   -- aucune règle : seulement par les fonctions ci-dessous
revoke all on public.compte_cle from anon, authenticated;

create table if not exists public.compte_essai (
  cle     text primary key,           -- 'c:<compte>' | 'a:<appareil>' | 'i:<adresse>'
  n       int not null default 0,     -- erreurs de suite
  pauses  int not null default 0,     -- pauses déjà données (la suivante est 2 fois plus longue)
  jusqua  timestamptz,
  t       timestamptz not null default now()
);
alter table public.compte_essai enable row level security;
revoke all on public.compte_essai from anon, authenticated;

-- ---------- outils internes (jamais ouverts au site) ----------
create or replace function public.compte_h(p_preuve text) returns text language sql immutable set search_path = public, extensions as $$
  select case when coalesce(p_preuve, '') ~ '^[0-9a-f]{64}$' then encode(extensions.digest(decode(p_preuve, 'hex'), 'sha256'), 'hex') end;
$$;
create or replace function public.compte_ip() returns text language plpgsql stable as $$
declare h json;
begin
  begin h := current_setting('request.headers', true)::json; exception when others then return null; end;
  return nullif(left(trim(split_part(coalesce(h->>'x-forwarded-for', h->>'x-real-ip', ''), ',', 1)), 64), '');
end $$;
create or replace function public.compte_cles(p_id text, p_appareil text) returns text[] language sql stable set search_path = public as $$
  select array_remove(array['c:' || p_id,
    case when coalesce(p_appareil, '') ~ '^[0-9a-f]{32}$' then 'a:' || p_appareil end,
    case when public.compte_ip() is not null then 'i:' || public.compte_ip() end], null);
$$;
-- secondes de pause restantes (0 = libre)
create or replace function public.compte_attente(p_cles text[]) returns int language sql stable set search_path = public as $$
  select coalesce(ceil(extract(epoch from max(jusqua) - now()))::int, 0) from public.compte_essai where cle = any(p_cles) and jusqua > now();
$$;
create or replace function public.compte_echec(p_cles text[], p_id text) returns void language plpgsql security definer set search_path = public as $$
declare k text; e public.compte_essai; seuil int;
begin
  foreach k in array p_cles loop
    seuil := case when k like 'i:%' then 30 else 5 end;
    insert into public.compte_essai (cle) values (k) on conflict (cle) do nothing;
    select * into e from public.compte_essai where cle = k for update;
    if e.t < now() - interval '24 hours' then e.n := 0; e.pauses := 0; end if;   -- vieilles erreurs oubliées
    e.n := e.n + 1;
    if e.n >= seuil then
      e.pauses := e.pauses + 1; e.n := 0;
      e.jusqua := now() + least(interval '15 minutes' * (2 ^ least(case when k like 'i:%' then 0 else e.pauses - 1 end, 7)), interval '24 hours');
      if k = 'c:' || p_id and exists (select 1 from public.enseignants where id = p_id and admin) then
        begin
          perform public.boite_poster('metierplus-signal-f3ce60fd2f6c0f46',
            'Connexion : ' || (e.pauses * 5) || ' mots de passe incorrects sur le compte administrateur ' || p_id || ' (compte en pause ' ||
            ceil(extract(epoch from e.jusqua - now()) / 60) || ' min). Si ce n''est pas toi, change ton mot de passe.', 'Alerte de connexion', 4, 'warning');
        exception when others then null; end;
      end if;
    end if;
    update public.compte_essai set n = e.n, pauses = e.pauses, jusqua = e.jusqua, t = now() where cle = k;
  end loop;
  delete from public.compte_essai where t < now() - interval '7 days' and (jusqua is null or jusqua < now());
end $$;
create or replace function public.compte_reussite(p_cles text[]) returns void language sql security definer set search_path = public as $$
  delete from public.compte_essai where cle = any(p_cles) and cle not like 'i:%';   -- l'adresse de l'école n'est pas remise à zéro par un seul compte
$$;
create or replace function public.compte_env_ok(p_sel text, p_env text) returns boolean language plpgsql immutable as $$
declare j json;
begin
  if coalesce(p_sel, '') !~ '^[A-Za-z0-9+/=]{16,64}$' or length(coalesce(p_env, '')) not between 20 and 4000 then return false; end if;
  begin j := p_env::json; exception when others then return false; end;
  return coalesce(j->>'i', '') ~ '^[A-Za-z0-9+/=]{16,24}$' and coalesce(j->>'c', '') ~ '^[A-Za-z0-9+/=]+$' and length(j->>'c') between 40 and 3800;
end $$;

-- ---------- 1. connexion (ouvert au site) ----------
-- sel du compte (pas secret). null = compte pas au serveur (le site prend alors l'ancienne façon, si comptes.json l'a encore)
create or replace function public.compte_sel(p_id text) returns text language sql stable security definer set search_path = public as $$
  select sel from public.compte_cle where id = lower(p_id);
$$;
-- preuve correcte → { ok:true, env } ; sinon { ok:false } ou { ok:false, attente:<secondes> }. Jamais l'enveloppe sans la preuve.
create or replace function public.compte_ouvrir(p_id text, p_preuve text, p_appareil text default null)
returns jsonb language plpgsql volatile security definer set search_path = public, extensions as $$
declare id0 text := lower(coalesce(p_id, '')); ks text[]; att int; r public.compte_cle;
begin
  if id0 !~ '^[a-z0-9._-]{3,60}$' then return jsonb_build_object('ok', false); end if;
  ks := public.compte_cles(id0, p_appareil);
  att := public.compte_attente(ks);
  if att > 0 then return jsonb_build_object('ok', false, 'attente', att); end if;
  select * into r from public.compte_cle where id = id0;
  if found and public.compte_h(p_preuve) = r.preuve_h then
    perform public.compte_reussite(ks);
    return jsonb_build_object('ok', true, 'env', r.env, 'sel', r.sel);
  end if;
  perform public.compte_echec(ks, id0);
  att := public.compte_attente(ks);
  return case when att > 0 then jsonb_build_object('ok', false, 'attente', att) else jsonb_build_object('ok', false) end;
end $$;

-- changer son propre mot de passe : l'ancienne preuve est exigée (mêmes limites d'essais); même clé privée, nouvelle enveloppe
create or replace function public.compte_mdp_changer(p_id text, p_preuve text, p_appareil text, p_sel text, p_env text, p_preuve_h text)
returns jsonb language plpgsql volatile security definer set search_path = public, extensions as $$
declare id0 text := lower(coalesce(p_id, '')); ks text[]; att int; r public.compte_cle;
begin
  if id0 !~ '^[a-z0-9._-]{3,60}$' or not public.compte_env_ok(p_sel, p_env) or coalesce(p_preuve_h, '') !~ '^[0-9a-f]{64}$' then return jsonb_build_object('ok', false); end if;
  ks := public.compte_cles(id0, p_appareil);
  att := public.compte_attente(ks);
  if att > 0 then return jsonb_build_object('ok', false, 'attente', att); end if;
  select * into r from public.compte_cle where id = id0 for update;
  if not found or public.compte_h(p_preuve) is distinct from r.preuve_h then
    perform public.compte_echec(ks, id0); att := public.compte_attente(ks);
    return case when att > 0 then jsonb_build_object('ok', false, 'attente', att) else jsonb_build_object('ok', false) end;
  end if;
  perform public.compte_reussite(ks);
  update public.compte_cle set sel = p_sel, env = p_env, preuve_h = p_preuve_h, par = 'mdp', maj = now() where id = id0;
  perform public.audit_noter('mdp_change', id0, id0);
  return jsonb_build_object('ok', true);
end $$;

-- inscription automatique à la connexion (ancienne façon réussie dans le navigateur) : l'enseignant prouve qui il est avec
-- sa clé d'approbation (securite-29nov.sql) et dépose son enveloppe (copie exacte de comptes.json) + l'empreinte de sa preuve.
-- Seulement si le compte n'est pas déjà au serveur (sinon : 'deja'; pour changer : compte_mdp_changer ou l'administrateur).
create or replace function public.compte_cle_inscrire(p_id text, p_jeton text, p_sel text, p_env text, p_preuve_h text)
returns text language plpgsql volatile security definer set search_path = public, extensions as $$
begin
  if not public.panier_prof_ok(p_id, p_jeton) or not public.compte_env_ok(p_sel, p_env) or coalesce(p_preuve_h, '') !~ '^[0-9a-f]{64}$' then return 'refus'; end if;
  insert into public.compte_cle (id, sel, env, preuve_h, par) values (p_id, p_sel, p_env, p_preuve_h, 'soi') on conflict (id) do nothing;
  if not found then return 'deja'; end if;
  perform public.audit_noter('cle_inscrite', p_id, p_id);
  return 'cree';
end $$;

-- ---------- 2. administrateur (admin_ok) ----------
-- nouveau compte, nouveau mot de passe donné par l'admin, demande « mot de passe oublié » acceptée (Administration → Publier)
create or replace function public.compte_cle_ecrire(p_admin text, p_jeton text, p_id text, p_sel text, p_env text, p_preuve_h text)
returns boolean language plpgsql volatile security definer set search_path = public, extensions as $$
begin
  if not public.admin_ok(p_admin, p_jeton) or coalesce(p_id, '') !~ '^[a-z0-9._-]{3,60}$' or p_id = 'lecture'
     or not public.compte_env_ok(p_sel, p_env) or coalesce(p_preuve_h, '') !~ '^[0-9a-f]{64}$' then return false; end if;
  insert into public.compte_cle (id, sel, env, preuve_h, migre, par) values (p_id, p_sel, p_env, p_preuve_h, true, p_admin)
  on conflict (id) do update set sel = excluded.sel, env = excluded.env, preuve_h = excluded.preuve_h, migre = true, par = p_admin, maj = now();
  delete from public.compte_essai where cle = 'c:' || p_id;   -- la pause du compte est levée
  perform public.audit_noter('cle_ecrite', p_admin, p_id);
  return true;
end $$;
create or replace function public.compte_cle_retirer(p_admin text, p_jeton text, p_id text)
returns boolean language plpgsql volatile security definer set search_path = public as $$
begin
  if not public.admin_ok(p_admin, p_jeton) or p_id = p_admin then return false; end if;
  delete from public.compte_cle where id = p_id;
  if found then perform public.audit_noter('cle_retiree', p_admin, p_id); end if;
  return true;
end $$;
-- état pour l'aperçu de la migration : qui est au serveur, et l'enveloppe (pour vérifier qu'elle est identique à comptes.json)
create or replace function public.compte_cle_etat(p_admin text, p_jeton text)
returns setof jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', id, 'sel', sel, 'env', env, 'migre', migre, 'par', par, 'maj', maj)
    from public.compte_cle where public.admin_ok(p_admin, p_jeton) order by id;
$$;
-- « Retirer les clés des enseignants du fichier public » : noté au journal (audit), puis le site retire les enveloppes à la publication
create or replace function public.compte_cle_migrer(p_admin text, p_jeton text, p_ids text[])
returns int language plpgsql volatile security definer set search_path = public as $$
declare n int;
begin
  if not public.admin_ok(p_admin, p_jeton) then return -1; end if;
  update public.compte_cle set migre = true, maj = now() where id = any(p_ids) and not migre;
  get diagnostics n = row_count;
  perform public.audit_noter('cles_retirees_public', p_admin, left(array_to_string(p_ids, ','), 80));
  return n;
end $$;

-- ---------- droits ----------
do $$ declare f text; begin
  foreach f in array array['public.compte_h(text)', 'public.compte_ip()', 'public.compte_cles(text,text)', 'public.compte_attente(text[])',
    'public.compte_echec(text[],text)', 'public.compte_reussite(text[])', 'public.compte_env_ok(text,text)'] loop
    execute 'revoke all on function ' || f || ' from public, anon, authenticated';
  end loop;
end $$;
revoke all on function public.compte_sel(text), public.compte_ouvrir(text, text, text), public.compte_mdp_changer(text, text, text, text, text, text),
  public.compte_cle_inscrire(text, text, text, text, text), public.compte_cle_ecrire(text, text, text, text, text, text),
  public.compte_cle_retirer(text, text, text), public.compte_cle_etat(text, text), public.compte_cle_migrer(text, text, text[]) from public;
grant execute on function public.compte_sel(text), public.compte_ouvrir(text, text, text), public.compte_mdp_changer(text, text, text, text, text, text),
  public.compte_cle_inscrire(text, text, text, text, text), public.compte_cle_ecrire(text, text, text, text, text, text),
  public.compte_cle_retirer(text, text, text), public.compte_cle_etat(text, text), public.compte_cle_migrer(text, text, text[]) to anon, authenticated;

-- Contrôle (lecture seulement) : anon ne lit pas les tables; les outils internes sont fermés
-- select has_table_privilege('anon', 'public.compte_cle', 'select') as table_ouverte,
--        has_function_privilege('anon', 'public.compte_echec(text[],text)', 'execute') as interne_ouvert;   -- attendu : false, false
-- Urgence (SQL Editor) : lever la pause d'un compte :  delete from public.compte_essai where cle = 'c:prenom.nom';
