-- Avis de tempête aux élèves et aux enseignants (1er déc. 2026; Jeremy : « ça devrait déclencher une notif aux élèves; ils ont déjà accepté les notifs »).
-- À exécuter UNE fois dans Supabase (SQL Editor). Puis redéployer la fonction panier-avis (outils/supabase/panier-avis/index.ts).
--   eleve_abo : appareils d'élèves qui ont accepté les avis (Mon accès / magasin), par groupe, sans nom. actif = false : l'élève a désactivé.
--   tempete_avis : une ligne par journée fermée (unique) : republier ne renvoie pas l'avis.
--   À l'avis : appareils de eleve_abo actifs + appareils des paniers des 60 derniers jours (élèves qui ont activé la cloche du magasin),
--   sauf ceux désactivés; et tous les appareils des enseignants.

create table if not exists public.eleve_abo (
  endpoint text primary key, groupe text not null, abo jsonb, actif boolean not null default true, maj timestamptz not null default now());
alter table public.eleve_abo enable row level security;
revoke all on public.eleve_abo from anon, authenticated;

create or replace function public.eleve_abonner(p_code text, p_cle text, p_groupe text, p_abonnement jsonb, p_oui boolean)
returns boolean language plpgsql security definer set search_path = public, extensions as $$
declare e text := p_abonnement->>'endpoint';
begin
  if not public.absence_carte_ok(p_code, p_cle) then return false; end if;
  if e is null or e !~ '^https://' or length(e) > 800 or length(p_abonnement::text) > 4000 or p_groupe !~ '^[A-Za-z0-9 ]{3,24}$' then return false; end if;
  insert into public.eleve_abo (endpoint, groupe, abo, actif, maj) values (e, upper(replace(p_groupe, ' ', '')), case when p_oui then p_abonnement end, p_oui, now())
    on conflict (endpoint) do update set groupe = excluded.groupe, abo = excluded.abo, actif = excluded.actif, maj = now();
  return true;
end $$;

create table if not exists public.tempete_avis (
  id bigserial primary key, t timestamptz not null default now(), ens text not null, jour date not null unique, texte text not null, avise boolean not null default false);
alter table public.tempete_avis enable row level security;
revoke all on public.tempete_avis from anon, authenticated;

-- appelée par Administration → Horaire après « Publier » (une journée « Fermeture (tempête) » d'aujourd'hui ou plus tard)
create or replace function public.tempete_aviser(p_ens text, p_jeton text, p_jour text, p_texte text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare i bigint;
begin
  if not public.panier_prof_ok(p_ens, p_jeton) then return jsonb_build_object('ok', false, 'err', 'cle'); end if;
  if p_jour !~ '^\d{4}-\d\d-\d\d$' or p_jour::date < current_date or p_jour::date > current_date + 14 or length(coalesce(p_texte, '')) not between 10 and 200 then
    return jsonb_build_object('ok', false, 'err', 'donnees'); end if;
  insert into public.tempete_avis (ens, jour, texte) values (p_ens, p_jour::date, p_texte) on conflict (jour) do nothing returning id into i;
  if i is null then return jsonb_build_object('ok', true, 'deja', true); end if;
  perform public.mp_avis(jsonb_build_object('tempete', i));
  return jsonb_build_object('ok', true, 'deja', false);
end $$;

grant execute on function public.eleve_abonner(text, text, text, jsonb, boolean), public.tempete_aviser(text, text, text, text) to anon, authenticated;
