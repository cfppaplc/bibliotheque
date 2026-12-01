-- Sondages (1er déc. 2026, Jeremy : « l'élève du mois a tellement bien marché : on pourrait s'en servir pour autre chose ; laisse l'option
-- à la même place et donne des options pour personnaliser le sondage »). Complète outils/vote.sql (à exécuter après lui, une fois).
--   data.t = 'el' (choisir un élève du groupe, comme l'élève du mois) ou 'op' (question avec 2 à 8 choix écrits par l'enseignant)
--   data.q = la question (texte de l'enseignant), data.o = les choix ('op' seulement), data.s = true : on peut voter pour soi ('el')
--   Un seul sondage ouvert à la fois par groupe : en ouvrir un ferme les autres. Toujours confidentiel : total par choix seulement.

create or replace function public.vote_ouvrir(p_ens text, p_jeton text, p_groupe text, p_mois text, p_data jsonb)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare t text := coalesce(p_data->>'t', 'el');
begin
  if not public.panier_prof_ok(p_ens, p_jeton) then return jsonb_build_object('ok', false, 'err', 'cle'); end if;
  if p_groupe !~ '^[A-Z0-9]{3,20}$' or p_mois !~ '^[A-Za-z0-9-]{4,40}$' or jsonb_typeof(p_data) <> 'object'
     or jsonb_typeof(p_data->'c') <> 'object' or length(p_data::text) > 120000 or length(coalesce(p_data->>'q', '')) > 160
     or t not in ('el', 'op')
     or (t = 'el' and jsonb_typeof(p_data->'l') <> 'string')
     or (t = 'op' and (jsonb_typeof(p_data->'o') <> 'array' or jsonb_array_length(p_data->'o') not between 2 and 8)) then
    return jsonb_build_object('ok', false, 'err', 'donnees'); end if;
  update public.vote_scrutin set ouvert = false, ferme = now() where groupe = p_groupe and mois <> p_mois and ouvert;
  insert into public.vote_scrutin (groupe, mois, ouvert, data, ens) values (p_groupe, p_mois, true, p_data, p_ens)
    on conflict (groupe, mois) do update set ouvert = true, data = excluded.data, ferme = null;
  return jsonb_build_object('ok', true);
end $$;

-- rouvrir un sondage fermé tel quel (sans changer la liste)
create or replace function public.vote_rouvrir(p_ens text, p_jeton text, p_groupe text, p_mois text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
begin
  if not public.panier_prof_ok(p_ens, p_jeton) then return jsonb_build_object('ok', false, 'err', 'cle'); end if;
  if not exists (select 1 from public.vote_scrutin where groupe = p_groupe and mois = p_mois) then return jsonb_build_object('ok', false); end if;
  update public.vote_scrutin set ouvert = false, ferme = now() where groupe = p_groupe and mois <> p_mois and ouvert;
  update public.vote_scrutin set ouvert = true, ferme = null where groupe = p_groupe and mois = p_mois;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.vote_envoyer(p_code text, p_cle text, p_groupe text, p_mois text, p_choix text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare s public.vote_scrutin; v text; t text;
begin
  if not public.absence_carte_ok(p_code, p_cle) then return jsonb_build_object('ok', false, 'err', 'carte'); end if;
  select * into s from public.vote_scrutin where groupe = p_groupe and mois = p_mois;
  if not found or not s.ouvert then return jsonb_build_object('ok', false, 'err', 'ferme'); end if;
  if not (s.data->'c') ? p_code then return jsonb_build_object('ok', false, 'err', 'groupe'); end if;
  t := coalesce(s.data->>'t', 'el');
  if t = 'op' then
    if p_choix !~ '^o[1-8]$' or substr(p_choix, 2)::int > jsonb_array_length(s.data->'o') then return jsonb_build_object('ok', false, 'err', 'choix'); end if;
  elsif not (s.data->'c') ? p_choix or (p_choix = p_code and coalesce((s.data->>'s')::boolean, false) = false) then
    return jsonb_build_object('ok', false, 'err', 'choix'); end if;
  v := encode(extensions.digest('metier+|vote|' || p_groupe || '|' || p_mois || '|' || p_code, 'sha256'), 'hex');
  insert into public.vote_bulletin (groupe, mois, votant, choix) values (p_groupe, p_mois, v, p_choix) on conflict do nothing;
  if not found then return jsonb_build_object('ok', false, 'err', 'deja'); end if;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.vote_resultats(p_ens text, p_jeton text, p_groupe text, p_mois text)
returns jsonb language plpgsql stable security definer set search_path = public, extensions as $$
declare s public.vote_scrutin;
begin
  if not public.panier_prof_ok(p_ens, p_jeton) then return jsonb_build_object('ok', false, 'err', 'cle'); end if;
  select * into s from public.vote_scrutin where groupe = p_groupe and mois = p_mois;
  if not found then return jsonb_build_object('ok', true, 'existe', false); end if;
  return jsonb_build_object('ok', true, 'existe', true, 'ouvert', s.ouvert, 'cree', s.cree, 'ferme', s.ferme,
    't', coalesce(s.data->>'t', 'el'), 'q', s.data->'q', 'o', s.data->'o',
    'inscrits', (select count(*) from jsonb_object_keys(s.data->'c')),
    'votes', (select coalesce(jsonb_object_agg(choix, n), '{}'::jsonb) from (select choix, count(*) n from public.vote_bulletin where groupe = p_groupe and mois = p_mois group by choix) q),
    'total', (select count(*) from public.vote_bulletin where groupe = p_groupe and mois = p_mois));
end $$;

-- sondages d'un groupe (le plus récent en premier)
create or replace function public.vote_liste(p_ens text, p_jeton text, p_groupe text)
returns jsonb language plpgsql stable security definer set search_path = public, extensions as $$
begin
  if not public.panier_prof_ok(p_ens, p_jeton) then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', s.mois, 'ouvert', s.ouvert, 'cree', s.cree, 't', coalesce(s.data->>'t', 'el'), 'q', s.data->'q',
      'total', (select count(*) from public.vote_bulletin b where b.groupe = s.groupe and b.mois = s.mois)) order by s.cree desc)
    from public.vote_scrutin s where s.groupe = p_groupe), '[]'::jsonb);
end $$;

revoke execute on function public.vote_rouvrir(text, text, text, text), public.vote_liste(text, text, text) from public;
grant execute on function public.vote_ouvrir(text, text, text, text, jsonb), public.vote_rouvrir(text, text, text, text), public.vote_envoyer(text, text, text, text, text),
  public.vote_resultats(text, text, text, text), public.vote_liste(text, text, text) to anon, authenticated;
