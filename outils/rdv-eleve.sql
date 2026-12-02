-- Rendez-vous personnel d'un élève dans son horaire (2 déc. 2026; Jeremy : « récup avec Jeremy dans l'horaire d'un élève »).
-- À exécuter UNE fois dans Supabase (SQL Editor), APRÈS outils/messages-eleve.sql. Puis redéployer panier-avis (rien de neuf : il réutilise {message}).
--   groupe_message.rdv = { d, de, a, type, avec } : le message devient aussi un bloc dans l'horaire de CET élève (code_h), jusqu'au jour du rendez-vous.

alter table public.groupe_message add column if not exists rdv jsonb;

create or replace function public.rdv_envoyer_eleve(p_ens text, p_jeton text, p_groupe text, p_code text, p_rdv jsonb, p_texte text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare g text := upper(replace(coalesce(p_groupe, ''), ' ', '')); i bigint; d date;
begin
  if not public.panier_prof_ok(p_ens, p_jeton) then return jsonb_build_object('ok', false, 'err', 'cle'); end if;
  if g !~ '^[A-Z0-9]{3,20}$' or coalesce(p_code, '') !~ '^[0-9]{4,8}$' or jsonb_typeof(p_rdv) <> 'object'
     or coalesce(p_rdv->>'d', '') !~ '^\d{4}-\d\d-\d\d$' or coalesce(p_rdv->>'de', '') !~ '^\d\d:\d\d$' or coalesce(p_rdv->>'a', '') !~ '^\d\d:\d\d$'
     or p_rdv->>'a' <= p_rdv->>'de' or length(coalesce(p_rdv->>'type', '')) not between 3 and 40 or length(coalesce(p_rdv->>'avec', '')) > 40
     or length(coalesce(p_rdv->>'etx', '')) > 60 or length(p_rdv::text) > 400 or length(trim(coalesce(p_texte, ''))) not between 3 and 240 then
    return jsonb_build_object('ok', false, 'err', 'donnees'); end if;
  d := (p_rdv->>'d')::date;
  if d < current_date or d > current_date + 120 then return jsonb_build_object('ok', false, 'err', 'date'); end if;
  if (select count(*) from public.groupe_message where ens = p_ens and t > now() - interval '1 day') >= 30 then return jsonb_build_object('ok', false, 'err', 'trop'); end if;
  insert into public.groupe_message (ens, groupe, texte, jusqu, code_h, rdv) values (p_ens, g, trim(p_texte), d, public.eleve_code_h(p_code), p_rdv) returning id into i;
  perform public.mp_avis(jsonb_build_object('message', i));
  return jsonb_build_object('ok', true, 'id', i, 'appareils', (select count(*) from public.eleve_abo where code_h = public.eleve_code_h(p_code) and actif));
end $$;

-- élève : messages du groupe + les siens (avec les rendez-vous)
create or replace function public.message_lire_eleve(p_code text, p_cle text, p_groupe text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
begin
  if not public.absence_carte_ok(p_code, p_cle) then return public.message_lire(p_groupe); end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', id, 't', t, 'texte', texte, 'jusqu', jusqu, 'perso', code_h is not null, 'rdv', rdv) order by t desc)
    from (select * from public.groupe_message where groupe = upper(replace(coalesce(p_groupe, ''), ' ', '')) and (code_h is null or code_h = public.eleve_code_h(p_code))
      and not retire and jusqu >= current_date order by t desc limit 20) m), '[]'::jsonb);
end $$;

-- enseignant : messages et rendez-vous en cours d'un élève (pour les retirer avec message_retirer)
create or replace function public.message_liste_eleve(p_ens text, p_jeton text, p_groupe text, p_code text)
returns jsonb language plpgsql stable security definer set search_path = public, extensions as $$
begin
  if not public.panier_prof_ok(p_ens, p_jeton) then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', id, 't', t, 'ens', ens, 'texte', texte, 'jusqu', jusqu, 'rdv', rdv) order by t desc)
    from (select * from public.groupe_message where groupe = upper(replace(coalesce(p_groupe, ''), ' ', '')) and code_h = public.eleve_code_h(p_code)
      and not retire and jusqu >= current_date order by t desc limit 20) m), '[]'::jsonb);
end $$;

grant execute on function public.rdv_envoyer_eleve(text, text, text, text, jsonb, text), public.message_lire_eleve(text, text, text),
  public.message_liste_eleve(text, text, text, text) to anon, authenticated;
