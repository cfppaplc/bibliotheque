-- Message à UN élève (2 déc. 2026; Jeremy : « envoyer une modif ou une récup à un seul élève »).
-- À exécuter UNE fois dans Supabase (SQL Editor), APRÈS outils/messages.sql. Puis redéployer panier-avis.
--   eleve_abo.code_h : empreinte du numéro de l'élève (jamais le numéro en clair), pour viser ses appareils.
--   groupe_message.code_h : null = tout le groupe; sinon le message est seulement pour cet élève (Mon accès et avis).
--   message_lire (public, par groupe) ne montre plus que les messages du groupe; message_lire_eleve (carte vérifiée) ajoute les siens.

alter table public.eleve_abo add column if not exists code_h text;
create index if not exists eleve_abo_code on public.eleve_abo (code_h);
alter table public.groupe_message add column if not exists code_h text;

create or replace function public.eleve_code_h(p_code text) returns text language sql immutable set search_path = public, extensions as $$
  select encode(extensions.digest('metier+|eleve|' || p_code, 'sha256'), 'hex');
$$;

create or replace function public.eleve_abonner(p_code text, p_cle text, p_groupe text, p_abonnement jsonb, p_oui boolean)
returns boolean language plpgsql security definer set search_path = public, extensions as $$
declare e text := p_abonnement->>'endpoint';
begin
  if not public.absence_carte_ok(p_code, p_cle) then return false; end if;
  if e is null or e !~ '^https://' or length(e) > 800 or length(p_abonnement::text) > 4000 or p_groupe !~ '^[A-Za-z0-9 ]{3,24}$' then return false; end if;
  insert into public.eleve_abo (endpoint, groupe, abo, actif, maj, code_h) values (e, upper(replace(p_groupe, ' ', '')), case when p_oui then p_abonnement end, p_oui, now(), public.eleve_code_h(p_code))
    on conflict (endpoint) do update set groupe = excluded.groupe, abo = excluded.abo, actif = excluded.actif, maj = now(), code_h = excluded.code_h;
  return true;
end $$;

create or replace function public.message_envoyer_eleve(p_ens text, p_jeton text, p_groupe text, p_code text, p_texte text, p_jours int)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare g text := upper(replace(coalesce(p_groupe, ''), ' ', '')); i bigint;
begin
  if not public.panier_prof_ok(p_ens, p_jeton) then return jsonb_build_object('ok', false, 'err', 'cle'); end if;
  if g !~ '^[A-Z0-9]{3,20}$' or coalesce(p_code, '') !~ '^[0-9]{4,8}$' or length(trim(coalesce(p_texte, ''))) not between 3 and 240 or coalesce(p_jours, 0) not between 1 and 14 then
    return jsonb_build_object('ok', false, 'err', 'donnees'); end if;
  if (select count(*) from public.groupe_message where ens = p_ens and t > now() - interval '1 day') >= 30 then return jsonb_build_object('ok', false, 'err', 'trop'); end if;
  insert into public.groupe_message (ens, groupe, texte, jusqu, code_h) values (p_ens, g, trim(p_texte), current_date + (p_jours - 1), public.eleve_code_h(p_code)) returning id into i;
  perform public.mp_avis(jsonb_build_object('message', i));
  return jsonb_build_object('ok', true, 'id', i,
    'appareils', (select count(*) from public.eleve_abo where code_h = public.eleve_code_h(p_code) and actif));
end $$;

create or replace function public.message_lire(p_groupe text)
returns jsonb language sql stable security definer set search_path = public, extensions as $$
  select coalesce((select jsonb_agg(jsonb_build_object('id', id, 't', t, 'texte', texte, 'jusqu', jusqu) order by t desc)
    from (select * from public.groupe_message where groupe = upper(replace(coalesce(p_groupe, ''), ' ', '')) and code_h is null and not retire and jusqu >= current_date order by t desc limit 5) m), '[]'::jsonb);
$$;

create or replace function public.message_lire_eleve(p_code text, p_cle text, p_groupe text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
begin
  if not public.absence_carte_ok(p_code, p_cle) then return public.message_lire(p_groupe); end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', id, 't', t, 'texte', texte, 'jusqu', jusqu, 'perso', code_h is not null) order by t desc)
    from (select * from public.groupe_message where groupe = upper(replace(coalesce(p_groupe, ''), ' ', '')) and (code_h is null or code_h = public.eleve_code_h(p_code))
      and not retire and jusqu >= current_date order by t desc limit 6) m), '[]'::jsonb);
end $$;

grant execute on function public.eleve_abonner(text, text, text, jsonb, boolean), public.message_envoyer_eleve(text, text, text, text, text, int),
  public.message_lire(text), public.message_lire_eleve(text, text, text) to anon, authenticated;
