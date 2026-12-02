-- Messages de l'enseignant au groupe (2 déc. 2026; Jeremy : « envoyer une remarque à mes élèves, genre apportez votre calculatrice »).
-- À exécuter UNE fois dans Supabase (SQL Editor), APRÈS outils/tempete-avis.sql (table eleve_abo). Puis redéployer panier-avis.
--   groupe_message : texte court écrit par l'enseignant (240 caractères), visible dans Mon accès du groupe jusqu'à « jusqu »; aucun nom d'élève.
--   À l'envoi : avis sur les cellulaires du groupe (eleve_abo actifs + paniers des 60 derniers jours du groupe, sauf désactivés).

create table if not exists public.groupe_message (
  id bigserial primary key, t timestamptz not null default now(), ens text not null, groupe text not null, texte text not null,
  jusqu date not null, avise boolean not null default false, retire boolean not null default false);
create index if not exists groupe_message_g on public.groupe_message (groupe, jusqu);
alter table public.groupe_message enable row level security;
revoke all on public.groupe_message from anon, authenticated;

create or replace function public.message_envoyer(p_ens text, p_jeton text, p_groupe text, p_texte text, p_jours int)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare g text := upper(replace(coalesce(p_groupe, ''), ' ', '')); i bigint;
begin
  if not public.panier_prof_ok(p_ens, p_jeton) then return jsonb_build_object('ok', false, 'err', 'cle'); end if;
  if g !~ '^[A-Z0-9]{3,20}$' or length(trim(coalesce(p_texte, ''))) not between 3 and 240 or coalesce(p_jours, 0) not between 1 and 14 then
    return jsonb_build_object('ok', false, 'err', 'donnees'); end if;
  if (select count(*) from public.groupe_message where ens = p_ens and t > now() - interval '1 day') >= 15 then return jsonb_build_object('ok', false, 'err', 'trop'); end if;
  insert into public.groupe_message (ens, groupe, texte, jusqu) values (p_ens, g, trim(p_texte), current_date + (p_jours - 1)) returning id into i;
  perform public.mp_avis(jsonb_build_object('message', i));
  return jsonb_build_object('ok', true, 'id', i);
end $$;

-- élève (Mon accès) : messages en cours de son groupe
create or replace function public.message_lire(p_groupe text)
returns jsonb language sql stable security definer set search_path = public, extensions as $$
  select coalesce((select jsonb_agg(jsonb_build_object('id', id, 't', t, 'texte', texte, 'jusqu', jusqu) order by t desc)
    from (select * from public.groupe_message where groupe = upper(replace(coalesce(p_groupe, ''), ' ', '')) and not retire and jusqu >= current_date order by t desc limit 5) m), '[]'::jsonb);
$$;

-- enseignant (Administration) : derniers messages du groupe, et retrait
create or replace function public.message_liste(p_ens text, p_jeton text, p_groupe text)
returns jsonb language plpgsql stable security definer set search_path = public, extensions as $$
begin
  if not public.panier_prof_ok(p_ens, p_jeton) then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', id, 't', t, 'ens', ens, 'texte', texte, 'jusqu', jusqu, 'retire', retire) order by t desc)
    from (select * from public.groupe_message where groupe = upper(replace(coalesce(p_groupe, ''), ' ', '')) order by t desc limit 10) m), '[]'::jsonb);
end $$;

create or replace function public.message_retirer(p_ens text, p_jeton text, p_id bigint)
returns boolean language plpgsql security definer set search_path = public, extensions as $$
begin
  if not public.panier_prof_ok(p_ens, p_jeton) then return false; end if;
  update public.groupe_message set retire = true where id = p_id; return found;
end $$;

grant execute on function public.message_envoyer(text, text, text, text, int), public.message_lire(text), public.message_liste(text, text, text), public.message_retirer(text, text, bigint) to anon, authenticated;
