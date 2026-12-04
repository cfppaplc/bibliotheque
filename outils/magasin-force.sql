-- 4 déc. (Jeremy : « un switch pour bypasser le magasin quand il est fermé, des fois le magasinier est là »)
-- À exécuter UNE fois dans Supabase (SQL Editor), APRÈS outils/magasin-fermeture.sql. Idempotent.
-- « Ouvert hors des heures » : le magasin en ligne accepte les paniers même en dehors de l'horaire (dîner, fin de journée),
-- jusqu'à minuit (heure de Montréal) seulement, pour ne jamais rester ouvert par oubli. N'ouvre pas un magasin « Fermé » (interrupteur).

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
      then ((now() at time zone 'America/Toronto')::date + 1)::timestamp at time zone 'America/Toronto' end, maj = now(), par = p_ens where id = 1;
  perform public.audit_noter(case when p_force then 'magasin_force_ouvert' else 'magasin_force_fin' end, p_ens, null);
  return true;
end $$;

revoke all on function public.magasin_fermeture_etat(), public.magasin_force_regler(text, text, boolean) from public;
grant execute on function public.magasin_fermeture_etat() to anon, authenticated;
grant execute on function public.magasin_force_regler(text, text, boolean) to anon, authenticated;
