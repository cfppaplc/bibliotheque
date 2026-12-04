-- 4 déc. (Jeremy : « un switch pour bypasser le magasin quand il est fermé, des fois le magasinier est là »)
-- À exécuter UNE fois dans Supabase (SQL Editor), APRÈS outils/magasin-fermeture.sql. Idempotent.
-- « Ouvert hors des heures » : le magasin en ligne accepte les paniers même en dehors de l'horaire (dîner, fin de journée),
-- pendant 3 heures seulement (4 déc., Jeremy : « après 3 heures ça devrait revenir à la normale »), pour ne jamais rester ouvert par oubli. N'ouvre pas un magasin « Fermé » (interrupteur).

alter table public.magasin_fermeture add column if not exists force_jusqu timestamptz;

create or replace function public.magasin_fermeture_etat() returns jsonb
language sql stable security definer set search_path = public, extensions as $$
  select coalesce((select jsonb_build_object('ferme', ferme, 'message', message, 'maj', maj, 'force', coalesce(force_jusqu > now(), false), 'force_jusqu', force_jusqu)
                   from public.magasin_fermeture where id = 1), jsonb_build_object('ferme', false, 'force', false));
$$;

create or replace function public.magasin_force_regler(p_ens text, p_jeton text, p_force boolean) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
begin
  if p_force is null or not public.admin_ok(p_ens, p_jeton) then return false; end if;
  insert into public.magasin_fermeture (id, ferme) values (1, false) on conflict (id) do nothing;
  update public.magasin_fermeture set force_jusqu = case when p_force
      then now() + interval '3 hours' end, maj = now(), par = p_ens where id = 1;
  perform public.audit_noter(case when p_force then 'magasin_force_ouvert' else 'magasin_force_fin' end, p_ens, null);
  return true;
end $$;

revoke all on function public.magasin_fermeture_etat(), public.magasin_force_regler(text, text, boolean) from public;
grant execute on function public.magasin_fermeture_etat() to anon, authenticated;
grant execute on function public.magasin_force_regler(text, text, boolean) to anon, authenticated;

-- 4 déc. (Jeremy : « donne un interrupteur pour ouvrir et fermer le magasin au magasinier ») : le comptoir (NIP du comptoir, magasin_cle_ok)
-- ouvre ou ferme le magasin en ligne. Ouvrir hors des heures = « hors des heures » pendant 3 h; fermer = même fermeture que l'Administration.
create or replace function public.magasin_comptoir_regler(p_cle text, p_ferme boolean, p_force boolean) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
begin
  if p_ferme is null or p_force is null or not public.magasin_cle_ok(p_cle) then return false; end if;
  insert into public.magasin_fermeture (id, ferme) values (1, false) on conflict (id) do nothing;
  update public.magasin_fermeture set ferme = p_ferme, force_jusqu = case when p_force and not p_ferme then now() + interval '3 hours' end, maj = now(), par = 'comptoir' where id = 1;
  perform public.audit_noter(case when p_ferme then 'magasin_ferme' when p_force then 'magasin_force_ouvert' else 'magasin_ouvert' end, 'comptoir', null);
  return true;
end $$;
revoke all on function public.magasin_comptoir_regler(text, boolean, boolean) from public;
grant execute on function public.magasin_comptoir_regler(text, boolean, boolean) to anon, authenticated;

-- 4 déc. (Jeremy : « oui », « Fermé » du comptoir revient aussi à l'horaire après 3 h) : ferme_jusqu.
-- La fermeture de l'Administration (magasin_fermeture_regler) reste sans fin (ferme_jusqu remis à vide).
alter table public.magasin_fermeture add column if not exists ferme_jusqu timestamptz;

create or replace function public.magasin_ferme_actif() returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select ferme and (ferme_jusqu is null or ferme_jusqu > now()) from public.magasin_fermeture where id = 1), false);
$$;

create or replace function public.magasin_fermeture_etat() returns jsonb
language sql stable security definer set search_path = public, extensions as $$
  select coalesce((select jsonb_build_object('ferme', public.magasin_ferme_actif(), 'message', message, 'maj', maj, 'force', coalesce(force_jusqu > now(), false), 'force_jusqu', force_jusqu, 'ferme_jusqu', ferme_jusqu)
                   from public.magasin_fermeture where id = 1), jsonb_build_object('ferme', false, 'force', false));
$$;

create or replace function public.panier_fermeture_bloque() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
begin
  if public.magasin_ferme_actif() then raise exception 'magasin_ferme' using errcode = 'P0001'; end if;
  return new;
end $$;

create or replace function public.magasin_comptoir_regler(p_cle text, p_ferme boolean, p_force boolean) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
begin
  if p_ferme is null or p_force is null or not public.magasin_cle_ok(p_cle) then return false; end if;
  insert into public.magasin_fermeture (id, ferme) values (1, false) on conflict (id) do nothing;
  update public.magasin_fermeture set ferme = p_ferme, ferme_jusqu = case when p_ferme then now() + interval '3 hours' end,
    force_jusqu = case when p_force and not p_ferme then now() + interval '3 hours' end, maj = now(), par = 'comptoir' where id = 1;
  perform public.audit_noter(case when p_ferme then 'magasin_ferme' when p_force then 'magasin_force_ouvert' else 'magasin_ouvert' end, 'comptoir', null);
  return true;
end $$;

-- Administration : fermeture sans fin, comme avant
create or replace function public.magasin_fermeture_regler(p_ens text, p_jeton text, p_ferme boolean, p_message text default null) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
begin
  if p_ferme is null or not public.admin_ok(p_ens, p_jeton) then return false; end if;
  insert into public.magasin_fermeture (id, ferme, message, maj, par)
    values (1, p_ferme, nullif(left(btrim(coalesce(p_message, '')), 300), ''), now(), p_ens)
    on conflict (id) do update set ferme = excluded.ferme, message = excluded.message, maj = excluded.maj, par = excluded.par, ferme_jusqu = null;
  perform public.audit_noter(case when p_ferme then 'magasin_ferme' else 'magasin_ouvert' end, p_ens, null);
  return true;
end $$;
revoke all on function public.magasin_ferme_actif() from public;

-- 4 déc. 10 h 26 (Jeremy : « finalement le magasin reprend sa place à 12 h et à 16 h 20 ») : un « Ouvert » ou un « Fermé » manuel
-- (comptoir, ou « Ouvert hors des heures » de l'Administration) dure jusqu'au prochain retour : 12 h 00 ou 16 h 20 (heure de Montréal).
create or replace function public.magasin_prochain_retour() returns timestamptz language sql stable set search_path = public as $$
  select case when l::time < '12:00' then (l::date + time '12:00') at time zone 'America/Toronto'
              when l::time < '16:20' then (l::date + time '16:20') at time zone 'America/Toronto'
              else (l::date + 1 + time '12:00') at time zone 'America/Toronto' end
  from (select now() at time zone 'America/Toronto' as l) x;
$$;

create or replace function public.magasin_comptoir_regler(p_cle text, p_ferme boolean, p_force boolean) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
begin
  if p_ferme is null or p_force is null or not public.magasin_cle_ok(p_cle) then return false; end if;
  insert into public.magasin_fermeture (id, ferme) values (1, false) on conflict (id) do nothing;
  update public.magasin_fermeture set ferme = p_ferme, ferme_jusqu = case when p_ferme then public.magasin_prochain_retour() end,
    force_jusqu = case when p_force and not p_ferme then public.magasin_prochain_retour() end, maj = now(), par = 'comptoir' where id = 1;
  perform public.audit_noter(case when p_ferme then 'magasin_ferme' when p_force then 'magasin_force_ouvert' else 'magasin_ouvert' end, 'comptoir', null);
  return true;
end $$;

create or replace function public.magasin_force_regler(p_ens text, p_jeton text, p_force boolean) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
begin
  if p_force is null or not public.admin_ok(p_ens, p_jeton) then return false; end if;
  insert into public.magasin_fermeture (id, ferme) values (1, false) on conflict (id) do nothing;
  update public.magasin_fermeture set force_jusqu = case when p_force then public.magasin_prochain_retour() end, maj = now(), par = p_ens where id = 1;
  perform public.audit_noter(case when p_force then 'magasin_force_ouvert' else 'magasin_force_fin' end, p_ens, null);
  return true;
end $$;
