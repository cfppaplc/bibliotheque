-- =====================================================================================================================
-- Métier+ — Connexion de l'élève avec SA carte + NIP (29 nov. 2026, décision de Jeremy)
-- NOUVEAU fichier, idempotent (peut être relancé). À exécuter APRÈS securite-28nov.sql (utilise admin_ok, audit_noter,
-- le secret « mp_secret » du coffre Supabase (vault) et l'extension pgcrypto). Ne modifie AUCUNE fonction existante.
--
-- Principe (rien de nominatif ici) :
--   * carte_groupe : par compte de groupe d'élèves (ex. 2608plca1, fait par l'Administration à partir du groupe de la Gestion d'atelier) :
--     la clé du groupe « Kg » chiffrée pour l'administrateur (enveloppe : seul son appareil l'ouvre) et la clé privée du compte
--     de groupe chiffrée avec Kg (« g »).
--   * carte_acces : une rangée par carte.
--       id     = SHA-256("metier+|carte-acces|<code>|<clé de la carte>")  (preuve qu'on a la carte, 1re activation)
--       code_h = SHA-256("metier+|carte-code|<code à 5 chiffres>")       (pour retrouver la carte; le code n'est pas secret)
--       « attente » : Kg chiffrée avec la clé de la carte seule (avant le choix du NIP; 30 jours au plus);
--       « act_* » : code d'activation à usage unique (8 chiffres, 15 min) pour l'élève qui n'a pas sa carte;
--       « sel » + « nip_h » : bcrypt de l'empreinte PBKDF2(code + NIP) calculée par le navigateur;
--       « env » : Kg chiffrée avec une clé tirée de (code + NIP), chiffrée ENCORE ici avec une clé tirée de mp_secret
--       (une copie de la base sans le coffre ne permet pas de deviner les NIP hors ligne).
--   * Essais limités (Jeremy, 29 nov.) : 10 erreurs de NIP de suite sur une carte = carte BLOQUÉE jusqu'à « Débloquer » (admin ou
--     enseignant) + avis dans la boîte; le compteur revient à 0 à chaque bonne connexion. Code d'activation : 5 erreurs = invalide.
--     Contre l'essai d'un même NIP sur beaucoup de codes : 20 erreurs / heure par appareil → pause 1 h; 60 erreurs / heure par
--     adresse Internet (empreinte du jour; toute l'école partage la même) → pause 1 h; 300 erreurs / 15 min pour tout le site.
-- =====================================================================================================================
create extension if not exists pgcrypto with schema extensions;

create table if not exists public.carte_groupe (
  compte    text primary key check (compte ~ '^[a-z0-9._-]{2,60}$'),   -- identifiant du compte de groupe (comptes.json, eleve:true)
  env_admin jsonb not null default '{}',     -- { compte_admin: enveloppe de Kg pour sa clé publique }
  g         text,                            -- base64(iv + AES-GCM(Kg, {id, d, x, y})) : clé privée du compte de groupe
  emp       text,
  maj       timestamptz not null default now()
);
create table if not exists public.carte_acces (
  id          text primary key check (id ~ '^[0-9a-f]{64}$'),
  code_h      text not null unique check (code_h ~ '^[0-9a-f]{64}$'),
  compte      text not null references public.carte_groupe(compte) on delete cascade,
  etat        text not null default 'attente' check (etat in ('attente', 'active', 'desactivee')),
  attente     text,
  attente_exp timestamptz,
  act_h       text,                          -- bcrypt du code d'activation (empreinte)
  act_blob    text,                          -- Kg chiffrée avec une clé tirée du code d'activation
  act_exp     timestamptz,
  act_echecs  int not null default 0,
  sel         text,
  nip_h       text,
  env         bytea,                         -- pgp_sym_encrypt(Kg chiffrée avec code + NIP, clé du serveur)
  echecs      int not null default 0,        -- erreurs de suite
  pause       timestamptz,
  cree        timestamptz not null default now(),
  derniere    timestamptz,
  desactivee_t timestamptz
);
create index if not exists carte_acces_compte on public.carte_acces (compte);
create table if not exists public.carte_echecs (t timestamptz not null default now(), qui text not null);
alter table public.carte_echecs add column if not exists qui text;   -- 29 nov. : la table existait déjà (outils/carte-code.sql, colonne t seulement)   -- « c:<code_h> », « a:<empreinte d'adresse> », « d:<appareil> »
create index if not exists carte_echecs_qt on public.carte_echecs (qui, t);
create table if not exists public.carte_option (cle text primary key, val jsonb not null, maj timestamptz not null default now());
insert into public.carte_option (cle, val) values ('mdp_groupe', 'true') on conflict (cle) do nothing;   -- transition : mot de passe de groupe (et ancienne carte seule) encore permis

alter table public.carte_groupe enable row level security;   -- aucune règle : seulement par les fonctions ci-dessous
alter table public.carte_acces  enable row level security;
alter table public.carte_echecs enable row level security;
alter table public.carte_option enable row level security;
revoke all on public.carte_groupe, public.carte_acces, public.carte_echecs, public.carte_option from anon, authenticated;

-- ---- outils internes (non appelables de l'extérieur) ----
create or replace function public.carte_cle_serveur() returns text language plpgsql stable security definer set search_path = public, extensions as $$
declare s text;
begin
  select decrypted_secret into s from vault.decrypted_secrets where name = 'mp_secret' limit 1;
  if s is null then raise exception 'carte : secret « mp_secret » absent du coffre Supabase'; end if;
  return encode(extensions.hmac('metier+|carte-env', s, 'sha256'), 'hex');
end $$;
create or replace function public.carte_adresse() returns text language plpgsql stable security definer set search_path = public, extensions as $$
declare h json; ip text;
begin
  begin h := current_setting('request.headers', true)::json; exception when others then h := null; end;
  ip := coalesce(h->>'cf-connecting-ip', split_part(coalesce(h->>'x-forwarded-for', ''), ',', 1), '');
  if ip = '' then return null; end if;
  return left(encode(extensions.digest('metier+|adr|' || current_date::text || '|' || trim(ip), 'sha256'), 'hex'), 24);
end $$;
-- secondes de pause restantes (0 = permis) pour cet appareil, cette adresse, tout le site (la carte, elle, est bloquée : pas de pause)
create or replace function public.carte_pause(p_app text) returns int language plpgsql stable security definer set search_path = public as $$
declare a text := public.carte_adresse(); t0 timestamptz;
begin
  if coalesce(p_app, '') <> '' and (select count(*) from public.carte_echecs where qui = 'd:' || left(p_app, 40) and t > now() - interval '1 hour') >= 20 then
    select min(t) into t0 from (select t from public.carte_echecs where qui = 'd:' || left(p_app, 40) and t > now() - interval '1 hour' order by t desc limit 20) x;
    return greatest(60, extract(epoch from t0 + interval '1 hour' - now())::int); end if;
  if a is not null and (select count(*) from public.carte_echecs where qui = 'a:' || a and t > now() - interval '1 hour') >= 60 then return 3600; end if;
  if (select count(*) from public.carte_echecs where qui like 'c:%' and t > now() - interval '15 minutes') >= 300 then return 900; end if;
  return 0;
end $$;
-- erreur de NIP (ou de code d'activation) sur une carte connue
create or replace function public.carte_echec(p_code_h text, p_app text) returns void language plpgsql volatile security definer set search_path = public as $$
declare a text := public.carte_adresse();
begin
  insert into public.carte_echecs (qui) values ('c:' || left(coalesce(p_code_h, ''), 64));
  if a is not null then insert into public.carte_echecs (qui) values ('a:' || a); end if;
  if coalesce(p_app, '') <> '' then insert into public.carte_echecs (qui) values ('d:' || left(p_app, 40)); end if;
  delete from public.carte_echecs where t < now() - interval '1 day';
end $$;
-- carte inconnue, désactivée ou expirée : comptée seulement pour l'appareil (toute l'école partage la même adresse Internet)
create or replace function public.carte_inconnue(p_app text) returns void language plpgsql volatile security definer set search_path = public as $$
begin
  if coalesce(p_app, '') <> '' then insert into public.carte_echecs (qui) values ('d:' || left(p_app, 40)); end if;
end $$;
-- mauvais NIP : compteur de la carte; à 10 = bloquée + avis à l'admin (boîte). Réponse « mauvais », « bloquee » ou « pause »
create or replace function public.carte_apres_echec(p_code_h text, p_app text) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare n int; cpt text; s int;
begin
  perform public.carte_echec(p_code_h, p_app);
  update public.carte_acces set echecs = echecs + 1 where code_h = p_code_h returning echecs, compte into n, cpt;
  if n = 10 then
    begin perform public.boite_poster('metierplus-signal-f3ce60fd2f6c0f46', 'Une carte du groupe ' || cpt || ' est bloquée après 10 essais de NIP. Administration → Groupes et élèves → Cartes : Débloquer.', 'Carte bloquée', 3, 'carte');
    exception when others then null; end;
    perform public.audit_noter('carte_bloquee', null, cpt);
  end if;
  if n >= 10 then return jsonb_build_object('r', 'bloquee'); end if;
  s := public.carte_pause(p_app);
  return case when s > 0 then jsonb_build_object('r', 'pause', 's', s) else jsonb_build_object('r', 'mauvais') end;
end $$;

-- ---- élève ----
-- 1. Début (code_h; p_id seulement si l'élève a sa carte) : « choisir » (rend la copie en attente, chiffrée avec la clé de la carte),
--    « activation » (pas de carte : il faut le code d'activation de l'enseignant), « nip » (rend le sel), « pause », « non ».
create or replace function public.carte_acces_debut(p_code_h text, p_id text default null, p_app text default null) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare r public.carte_acces; s int;
begin
  s := public.carte_pause(p_app); if s > 0 then return jsonb_build_object('r', 'pause', 's', s); end if;
  select * into r from public.carte_acces where code_h = p_code_h;
  if found and r.etat = 'active' and r.echecs >= 10 then return jsonb_build_object('r', 'bloquee'); end if;
  if not found or r.etat = 'desactivee' or (r.etat = 'attente' and (r.attente is null or r.attente_exp < now()) and (r.act_exp is null or r.act_exp < now()))
     or (p_id is not null and p_id <> r.id) then
    perform public.carte_inconnue(p_app); return jsonb_build_object('r', 'non');
  end if;
  if r.etat = 'attente' then
    if p_id = r.id and r.attente is not null and r.attente_exp >= now() then return jsonb_build_object('r', 'choisir', 'a', r.attente); end if;
    return jsonb_build_object('r', 'activation', 'compte', r.compte);
  end if;
  return jsonb_build_object('r', 'nip', 'sel', r.sel, 'compte', r.compte);   -- compte de groupe (ex. 2608plca1) : « c'est bien toi ? »
end $$;
-- 1 b. Sans la carte : code d'activation (empreinte) → Kg chiffrée avec le code d'activation
create or replace function public.carte_acces_code_activation(p_code_h text, p_act text, p_app text default null) returns jsonb language plpgsql volatile security definer set search_path = public, extensions as $$
declare r public.carte_acces; s int;
begin
  s := public.carte_pause(p_app); if s > 0 then return jsonb_build_object('r', 'pause', 's', s); end if;
  select * into r from public.carte_acces where code_h = p_code_h;
  if not found or r.etat <> 'attente' or r.act_h is null or r.act_exp < now() then perform public.carte_inconnue(p_app); return jsonb_build_object('r', 'non'); end if;
  if coalesce(p_act, '') !~ '^[0-9a-f]{64}$' or extensions.crypt(p_act, r.act_h) <> r.act_h then
    perform public.carte_echec(p_code_h, p_app);
    update public.carte_acces set act_echecs = act_echecs + 1 where code_h = p_code_h returning act_echecs into s;
    if s >= 5 then update public.carte_acces set act_h = null, act_blob = null, act_exp = null, act_echecs = 0 where code_h = p_code_h; return jsonb_build_object('r', 'non'); end if;
    return jsonb_build_object('r', 'mauvais');
  end if;
  return jsonb_build_object('r', 'choisir', 'a', r.act_blob);
end $$;
-- 2. Premier NIP : preuve = id de la carte (l'élève a la carte) OU empreinte du code d'activation encore valide.
--    Rend la clé du groupe chiffrée avec Kg (« g ») pour entrer tout de suite.
create or replace function public.carte_acces_activer(p_code_h text, p_preuve text, p_sel text, p_verif text, p_env text, p_app text default null) returns jsonb language plpgsql volatile security definer set search_path = public, extensions as $$
declare r public.carte_acces; g text; s int;
begin
  s := public.carte_pause(p_app); if s > 0 then return jsonb_build_object('r', 'pause', 's', s); end if;
  if coalesce(p_verif, '') !~ '^[0-9a-f]{64}$' or coalesce(p_preuve, '') !~ '^[0-9a-f]{64}$' or length(coalesce(p_sel, '')) not between 16 and 64 or length(coalesce(p_env, '')) not between 40 and 400 then return jsonb_build_object('r', 'non'); end if;
  select * into r from public.carte_acces where code_h = p_code_h for update;
  if not found or r.etat <> 'attente' then perform public.carte_inconnue(p_app); return jsonb_build_object('r', 'non'); end if;
  if not ((p_preuve = r.id and r.attente is not null and r.attente_exp >= now())
          or (r.act_h is not null and r.act_exp >= now() and extensions.crypt(p_preuve, r.act_h) = r.act_h)) then perform public.carte_echec(p_code_h, p_app); return jsonb_build_object('r', 'mauvais'); end if;
  update public.carte_acces set etat = 'active', attente = null, attente_exp = null, act_h = null, act_blob = null, act_exp = null, act_echecs = 0, sel = p_sel,
    nip_h = extensions.crypt(p_verif, extensions.gen_salt('bf', 8)),
    env = extensions.pgp_sym_encrypt(p_env, public.carte_cle_serveur()), echecs = 0, pause = null, derniere = now()
    where code_h = p_code_h;
  select c.g into g from public.carte_groupe c where c.compte = r.compte;
  perform public.audit_noter('carte_nip_choisi', null, left(r.id, 10));
  return jsonb_build_object('r', 'ok', 'env', p_env, 'g', g);
end $$;
-- 3. Connexion (carte ou code à 5 chiffres) : NIP vérifié (bcrypt) → Kg chiffrée (code + NIP) et clé du groupe chiffrée avec Kg.
create or replace function public.carte_acces_ouvrir(p_code_h text, p_verif text, p_app text default null) returns jsonb language plpgsql volatile security definer set search_path = public, extensions as $$
declare r public.carte_acces; g text; s int;
begin
  s := public.carte_pause(p_app); if s > 0 then return jsonb_build_object('r', 'pause', 's', s); end if;
  select * into r from public.carte_acces where code_h = p_code_h for update;
  if not found or r.etat <> 'active' or r.nip_h is null then perform public.carte_inconnue(p_app); return jsonb_build_object('r', 'non'); end if;
  if r.echecs >= 10 then return jsonb_build_object('r', 'bloquee'); end if;
  if coalesce(p_verif, '') !~ '^[0-9a-f]{64}$' or extensions.crypt(p_verif, r.nip_h) <> r.nip_h then return public.carte_apres_echec(p_code_h, p_app); end if;
  update public.carte_acces set echecs = 0, derniere = now() where code_h = p_code_h;
  select c.g into g from public.carte_groupe c where c.compte = r.compte;
  return jsonb_build_object('r', 'ok', 'env', extensions.pgp_sym_decrypt(r.env, public.carte_cle_serveur()), 'g', g, 'compte', r.compte);
end $$;
-- Transition : connexion par mot de passe de groupe (et ancienne entrée par la carte seule) encore permise ?
create or replace function public.carte_mdp_groupe() returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select val::text = 'true' from public.carte_option where cle = 'mdp_groupe'), true);
$$;

-- ---- administrateur (admin_ok : compte admin + sa clé d'approbation « magJeton » de cet appareil) ----
create or replace function public.carte_groupe_lire(p_ens text, p_jeton text) returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.admin_ok(p_ens, p_jeton) then return null; end if;
  return jsonb_build_object('mdp_groupe', public.carte_mdp_groupe(), 'groupes', coalesce((select jsonb_agg(jsonb_build_object('compte', c.compte, 'env', c.env_admin->p_ens, 'g', c.g, 'emp', c.emp, 'maj', c.maj,
    'cartes', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'etat', a.etat, 'cree', a.cree, 'derniere', a.derniere, 'desactivee', a.desactivee_t,
       'bloquee', a.etat = 'active' and a.echecs >= 10, 'echecs', a.echecs, 'expiree', a.etat = 'attente' and a.attente_exp < now() and (a.act_exp is null or a.act_exp < now()), 'act', a.act_exp > now()) order by a.cree), '[]') from public.carte_acces a where a.compte = c.compte)))
    from public.carte_groupe c), '[]'));
end $$;
-- enregistrer / mettre à jour la clé d'un groupe (activation, ou après un changement du mot de passe du groupe)
create or replace function public.carte_groupe_ecrire(p_ens text, p_jeton text, p_compte text, p_env text, p_g text, p_emp text) returns boolean language plpgsql volatile security definer set search_path = public as $$
begin
  if not public.admin_ok(p_ens, p_jeton) or coalesce(p_compte, '') !~ '^[a-z0-9._-]{2,60}$' or length(coalesce(p_g, '')) not between 40 and 2000 or length(coalesce(p_env, '')) not between 40 and 2000 then return false; end if;
  insert into public.carte_groupe as c (compte, env_admin, g, emp) values (p_compte, jsonb_build_object(p_ens, p_env), p_g, left(p_emp, 80))
    on conflict (compte) do update set env_admin = c.env_admin || jsonb_build_object(p_ens, p_env), g = excluded.g, emp = excluded.emp, maj = now();
  perform public.audit_noter('carte_groupe', p_ens, p_compte);
  return true;
end $$;
-- préparer des cartes (nouvelles seulement, sauf p_forcer : remise à zéro du NIP). p_cartes = [{ id, a }] (a = Kg chiffrée avec la clé de la carte)
create or replace function public.carte_acces_preparer(p_ens text, p_jeton text, p_compte text, p_cartes jsonb, p_forcer boolean default false) returns int language plpgsql volatile security definer set search_path = public as $$
declare x jsonb; n int := 0; k int;
begin
  if not public.admin_ok(p_ens, p_jeton) or not exists (select 1 from public.carte_groupe where compte = p_compte) or jsonb_typeof(p_cartes) <> 'array' or jsonb_array_length(p_cartes) > 200 then return -1; end if;
  for x in select * from jsonb_array_elements(p_cartes) loop
    if coalesce(x->>'id', '') !~ '^[0-9a-f]{64}$' or coalesce(x->>'code_h', '') !~ '^[0-9a-f]{64}$' or length(coalesce(x->>'a', '')) not between 40 and 400 then continue; end if;
    if p_forcer then
      delete from public.carte_acces where code_h = x->>'code_h' and id <> x->>'id';   -- nouvelle carte pour le même code : l'ancienne est retirée
      update public.carte_acces set compte = p_compte, etat = 'attente', attente = x->>'a', attente_exp = now() + interval '30 days', act_h = null, act_blob = null, act_exp = null, act_echecs = 0,
        sel = null, nip_h = null, env = null, echecs = 0, pause = null, desactivee_t = null where id = x->>'id';
      get diagnostics k = row_count;
      if k = 0 then insert into public.carte_acces (id, code_h, compte, attente, attente_exp) values (x->>'id', x->>'code_h', p_compte, x->>'a', now() + interval '30 days'); end if;
      n := n + 1;
    else
      insert into public.carte_acces (id, code_h, compte, attente, attente_exp) values (x->>'id', x->>'code_h', p_compte, x->>'a', now() + interval '30 days') on conflict do nothing;
      get diagnostics k = row_count; n := n + k;
    end if;
  end loop;
  delete from public.carte_echecs where qui = any (select 'c:' || (e->>'code_h') from jsonb_array_elements(p_cartes) e) and p_forcer;
  perform public.audit_noter(case when p_forcer then 'carte_nip_zero' else 'carte_preparee' end, p_ens, p_compte || ' ×' || n);
  return n;
end $$;
-- désactiver des cartes (p_ids) ou toutes les cartes d'un groupe (p_compte, p_ids null) : secrets effacés tout de suite
-- code d'activation à usage unique (15 min) pour un élève sans sa carte : le navigateur de l'enseignant l'a tiré au hasard;
-- le serveur garde seulement son empreinte (bcrypt) et Kg chiffrée avec une clé tirée du code
create or replace function public.carte_acces_activation(p_ens text, p_jeton text, p_id text, p_act text, p_blob text) returns boolean language plpgsql volatile security definer set search_path = public, extensions as $$
declare n int;
begin
  if not public.admin_ok(p_ens, p_jeton) or coalesce(p_act, '') !~ '^[0-9a-f]{64}$' or length(coalesce(p_blob, '')) not between 40 and 400 then return false; end if;
  update public.carte_acces set act_h = extensions.crypt(p_act, extensions.gen_salt('bf', 8)), act_blob = p_blob, act_exp = now() + interval '15 minutes', act_echecs = 0
    where id = p_id and etat = 'attente';
  get diagnostics n = row_count;
  if n > 0 then perform public.audit_noter('carte_code_activation', p_ens, left(p_id, 10)); end if;
  return n > 0;
end $$;
create or replace function public.carte_acces_desactiver(p_ens text, p_jeton text, p_ids text[], p_compte text default null) returns int language plpgsql volatile security definer set search_path = public as $$
declare n int;
begin
  if not public.admin_ok(p_ens, p_jeton) or (p_ids is null and p_compte is null) then return -1; end if;
  update public.carte_acces set etat = 'desactivee', attente = null, attente_exp = null, act_h = null, act_blob = null, act_exp = null, sel = null, nip_h = null, env = null, pause = null, desactivee_t = now()
    where etat <> 'desactivee' and (id = any (coalesce(p_ids, '{}')) or (p_ids is null and compte = p_compte));
  get diagnostics n = row_count;
  perform public.audit_noter('carte_desactivee', p_ens, coalesce(p_compte, '') || ' ×' || n);
  return n;
end $$;
-- effacement réel (Loi 25) : cartes désactivées depuis plus de p_jours (30 par défaut, minimum 0) et copies en attente expirées
create or replace function public.carte_acces_purger(p_ens text, p_jeton text, p_jours int default 30) returns int language plpgsql volatile security definer set search_path = public as $$
declare n int; m int;
begin
  if not public.admin_ok(p_ens, p_jeton) then return -1; end if;
  delete from public.carte_acces where etat = 'desactivee' and desactivee_t < now() - make_interval(days => greatest(coalesce(p_jours, 30), 0));
  get diagnostics n = row_count;
  delete from public.carte_acces where etat = 'attente' and attente_exp < now() - interval '30 days';
  get diagnostics m = row_count;
  delete from public.carte_groupe g where not exists (select 1 from public.carte_acces a where a.compte = g.compte) and g.maj < now() - interval '30 days';
  delete from public.carte_echecs where t < now() - interval '1 day';
  perform public.audit_noter('carte_purge', p_ens, (n + m)::text);
  return n + m;
end $$;
create or replace function public.carte_mdp_groupe_regler(p_ens text, p_jeton text, p_on boolean) returns boolean language plpgsql volatile security definer set search_path = public as $$
begin
  if not public.admin_ok(p_ens, p_jeton) or p_on is null then return false; end if;
  insert into public.carte_option (cle, val) values ('mdp_groupe', to_jsonb(p_on)) on conflict (cle) do update set val = excluded.val, maj = now();
  perform public.audit_noter('carte_mdp_groupe', p_ens, p_on::text);
  return true;
end $$;

-- journal d'une action faite dans le navigateur (ex. mot de passe de groupe retiré / remis avant « Publier »)
create or replace function public.carte_noter(p_ens text, p_jeton text, p_action text, p_cible text) returns boolean language plpgsql volatile security definer set search_path = public as $$
begin
  if not public.admin_ok(p_ens, p_jeton) or coalesce(p_action, '') !~ '^[a-z_]{3,40}$' then return false; end if;
  perform public.audit_noter('carte_' || p_action, p_ens, left(p_cible, 60));
  return true;
end $$;

-- « Débloquer » (administrateur ou enseignant inscrit) : compteur d'erreurs remis à 0, le NIP reste le même
create or replace function public.carte_acces_debloquer(p_ens text, p_jeton text, p_id text) returns boolean language plpgsql volatile security definer set search_path = public as $$
declare n int;
begin
  if not (public.admin_ok(p_ens, p_jeton) or public.panier_prof_ok(p_ens, p_jeton)) then return false; end if;
  update public.carte_acces set echecs = 0, pause = null where id = p_id and etat = 'active';
  get diagnostics n = row_count;
  if n > 0 then perform public.audit_noter('carte_debloquee', p_ens, left(p_id, 10)); end if;
  return n > 0;
end $$;

-- ---- droits : seules les fonctions publiques ci-dessous sont appelables ----
revoke all on function public.carte_cle_serveur(), public.carte_adresse(), public.carte_pause(text), public.carte_echec(text, text), public.carte_inconnue(text), public.carte_apres_echec(text, text) from public, anon, authenticated;
revoke all on function public.carte_acces_debut(text, text, text), public.carte_acces_code_activation(text, text, text), public.carte_acces_activer(text, text, text, text, text, text), public.carte_acces_ouvrir(text, text, text), public.carte_mdp_groupe(),
  public.carte_groupe_lire(text, text), public.carte_groupe_ecrire(text, text, text, text, text, text), public.carte_acces_preparer(text, text, text, jsonb, boolean), public.carte_acces_activation(text, text, text, text, text),
  public.carte_acces_desactiver(text, text, text[], text), public.carte_acces_purger(text, text, int), public.carte_mdp_groupe_regler(text, text, boolean), public.carte_noter(text, text, text, text), public.carte_acces_debloquer(text, text, text) from public;
grant execute on function public.carte_acces_debut(text, text, text), public.carte_acces_code_activation(text, text, text), public.carte_acces_activer(text, text, text, text, text, text), public.carte_acces_ouvrir(text, text, text), public.carte_mdp_groupe(),
  public.carte_groupe_lire(text, text), public.carte_groupe_ecrire(text, text, text, text, text, text), public.carte_acces_preparer(text, text, text, jsonb, boolean), public.carte_acces_activation(text, text, text, text, text),
  public.carte_acces_desactiver(text, text, text[], text), public.carte_acces_purger(text, text, int), public.carte_mdp_groupe_regler(text, text, boolean), public.carte_noter(text, text, text, text), public.carte_acces_debloquer(text, text, text) to anon, authenticated;
