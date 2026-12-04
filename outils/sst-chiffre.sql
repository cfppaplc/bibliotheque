-- 3 déc. (Jeremy : « les renseignements santé-sécurité devraient être chiffrés »)
-- À exécuter UNE fois dans Supabase (SQL Editor), APRÈS sst.sql. Idempotent.
--
-- Le manquement et la note sont maintenant chiffrés sur l'appareil de l'enseignant qui signale,
-- une enveloppe par enseignant (clé publique de chaque compte enseignant) : data = { "<compte>": "E…" | "R…" }.
-- Le serveur ne garde en clair que le code de l'élève, le groupe, la date et l'enseignant qui signale.
-- Jeremy (3 déc.) : « Enlève la notification à l'élève » : plus de rappel sur le cellulaire, seulement le dossier.

alter table public.sst_signal add column if not exists data jsonb;
alter table public.sst_signal alter column regle drop not null;
alter table public.sst_signal drop constraint if exists sst_signal_regle_check;
alter table public.sst_signal add constraint sst_signal_regle_check check (regle is null or regle between 1 and 9);

create or replace function public.sst_signaler_c(p_ens text, p_jeton text, p_code text, p_data jsonb, p_groupe text default null)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare g text := nullif(left(trim(coalesce(p_groupe, '')), 20), ''); a uuid;
begin
  if not public.panier_prof_ok(p_ens, p_jeton) then return jsonb_build_object('ok', false, 'err', 'refus'); end if;
  if coalesce(p_code, '') !~ '^\d{5}$' or p_data is null or jsonb_typeof(p_data) <> 'object' or not (p_data ? p_ens)
     or length(p_data::text) > 40000 then return jsonb_build_object('ok', false, 'err', 'donnees'); end if;
  select id into a from public.sst_signal where code = p_code and ens = p_ens and t > now() - interval '20 seconds' limit 1;
  if a is not null then return jsonb_build_object('ok', true, 'id', a, 'deja', true, 'avise', false); end if;
  if (select count(*) from public.sst_signal where t > now() - interval '1 hour') >= 200 then return jsonb_build_object('ok', false, 'err', 'trop'); end if;
  if g is null then select groupe into g from public.panier where code = p_code order by t desc limit 1; end if;
  insert into public.sst_signal (code, groupe, regle, note, ens, data, avise) values (p_code, g, null, null, p_ens, p_data, true) returning id into a;
  delete from public.sst_signal where t < now() - interval '365 days';
  return jsonb_build_object('ok', true, 'id', a, 'avise', false);
end $$;
revoke all on function public.sst_signaler_c(text, text, text, jsonb, text) from public;
grant execute on function public.sst_signaler_c(text, text, text, jsonb, text) to anon, authenticated;

-- Dossier : chaque enseignant reçoit seulement SON enveloppe (data), les anciens signalements gardent regle et note.
drop function if exists public.sst_dossier(text, text, text);
create or replace function public.sst_dossier(p_ens text, p_jeton text, p_code text)
returns table(id uuid, t timestamptz, regle smallint, note text, ens text, data text) language sql stable security definer set search_path = public as $$
  select s.id, s.t, s.regle, s.note, s.ens, s.data ->> p_ens from public.sst_signal s
  where s.code = p_code and s.t > now() - interval '365 days' and public.panier_prof_ok(p_ens, p_jeton)
  order by s.t desc limit 200;
$$;
revoke all on function public.sst_dossier(text, text, text) from public;
grant execute on function public.sst_dossier(text, text, text) to anon, authenticated;

-- Ancienne fonction (manquement en clair) : retirée pour qu'aucune ancienne page ne s'en serve.
revoke execute on function public.sst_signaler(text, text, text, int, text, text) from anon, authenticated;

-- Facultatif : les signalements faits avant aujourd'hui sont en clair. Pour les effacer :
-- delete from public.sst_signal where data is null;
