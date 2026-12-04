-- Messages et rendez-vous, suite (3 déc. 2026; Jeremy : « l'élève ne sait pas de qui vient le message »; « dans l'horaire, le prof pourrait
--   déplacer ou annuler le rendez-vous; l'élève, à la réception, accepte ou refuse »).
-- À exécuter UNE fois dans Supabase (SQL Editor), APRÈS outils/rdv-eleve.sql. Remplace aussi outils/rdv-prof.sql (pas besoin de l'exécuter avant).
--   groupe_message.reponse : 'oui' / 'non' (réponse de l'élève à un rendez-vous; remise à vide quand le prof le déplace).
--   « de » = prénom de l'enseignant tiré de son identifiant prenom.nom. Aucun nom d'élève.

alter table public.groupe_message add column if not exists reponse text;

create or replace function public.message_lire(p_groupe text)
returns jsonb language sql stable security definer set search_path = public, extensions as $$
  select coalesce((select jsonb_agg(jsonb_build_object('id', id, 't', t, 'texte', texte, 'jusqu', jusqu, 'de', initcap(split_part(ens, '.', 1))) order by t desc)
    from (select * from public.groupe_message where groupe = upper(replace(coalesce(p_groupe, ''), ' ', '')) and code_h is null and not retire and jusqu >= current_date order by t desc limit 5) m), '[]'::jsonb);
$$;

create or replace function public.message_lire_eleve(p_code text, p_cle text, p_groupe text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
begin
  if not public.absence_carte_ok(p_code, p_cle) then return public.message_lire(p_groupe); end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', id, 't', t, 'texte', texte, 'jusqu', jusqu, 'perso', code_h is not null, 'rdv', rdv, 'rep', reponse, 'de', initcap(split_part(ens, '.', 1))) order by t desc)
    from (select * from public.groupe_message where groupe = upper(replace(coalesce(p_groupe, ''), ' ', '')) and (code_h is null or code_h = public.eleve_code_h(p_code))
      and not retire and jusqu >= current_date order by t desc limit 20) m), '[]'::jsonb);
end $$;

create or replace function public.message_liste_eleve(p_ens text, p_jeton text, p_groupe text, p_code text)
returns jsonb language plpgsql stable security definer set search_path = public, extensions as $$
begin
  if not public.panier_prof_ok(p_ens, p_jeton) then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', id, 't', t, 'ens', ens, 'texte', texte, 'jusqu', jusqu, 'rdv', rdv, 'rep', reponse) order by t desc)
    from (select * from public.groupe_message where groupe = upper(replace(coalesce(p_groupe, ''), ' ', '')) and code_h = public.eleve_code_h(p_code)
      and not retire and jusqu >= current_date order by t desc limit 20) m), '[]'::jsonb);
end $$;

-- horaire du prof : ses rendez-vous (14 derniers jours et à venir), avec la réponse de l'élève
create or replace function public.rdv_liste_prof(p_ens text, p_jeton text)
returns jsonb language plpgsql stable security definer set search_path = public, extensions as $$
begin
  if not public.panier_prof_ok(p_ens, p_jeton) then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', id, 'groupe', groupe, 'rdv', rdv, 'rep', reponse) order by (rdv->>'d'))
    from public.groupe_message where ens = p_ens and rdv is not null and not retire and (rdv->>'d')::date >= current_date - 14), '[]'::jsonb);
end $$;

-- prof : déplacer son rendez-vous (nouvelle date/heure); la réponse de l'élève est remise à vide et il est avisé
create or replace function public.rdv_modifier(p_ens text, p_jeton text, p_id bigint, p_rdv jsonb, p_texte text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare d date;
begin
  if not public.panier_prof_ok(p_ens, p_jeton) then return jsonb_build_object('ok', false, 'err', 'cle'); end if;
  if jsonb_typeof(p_rdv) <> 'object' or coalesce(p_rdv->>'d', '') !~ '^\d{4}-\d\d-\d\d$' or coalesce(p_rdv->>'de', '') !~ '^\d\d:\d\d$' or coalesce(p_rdv->>'a', '') !~ '^\d\d:\d\d$'
     or p_rdv->>'a' <= p_rdv->>'de' or length(p_rdv::text) > 400 or length(trim(coalesce(p_texte, ''))) not between 3 and 240 then return jsonb_build_object('ok', false, 'err', 'donnees'); end if;
  d := (p_rdv->>'d')::date;
  if d < current_date or d > current_date + 120 then return jsonb_build_object('ok', false, 'err', 'date'); end if;
  update public.groupe_message set rdv = p_rdv, texte = trim(p_texte), jusqu = d, reponse = null, avise = false where id = p_id and ens = p_ens and rdv is not null and not retire;
  if not found then return jsonb_build_object('ok', false, 'err', 'introuvable'); end if;
  perform public.mp_avis(jsonb_build_object('message', p_id));
  return jsonb_build_object('ok', true);
end $$;

-- élève (carte vérifiée) : accepte ou refuse un rendez-vous qui lui est adressé
create or replace function public.rdv_repondre(p_code text, p_cle text, p_id bigint, p_rep text)
returns boolean language plpgsql security definer set search_path = public, extensions as $$
begin
  if not public.absence_carte_ok(p_code, p_cle) or p_rep not in ('oui', 'non') then return false; end if;
  update public.groupe_message set reponse = p_rep where id = p_id and code_h = public.eleve_code_h(p_code) and rdv is not null and not retire;
  return found;
end $$;

grant execute on function public.rdv_liste_prof(text, text), public.rdv_modifier(text, text, bigint, jsonb, text), public.rdv_repondre(text, text, bigint, text) to anon, authenticated;
