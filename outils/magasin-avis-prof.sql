-- Métier+ · Magasin de raccords : avis à l'enseignant à l'horaire seulement (28 nov.)
-- Jeremy : « un groupe peut avoir jusqu'à 3 enseignants; c'est tannant de recevoir les notifications quand on n'est pas à l'horaire ».
-- Avant d'envoyer son panier, l'élève choisit « Avec qui es-tu ? » (magasin.html). Seul cet enseignant (avis_a) reçoit l'avis de
-- nouvelle commande et le rappel de 5 minutes. Les autres enseignants voient quand même la commande dans leur page (rien ne change).
-- avis_a est accepté seulement s'il est l'enseignant du groupe (p_ens) ou un des autres enseignants (p_profs); sinon null (= tous).
-- À exécuter une fois dans Supabase → SQL Editor, AVANT outils/magasin-rappel.sql, puis redéployer la fonction panier-avis.
-- panier_modifier n'envoie aucun avis à l'enseignant : pas touchée.

alter table public.panier add column if not exists avis_a text;

drop function if exists public.panier_envoyer(text, text, text, text, jsonb, text, text, text[]);
create or replace function public.panier_envoyer(p_ens text, p_groupe text, p_code text, p_cle text, p_items jsonb, p_note text default null, p_prenom text default null, p_profs text[] default null, p_avis text default null)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare r public.panier; n int := jsonb_array_length(coalesce(p_items, '[]'::jsonb)); pr text := left(split_part(trim(coalesce(p_prenom, '')), ' ', 1), 20);
  pf text[] := array(select distinct x from unnest(coalesce(p_profs, '{}')) x where x ~ '^[a-z0-9._-]{3,60}$' and x <> p_ens limit 8);
  av text;
begin
  if not public.absence_carte_ok(p_code, p_cle) then return jsonb_build_object('ok', false, 'err', 'carte'); end if;
  if p_ens !~ '^[a-z0-9._-]{3,60}$' or p_code !~ '^[0-9]{5}$' or length(coalesce(p_groupe, '')) not between 1 and 60 or n < 1 or n > 80 or length(coalesce(p_note, '')) > 300 then
    return jsonb_build_object('ok', false, 'err', 'panier refusé'); end if;
  if (select count(*) from public.panier where ens = p_ens and code = p_code and etat = 'attente') >= 2 then
    return jsonb_build_object('ok', false, 'err', 'trop de paniers en attente'); end if;
  if (select count(*) from public.panier where t > now() - interval '1 hour') >= 300 then
    return jsonb_build_object('ok', false, 'err', 'magasin trop occupé'); end if;
  av := case when p_avis = p_ens or p_avis = any(pf) then p_avis end;
  insert into public.panier (ens, groupe, code, items, note, prenom, profs, avis_a) values (p_ens, p_groupe, p_code, p_items, nullif(trim(p_note), ''), nullif(pr, ''), pf, av) returning * into r;
  delete from public.panier where t < now() - interval '365 days';
  if exists (select 1 from public.panier_prof where (case when av is not null then ens = av else (ens = p_ens or ens = any(pf)) end) and jsonb_array_length(abonnements) > 0) then
    perform net.http_post(url := 'https://nhxhfiaznuifcbobjuuv.supabase.co/functions/v1/panier-avis', headers := '{"Content-Type":"application/json"}'::jsonb, body := jsonb_build_object('id', r.id));
  end if;
  return jsonb_build_object('ok', true, 'id', r.id);
end; $$;

revoke all on function public.panier_envoyer(text, text, text, text, jsonb, text, text, text[], text) from public;
grant execute on function public.panier_envoyer(text, text, text, text, jsonb, text, text, text[], text) to anon, authenticated;
