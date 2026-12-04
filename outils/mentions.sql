-- Mentions d'implication et badge d'assiduité (3 déc. 2026; Jeremy : « un badge ou une mention d'assiduité exemplaire ou d'implication
--   (aide aux pairs, entretien de l'atelier), très recherché par les employeurs »).
-- À exécuter UNE fois dans Supabase (SQL Editor), APRÈS outils/messages-eleve.sql (eleve_code_h) et outils/absences-motive.sql. Ne change rien d'autre.
--   eleve_mention : mention donnée par un enseignant du groupe (aucun nom : empreinte du numéro d'élève). Type « sans_assid » = l'enseignant retire le badge d'assiduité.
--   Assiduité : calculée ici (absences de l'élève depuis le début de sa session; la décision du badge est prise par Mon accès).

create table if not exists public.eleve_mention (
  id bigserial primary key, t timestamptz not null default now(), ens text not null, groupe text not null, code_h text not null,
  type text not null, retire boolean not null default false);
create index if not exists eleve_mention_c on public.eleve_mention (code_h);
alter table public.eleve_mention enable row level security;
revoke all on public.eleve_mention from anon, authenticated;

create or replace function public.mention_donner(p_ens text, p_jeton text, p_groupe text, p_code text, p_type text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare g text := upper(replace(coalesce(p_groupe, ''), ' ', '')); i bigint;
begin
  if not public.panier_prof_ok(p_ens, p_jeton) then return jsonb_build_object('ok', false, 'err', 'cle'); end if;
  if g !~ '^[A-Z0-9]{3,20}$' or coalesce(p_code, '') !~ '^[0-9]{4,8}$' or p_type not in ('pairs', 'atelier', 'securite', 'initiative', 'sans_assid') then
    return jsonb_build_object('ok', false, 'err', 'donnees'); end if;
  if exists (select 1 from public.eleve_mention where code_h = public.eleve_code_h(p_code) and type = p_type and not retire and t > now() - interval '30 days') then
    return jsonb_build_object('ok', false, 'err', 'deja'); end if;
  insert into public.eleve_mention (ens, groupe, code_h, type) values (p_ens, g, public.eleve_code_h(p_code), p_type) returning id into i;
  return jsonb_build_object('ok', true, 'id', i);
end $$;

create or replace function public.mention_retirer(p_ens text, p_jeton text, p_id bigint)
returns boolean language plpgsql security definer set search_path = public, extensions as $$
begin
  if not public.panier_prof_ok(p_ens, p_jeton) then return false; end if;
  update public.eleve_mention set retire = true where id = p_id; return found;
end $$;

-- enseignant (dossier de l'élève)
create or replace function public.mention_liste_eleve(p_ens text, p_jeton text, p_code text)
returns jsonb language plpgsql stable security definer set search_path = public, extensions as $$
begin
  if not public.panier_prof_ok(p_ens, p_jeton) then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', id, 't', t, 'ens', ens, 'type', type) order by t desc)
    from public.eleve_mention where code_h = public.eleve_code_h(p_code) and not retire), '[]'::jsonb);
end $$;

-- élève (Mon accès, carte vérifiée) : ses mentions + le compte de ses absences depuis p_depuis (début de sa session)
create or replace function public.mention_lire_eleve(p_code text, p_cle text, p_depuis date)
returns jsonb language plpgsql stable security definer set search_path = public, extensions as $$
begin
  if not public.absence_carte_ok(p_code, p_cle) then return null; end if;
  return jsonb_build_object(
    'mentions', coalesce((select jsonb_agg(jsonb_build_object('type', type, 't', t) order by t desc) from public.eleve_mention
      where code_h = public.eleve_code_h(p_code) and not retire and type <> 'sans_assid'), '[]'::jsonb),
    'sans_assid', exists (select 1 from public.eleve_mention where code_h = public.eleve_code_h(p_code) and not retire and type = 'sans_assid' and t >= p_depuis),
    'abs', (select count(*) from public.absence where code = p_code and du >= p_depuis),
    'nonm', (select count(*) from public.absence where code = p_code and du >= p_depuis and exists (select 1 from jsonb_each_text(motive) m where m.value = 'n')));
end $$;

grant execute on function public.mention_donner(text, text, text, text, text), public.mention_retirer(text, text, bigint),
  public.mention_liste_eleve(text, text, text), public.mention_lire_eleve(text, text, date) to anon, authenticated;
