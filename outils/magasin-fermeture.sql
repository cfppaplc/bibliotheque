-- 30 nov. 2026 : fermeture manuelle du magasin en ligne (Jeremy : « un interrupteur dans l'onglet Magasin pour le fermer manuellement »).
-- NOUVEAU fichier, idempotent (peut être relancé). À exécuter APRÈS securite-28nov.sql (utilise admin_ok et audit_noter).
-- Aucune fonction existante n'est modifiée : le refus d'un nouvel envoi passe par un DÉCLENCHEUR sur la table panier
-- (si magasin.sql est relancé un jour, panier_envoyer est remplacée mais le déclencheur reste : la fermeture tient toujours).
-- Sans ce fichier, le site se replie sur reglages.json (magasinFerme), effectif après « Publier ».

create table if not exists public.magasin_fermeture (
  id      int primary key default 1 check (id = 1),
  ferme   boolean not null default false,
  message text,
  maj     timestamptz not null default now(),
  par     text
);
alter table public.magasin_fermeture enable row level security;   -- aucune politique : lecture et écriture seulement par les fonctions ci-dessous
insert into public.magasin_fermeture (id, ferme) values (1, false) on conflict (id) do nothing;

-- Lecture par tous (élèves compris) : seulement l'état et le message, rien d'autre.
create or replace function public.magasin_fermeture_etat() returns jsonb
language sql stable security definer set search_path = public, extensions as $$
  select coalesce((select jsonb_build_object('ferme', ferme, 'message', message, 'maj', maj) from public.magasin_fermeture where id = 1),
                  jsonb_build_object('ferme', false));
$$;

-- Modification : administrateur seulement (admin_ok), journalisée dans audit.
create or replace function public.magasin_fermeture_regler(p_ens text, p_jeton text, p_ferme boolean, p_message text default null) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
begin
  if p_ferme is null or not public.admin_ok(p_ens, p_jeton) then return false; end if;
  insert into public.magasin_fermeture (id, ferme, message, maj, par)
    values (1, p_ferme, nullif(left(btrim(coalesce(p_message, '')), 300), ''), now(), p_ens)
    on conflict (id) do update set ferme = excluded.ferme, message = excluded.message, maj = excluded.maj, par = excluded.par;
  perform public.audit_noter(case when p_ferme then 'magasin_ferme' else 'magasin_ouvert' end, p_ens, null);
  return true;
end $$;

-- Refus d'un NOUVEL envoi de panier pendant la fermeture (le groupe ESSAI de Jeremy passe pour ses tests).
-- Les commandes déjà envoyées (approbation, comptoir, remise) ne sont pas touchées : ce sont des UPDATE.
create or replace function public.panier_fermeture_bloque() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
begin
  if exists (select 1 from public.magasin_fermeture where id = 1 and ferme) then   -- 30 nov. : la carte d'essai aussi (Jeremy)
    raise exception 'magasin_ferme' using errcode = 'P0001';
  end if;
  return new;
end $$;
drop trigger if exists panier_fermeture_bloque on public.panier;
create trigger panier_fermeture_bloque before insert on public.panier for each row execute function public.panier_fermeture_bloque();

revoke all on function public.magasin_fermeture_etat(), public.magasin_fermeture_regler(text, text, boolean, text), public.panier_fermeture_bloque() from public;
grant execute on function public.magasin_fermeture_etat(), public.magasin_fermeture_regler(text, text, boolean, text) to anon, authenticated;
