-- Échanges d'horaire entre enseignants (3 déc. 2026; Jeremy : « un prof pourrait suggérer un changement d'horaire à un autre, et ça changerait
--   si l'autre accepte, avec l'option aviser les élèves ou non; on aurait en note : tu dois 3 heures à Michel, et si je le remplace un jour, ça se balance »).
-- À exécuter UNE fois dans Supabase (SQL Editor), APRÈS outils/messages-rdv.sql. Ne change rien d'autre.
--   horaire_echange : une demande de A (de_ens) à B (a_ens) pour un cours de A (groupe, d, h1-h2, module).
--     type 'remplacement' : B donne le cours; A doit les heures à B (solde calculé par la page).
--     type 'echange' : B prend le cours de A et A prend un cours de B (groupe2, d2, h21-h22, module2) : aucune dette.
--   Aucun nom d'élève. Avis aux élèves (aviser = vrai) : un message au groupe à l'acceptation (groupe_message, de la part de A).

create table if not exists public.horaire_echange (
  id bigserial primary key, t timestamptz not null default now(), de_ens text not null, a_ens text not null, type text not null,
  groupe text not null, d date not null, h1 text not null, h2 text not null, module text not null,
  groupe2 text, d2 date, h21 text, h22 text, module2 text,
  aviser boolean not null default false, statut text not null default 'propose', rep_t timestamptz);
create index if not exists horaire_echange_d on public.horaire_echange (d);
alter table public.horaire_echange enable row level security;
revoke all on public.horaire_echange from anon, authenticated;

create or replace function public.echange_proposer(p_ens text, p_jeton text, p_o jsonb)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare i bigint; j bigint; ty text := p_o->>'type';
begin
  if not public.panier_prof_ok(p_ens, p_jeton) then return jsonb_build_object('ok', false, 'err', 'cle'); end if;
  if ty not in ('remplacement', 'echange') or coalesce(p_o->>'a', '') !~ '^[a-z0-9._-]{3,64}$' or p_o->>'a' = p_ens
     or coalesce(p_o->>'groupe', '') !~ '^[A-Za-z0-9 ]{2,24}$' or coalesce(p_o->>'d', '') !~ '^\d{4}-\d\d-\d\d$' or coalesce(p_o->>'h1', '') !~ '^\d\d:\d\d$' or coalesce(p_o->>'h2', '') !~ '^\d\d:\d\d$'
     or length(coalesce(p_o->>'module', '')) not between 1 and 80 or length(p_o::text) > 1200
     or (ty = 'echange' and (coalesce(p_o->>'d2', '') !~ '^\d{4}-\d\d-\d\d$' or coalesce(p_o->>'h21', '') !~ '^\d\d:\d\d$' or coalesce(p_o->>'h22', '') !~ '^\d\d:\d\d$'
       or coalesce(p_o->>'groupe2', '') !~ '^[A-Za-z0-9 ]{2,24}$' or length(coalesce(p_o->>'module2', '')) not between 1 and 80)) then
    return jsonb_build_object('ok', false, 'err', 'donnees'); end if;
  if (p_o->>'d')::date < current_date - 60 then return jsonb_build_object('ok', false, 'err', 'date'); end if;   -- 4 déc. : cours passés (60 j) permis
  if (select count(*) from public.horaire_echange where de_ens = p_ens and t > now() - interval '1 day') >= 30 then return jsonb_build_object('ok', false, 'err', 'trop'); end if;
  -- 3 déc. (Jeremy : « pas besoin d'envoyer de demande ni d'aviser l'autre prof pour le moment ») : appliqué tout de suite (statut 'accepte')
  insert into public.horaire_echange (de_ens, a_ens, type, groupe, d, h1, h2, module, groupe2, d2, h21, h22, module2, aviser, statut, rep_t)
    values (p_ens, p_o->>'a', ty, p_o->>'groupe', (p_o->>'d')::date, p_o->>'h1', p_o->>'h2', p_o->>'module',
      case when ty = 'echange' then p_o->>'groupe2' end, case when ty = 'echange' then (p_o->>'d2')::date end, case when ty = 'echange' then p_o->>'h21' end,
      case when ty = 'echange' then p_o->>'h22' end, case when ty = 'echange' then p_o->>'module2' end, coalesce((p_o->>'aviser')::boolean, false), 'accepte', now()) returning id into i;
  if coalesce((p_o->>'aviser')::boolean, false) then
    if length(trim(coalesce(p_o->>'texte', ''))) between 3 and 240 then
      insert into public.groupe_message (ens, groupe, texte, jusqu) values (p_ens, upper(replace(p_o->>'groupe', ' ', '')), trim(p_o->>'texte'), (p_o->>'d')::date) returning id into j;
      perform public.mp_avis(jsonb_build_object('message', j)); end if;
    if ty = 'echange' and length(trim(coalesce(p_o->>'texte2', ''))) between 3 and 240 then
      insert into public.groupe_message (ens, groupe, texte, jusqu) values (p_ens, upper(replace(p_o->>'groupe2', ' ', '')), trim(p_o->>'texte2'), (p_o->>'d2')::date) returning id into j;
      perform public.mp_avis(jsonb_build_object('message', j)); end if;
  end if;
  return jsonb_build_object('ok', true, 'id', i);
end $$;

-- B accepte ou refuse; à l'acceptation, avis aux élèves si demandé (message au groupe, comme un message de A)
create or replace function public.echange_repondre(p_ens text, p_jeton text, p_id bigint, p_oui boolean, p_texte text, p_texte2 text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare r public.horaire_echange; i bigint;
begin
  if not public.panier_prof_ok(p_ens, p_jeton) then return jsonb_build_object('ok', false, 'err', 'cle'); end if;
  select * into r from public.horaire_echange where id = p_id and a_ens = p_ens and statut = 'propose';
  if not found then return jsonb_build_object('ok', false, 'err', 'introuvable'); end if;
  update public.horaire_echange set statut = case when p_oui then 'accepte' else 'refuse' end, rep_t = now() where id = p_id;
  if p_oui and r.aviser then
    if length(trim(coalesce(p_texte, ''))) between 3 and 240 then
      insert into public.groupe_message (ens, groupe, texte, jusqu) values (r.de_ens, upper(replace(r.groupe, ' ', '')), trim(p_texte), r.d) returning id into i;
      perform public.mp_avis(jsonb_build_object('message', i)); end if;
    if r.type = 'echange' and length(trim(coalesce(p_texte2, ''))) between 3 and 240 then
      insert into public.groupe_message (ens, groupe, texte, jusqu) values (r.a_ens, upper(replace(r.groupe2, ' ', '')), trim(p_texte2), r.d2) returning id into i;
      perform public.mp_avis(jsonb_build_object('message', i)); end if;
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- A ou B annule un changement à venir
create or replace function public.echange_annuler(p_ens text, p_jeton text, p_id bigint)
returns boolean language plpgsql security definer set search_path = public, extensions as $$
begin
  if not public.panier_prof_ok(p_ens, p_jeton) then return false; end if;
  update public.horaire_echange set statut = 'annule' where id = p_id and (de_ens = p_ens or a_ens = p_ens) and statut in ('propose', 'accepte') and d >= current_date - 60;
  return found;
end $$;

-- enseignant : échanges acceptés de tous (pour les horaires), ses demandes en cours et le solde (remplacements acceptés où il est A ou B, depuis 1 an)
create or replace function public.echange_lire(p_ens text, p_jeton text)
returns jsonb language plpgsql stable security definer set search_path = public, extensions as $$
begin
  if not public.panier_prof_ok(p_ens, p_jeton) then return null; end if;
  return coalesce((select jsonb_agg(to_jsonb(e) - 'rep_t' order by e.d) from public.horaire_echange e
    where (e.statut = 'accepte' and (e.d >= current_date - 60 or (e.type = 'remplacement' and (e.de_ens = p_ens or e.a_ens = p_ens) and e.d >= current_date - 365)))
       or (e.statut = 'propose' and (e.de_ens = p_ens or e.a_ens = p_ens) and e.d >= current_date)), '[]'::jsonb);
end $$;

-- élève (carte vérifiée) : changements acceptés de son groupe, pour mettre le bon prénom d'enseignant dans son horaire (sans avis)
create or replace function public.echange_eleve(p_code text, p_cle text, p_groupe text)
returns jsonb language plpgsql stable security definer set search_path = public, extensions as $$
declare g text := upper(replace(coalesce(p_groupe, ''), ' ', ''));
begin
  if not public.absence_carte_ok(p_code, p_cle) then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(x) from (
      select jsonb_build_object('d', d, 'h1', h1, 'de', initcap(split_part(de_ens, '.', 1)), 'a', initcap(split_part(a_ens, '.', 1))) x
        from public.horaire_echange where statut = 'accepte' and upper(replace(groupe, ' ', '')) = g and d >= current_date - 7
      union all
      select jsonb_build_object('d', d2, 'h1', h21, 'de', initcap(split_part(a_ens, '.', 1)), 'a', initcap(split_part(de_ens, '.', 1)))
        from public.horaire_echange where statut = 'accepte' and type = 'echange' and upper(replace(groupe2, ' ', '')) = g and d2 >= current_date - 7) z), '[]'::jsonb);
end $$;

grant execute on function public.echange_proposer(text, text, jsonb), public.echange_repondre(text, text, bigint, boolean, text, text),
  public.echange_annuler(text, text, bigint), public.echange_lire(text, text), public.echange_eleve(text, text, text) to anon, authenticated;
