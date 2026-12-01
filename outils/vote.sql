-- Élève du mois (1er déc. 2026, Jeremy : « un lien pour voter pour l'élève du mois, les élèves votent en confidentiel et je reçois les résultats »)
-- Un vote par groupe et par mois. L'enseignant ouvre le vote (Administration → Gestion de classe → groupe → Élève du mois) :
--   data = { l: liste chiffrée (codes + prénoms, clé K), c: { code élève: K chiffrée avec la clé de sa carte } }  (aucun prénom en clair)
-- L'élève vote avec sa carte (code + clé vérifiés), une seule fois, pour un autre élève du groupe.
-- Bulletin : votant = empreinte (groupe, mois, code) ; personne ne lit les bulletins un par un : l'enseignant ne reçoit que le total par élève.
-- À exécuter une fois (SQL Editor). Ne touche à aucune autre table.

create table if not exists public.vote_scrutin (
  groupe text not null, mois text not null, ouvert boolean not null default true, data jsonb not null,
  ens text not null, cree timestamptz not null default now(), ferme timestamptz,
  primary key (groupe, mois));
create table if not exists public.vote_bulletin (
  groupe text not null, mois text not null, votant text not null, choix text not null, t timestamptz not null default now(),
  primary key (groupe, mois, votant));
alter table public.vote_scrutin enable row level security;
alter table public.vote_bulletin enable row level security;
revoke all on public.vote_scrutin, public.vote_bulletin from anon, authenticated;

-- ouvrir (ou rouvrir) le vote du mois d'un groupe : enseignant seulement
create or replace function public.vote_ouvrir(p_ens text, p_jeton text, p_groupe text, p_mois text, p_data jsonb)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
begin
  if not public.panier_prof_ok(p_ens, p_jeton) then return jsonb_build_object('ok', false, 'err', 'cle'); end if;
  if p_groupe !~ '^[A-Z0-9]{3,20}$' or p_mois !~ '^20[0-9]{2}-[01][0-9]$' or jsonb_typeof(p_data) <> 'object'
     or jsonb_typeof(p_data->'c') <> 'object' or jsonb_typeof(p_data->'l') <> 'string' or length(p_data::text) > 120000 then
    return jsonb_build_object('ok', false, 'err', 'donnees'); end if;
  insert into public.vote_scrutin (groupe, mois, ouvert, data, ens) values (p_groupe, p_mois, true, p_data, p_ens)
    on conflict (groupe, mois) do update set ouvert = true, data = excluded.data, ferme = null;
  return jsonb_build_object('ok', true);
end $$;

-- fermer
create or replace function public.vote_fermer(p_ens text, p_jeton text, p_groupe text, p_mois text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
begin
  if not public.panier_prof_ok(p_ens, p_jeton) then return jsonb_build_object('ok', false, 'err', 'cle'); end if;
  update public.vote_scrutin set ouvert = false, ferme = now() where groupe = p_groupe and mois = p_mois;
  return jsonb_build_object('ok', found);
end $$;

-- vote ouvert d'un groupe (public : la liste est chiffrée, seuls les élèves du groupe l'ouvrent avec leur carte)
create or replace function public.vote_lire(p_groupe text)
returns jsonb language sql stable security definer set search_path = public, extensions as $$
  select coalesce((select jsonb_build_object('mois', mois, 'data', data) from public.vote_scrutin
    where groupe = p_groupe and ouvert order by cree desc limit 1), 'null'::jsonb);
$$;

-- voter : carte valide, élève du groupe, pas pour soi-même, une seule fois
create or replace function public.vote_envoyer(p_code text, p_cle text, p_groupe text, p_mois text, p_choix text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare s public.vote_scrutin; v text;
begin
  if not public.absence_carte_ok(p_code, p_cle) then return jsonb_build_object('ok', false, 'err', 'carte'); end if;
  select * into s from public.vote_scrutin where groupe = p_groupe and mois = p_mois;
  if not found or not s.ouvert then return jsonb_build_object('ok', false, 'err', 'ferme'); end if;
  if not (s.data->'c') ? p_code then return jsonb_build_object('ok', false, 'err', 'groupe'); end if;
  if p_choix = p_code or not (s.data->'c') ? p_choix then return jsonb_build_object('ok', false, 'err', 'choix'); end if;
  v := encode(extensions.digest('metier+|vote|' || p_groupe || '|' || p_mois || '|' || p_code, 'sha256'), 'hex');
  insert into public.vote_bulletin (groupe, mois, votant, choix) values (p_groupe, p_mois, v, p_choix) on conflict do nothing;
  if not found then return jsonb_build_object('ok', false, 'err', 'deja'); end if;
  return jsonb_build_object('ok', true);
end $$;

-- l'élève a-t-il déjà voté ? (pour afficher « Merci, ton vote est compté »)
create or replace function public.vote_deja(p_code text, p_cle text, p_groupe text, p_mois text)
returns boolean language plpgsql stable security definer set search_path = public, extensions as $$
begin
  if not public.absence_carte_ok(p_code, p_cle) then return false; end if;
  return exists (select 1 from public.vote_bulletin where groupe = p_groupe and mois = p_mois
    and votant = encode(extensions.digest('metier+|vote|' || p_groupe || '|' || p_mois || '|' || p_code, 'sha256'), 'hex'));
end $$;

-- résultats (enseignant) : total par élève, jamais qui a voté pour qui
create or replace function public.vote_resultats(p_ens text, p_jeton text, p_groupe text, p_mois text)
returns jsonb language plpgsql stable security definer set search_path = public, extensions as $$
declare s public.vote_scrutin;
begin
  if not public.panier_prof_ok(p_ens, p_jeton) then return jsonb_build_object('ok', false, 'err', 'cle'); end if;
  select * into s from public.vote_scrutin where groupe = p_groupe and mois = p_mois;
  if not found then return jsonb_build_object('ok', true, 'existe', false); end if;
  return jsonb_build_object('ok', true, 'existe', true, 'ouvert', s.ouvert, 'cree', s.cree, 'ferme', s.ferme,
    'inscrits', (select count(*) from jsonb_object_keys(s.data->'c')),
    'votes', (select coalesce(jsonb_object_agg(choix, n), '{}'::jsonb) from (select choix, count(*) n from public.vote_bulletin where groupe = p_groupe and mois = p_mois group by choix) q),
    'total', (select count(*) from public.vote_bulletin where groupe = p_groupe and mois = p_mois));
end $$;

revoke execute on function public.vote_ouvrir(text, text, text, text, jsonb), public.vote_fermer(text, text, text, text), public.vote_lire(text),
  public.vote_envoyer(text, text, text, text, text), public.vote_deja(text, text, text, text), public.vote_resultats(text, text, text, text) from public;
grant execute on function public.vote_ouvrir(text, text, text, text, jsonb), public.vote_fermer(text, text, text, text), public.vote_lire(text),
  public.vote_envoyer(text, text, text, text, text), public.vote_deja(text, text, text, text), public.vote_resultats(text, text, text, text) to anon, authenticated;
