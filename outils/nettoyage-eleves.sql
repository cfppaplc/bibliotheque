-- © 2026 Jérémy Raymond. Métier+ — nettoyage de l'ancien système de connexion des élèves + carte obligatoire sur un nouvel appareil (29 nov. 2026)
-- EXÉCUTÉ le 22 déc. 2026. Se lance dans Supabase (SQL Editor) APRÈS outils/carte-connexion.sql. Idempotent (on peut le relancer).
-- Jeremy : « je veux ça simple » (un seul chemin : carte + NIP) et « le code d'élève n'est pas secret » (carte obligatoire sur un nouvel appareil).
-- AUCUNE donnée d'élève n'est effacée : ni listes, ni codes, ni dossiers, absences, commandes, registres, ni la table carte_code
-- (Mon accès s'en sert encore). On coupe seulement les anciennes façons d'entrer.

-- 1. Mot de passe de groupe : la transition est terminée (carte_mdp_groupe rend toujours false; le site ne le lit plus depuis le 29 nov.)
insert into public.carte_option(cle, val) values ('mdp_groupe', 'false'::jsonb)
  on conflict (cle) do update set val = 'false'::jsonb, maj = now();
create or replace function public.carte_mdp_groupe() returns boolean language sql stable security definer set search_path = public as $$ select false $$;
-- l'interrupteur de transition n'existe plus (le bouton est retiré du site)
drop function if exists public.carte_mdp_groupe_regler(text, text, boolean);

-- 2. Carte obligatoire sur un nouvel appareil.
--    Un appareil devient « connu » pour un élève quand la carte (son secret, p_id) y a été présentée.
--    Ensuite seulement, le numéro d'élève seul (p_id vide) + NIP suffit sur CET appareil (numéro d'appareil tiré au hasard, gardé en empreinte).
--    Le code d'activation (élève sans sa carte, donné par l'enseignant) reste permis : carte en attente → « activation ».
create table if not exists public.carte_appareil (
  code_h text not null, app_h text not null, t timestamptz not null default now(),
  primary key (code_h, app_h));
alter table public.carte_appareil enable row level security;   -- aucune lecture publique : seulement par les fonctions ci-dessous
revoke all on public.carte_appareil from anon, authenticated;

create or replace function public.carte_acces_debut(p_code_h text, p_id text default null, p_app text default null) returns jsonb language plpgsql volatile security definer set search_path = public, extensions as $$
declare r public.carte_acces; s int; a text := encode(extensions.digest(coalesce(p_app, ''), 'sha256'), 'hex');
begin
  s := public.carte_pause(p_app); if s > 0 then return jsonb_build_object('r', 'pause', 's', s); end if;
  select * into r from public.carte_acces where code_h = p_code_h;
  if found and r.etat = 'active' and r.echecs >= 10 then return jsonb_build_object('r', 'bloquee'); end if;
  if not found or r.etat = 'desactivee' or (r.etat = 'attente' and (r.attente is null or r.attente_exp < now()) and (r.act_exp is null or r.act_exp < now()))
     or (p_id is not null and p_id <> r.id) then
    perform public.carte_inconnue(p_app); return jsonb_build_object('r', 'non');
  end if;
  -- la carte est présentée : cet appareil devient connu pour cet élève
  if p_id is not null and p_id = r.id and coalesce(p_app, '') <> '' then
    insert into public.carte_appareil(code_h, app_h) values (p_code_h, a) on conflict (code_h, app_h) do update set t = now();
  end if;
  if r.etat = 'attente' then
    if p_id = r.id and r.attente is not null and r.attente_exp >= now() then return jsonb_build_object('r', 'choisir', 'a', r.attente); end if;
    return jsonb_build_object('r', 'activation', 'compte', r.compte);
  end if;
  -- numéro d'élève seul (sans la carte) sur un appareil inconnu : refusé, comme une carte inconnue
  if p_id is null and not exists (select 1 from public.carte_appareil where code_h = p_code_h and app_h = a) then
    perform public.carte_inconnue(p_app); return jsonb_build_object('r', 'non');
  end if;
  return jsonb_build_object('r', 'nip', 'sel', r.sel, 'compte', r.compte);
end $$;
grant execute on function public.carte_acces_debut(text, text, text) to anon, authenticated;

-- carte désactivée ou NIP remis à zéro : les appareils connus de l'élève sont oubliés (il rescanne sa carte)
create or replace function public.carte_appareil_oublier() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.etat <> 'active' and old.etat = 'active' then delete from public.carte_appareil where code_h = new.code_h; end if;
  return new;
end $$;
drop trigger if exists carte_appareil_oublier on public.carte_acces;
create trigger carte_appareil_oublier after update of etat on public.carte_acces for each row execute function public.carte_appareil_oublier();

-- appareils pas revus depuis 180 jours : oubliés (Loi 25), à chaque appel de carte_acces_purger par l'administrateur
create or replace function public.carte_appareil_purger() returns int language sql volatile security definer set search_path = public as $$
  with d as (delete from public.carte_appareil where t < now() - interval '180 days' returning 1) select count(*)::int from d $$;
revoke all on function public.carte_appareil_purger() from anon, authenticated;

-- 3. Ancienne entrée « carte seule » (copie de la clé du groupe au coffre, rangée metier+|carte-livres|code|clé) :
--    le site ne la lit plus depuis le 29 nov. Les rangées sont chiffrées et leurs identifiants sont des empreintes : on ne peut pas les
--    reconnaître ici sans la carte. Elles ne donnent plus rien (le compte de groupe est remplacé et son mot de passe retiré à l'activation
--    automatique des cartes). Rien à effacer de force; elles disparaissent quand l'élève change de carte (eleve-cartes.js) ou à la purge du coffre.
