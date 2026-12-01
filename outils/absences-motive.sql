-- 30 nov. (Jeremy : « je pourrais moi-même juger si c'est motivé ou non avant de cliquer, à la place de Vu » :
--   « motivée, non motivée ou en attente de billet »). Statut par enseignant : m = motivée, n = non motivée, b = en attente de billet.
-- Motivée / non motivée : l'absence est aussi marquée vue (classée au dossier). En attente de billet : elle reste à traiter.
-- Peut être relancé sans danger.
alter table public.absence add column if not exists motive jsonb not null default '{}'::jsonb;

create or replace function public.absence_juger(p_ens text, p_jeton text, p_id uuid, p_statut text) returns boolean language plpgsql security definer set search_path = public, extensions as $$
begin
  if not public.panier_prof_ok(p_ens, p_jeton) or p_statut not in ('m', 'n', 'b') then return false; end if;
  update public.absence set motive = motive || jsonb_build_object(p_ens, p_statut),
    vu = case when p_statut in ('m', 'n') and not (p_ens = any(vu)) then array_append(vu, p_ens) else vu end
  where id = p_id and p_ens = any(profs);
  return found;
end; $$;
revoke all on function public.absence_juger(text, text, uuid, text) from public;
grant execute on function public.absence_juger(text, text, uuid, text) to anon, authenticated;

create or replace function public.absence_prof_lire(p_ens text, p_jeton text) returns setof jsonb language sql stable security definer set search_path = public, extensions as $$
  select jsonb_build_object('id', id, 't', t, 'code', code, 'groupe', groupe, 'genre', genre, 'du', du, 'au', au, 'part', part, 'heure', heure, 'motif', motif, 'vu', p_ens = any(vu), 'data', data ->> p_ens, 'statut', motive ->> p_ens)
  from public.absence where public.panier_prof_ok(p_ens, p_jeton) and p_ens = any(profs) and au >= current_date - 60 order by du desc, t desc limit 200;
$$;
create or replace function public.absence_prof_eleve(p_ens text, p_jeton text, p_code text) returns setof jsonb language sql stable security definer set search_path = public, extensions as $$
  select jsonb_build_object('id', id, 't', t, 'du', du, 'au', au, 'genre', genre, 'part', part, 'heure', heure, 'motif', motif, 'vu', p_ens = any(vu), 'data', data ->> p_ens, 'statut', motive ->> p_ens)
  from public.absence where public.panier_prof_ok(p_ens, p_jeton) and p_ens = any(profs) and code = p_code order by du desc, t desc limit 100;
$$;

-- 30 nov. (Jeremy : « je voudrais avoir le droit d'annuler une absence ») : un enseignant destinataire peut retirer un signalement
-- (erreur de l'élève, signalement non sérieux). La ligne est effacée pour tous : rien n'en reste (Loi 25).
create or replace function public.absence_prof_annuler(p_ens text, p_jeton text, p_id uuid) returns boolean language plpgsql security definer set search_path = public, extensions as $$
begin
  if not public.panier_prof_ok(p_ens, p_jeton) then return false; end if;
  delete from public.absence where id = p_id and p_ens = any(profs);
  return found;
end; $$;
revoke all on function public.absence_prof_annuler(text, text, uuid) from public;
grant execute on function public.absence_prof_annuler(text, text, uuid) to anon, authenticated;

-- 30 nov. (Jeremy : « si l'élève se trompe, je clique dessus et je modifie son absence sur l'horaire; ex. c'était un départ hâtif,
-- il a manqué 30 min de la dernière heure ») : un enseignant destinataire corrige les dates et la partie chiffrée (genre, moment, heure),
-- rechiffrée sur son appareil pour chaque enseignant destinataire (et pour l'élève si la clé de sa carte est connue). Le serveur ne voit rien en clair.
create or replace function public.absence_modifier(p_ens text, p_jeton text, p_id uuid, p_du date, p_au date, p_data jsonb) returns boolean language plpgsql security definer set search_path = public, extensions as $$
begin
  if not public.panier_prof_ok(p_ens, p_jeton) or p_au < p_du or p_au - p_du > 30 or jsonb_typeof(p_data) <> 'object'
     or pg_column_size(p_data) > 20000 then return false; end if;
  -- seulement les enveloppes des enseignants destinataires (et « _e » pour l'élève), chacune une chaîne courte
  if exists (select 1 from jsonb_each(p_data) x, public.absence a where a.id = p_id
             and (not (x.key = '_e' or x.key = any(a.profs)) or jsonb_typeof(x.value) <> 'string' or length(x.value #>> '{}') > 4000)) then return false; end if;
  update public.absence set du = p_du, au = p_au, data = coalesce(data, '{}'::jsonb) || p_data, motive = motive || jsonb_build_object('mod', p_ens)
  where id = p_id and p_ens = any(profs);
  return found;
end; $$;
revoke all on function public.absence_modifier(text, text, uuid, date, date, jsonb) from public;
grant execute on function public.absence_modifier(text, text, uuid, date, date, jsonb) to anon, authenticated;

-- la liste de l'enseignant donne aussi les destinataires (pour rechiffrer une correction pour chacun)
create or replace function public.absence_prof_lire(p_ens text, p_jeton text) returns setof jsonb language sql stable security definer set search_path = public, extensions as $$
  select jsonb_build_object('id', id, 't', t, 'code', code, 'groupe', groupe, 'genre', genre, 'du', du, 'au', au, 'part', part, 'heure', heure, 'motif', motif, 'vu', p_ens = any(vu), 'data', data ->> p_ens, 'statut', motive ->> p_ens, 'profs', profs, 'modifie', motive ? 'mod')
  from public.absence where public.panier_prof_ok(p_ens, p_jeton) and p_ens = any(profs) and au >= current_date - 60 order by du desc, t desc limit 200;
$$;
