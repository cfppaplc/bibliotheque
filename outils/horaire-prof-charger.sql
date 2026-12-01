-- © 2026 Jérémy Raymond. Métier+ — horaire-prof-charger.sql (30 nov.)
-- Administration → Horaire : à « Publier », le navigateur de l'administrateur recharge l'horaire des enseignants pour les avis
-- (table horaire_prof, outils/horaire-avis.sql), au lieu du fichier horaire-prof-<date>.sql fait par outils/horaire-outlook.py.
-- Mêmes cases que lignes_prof() de horaire-outlook.py : cours avec un enseignant qui a un compte; jour de congé ou pédago = aucune case.
-- À EXÉCUTER une fois dans Supabase → SQL Editor, APRÈS outils/horaire-avis.sql (et securite-28nov.sql). Idempotent (relançable).
-- Ne modifie aucune fonction existante. Réservé à l'administrateur (admin_ok avec sa clé d'approbation, comme horaire_avis_regler).

create or replace function public.horaire_prof_remplacer(p_ens text, p_jeton text, p_maj date, p_lignes jsonb) returns int
language plpgsql security definer set search_path = public, extensions as $$
declare v_n int;
begin
  if not public.admin_ok(p_ens, p_jeton) then return null; end if;
  if p_lignes is null or jsonb_typeof(p_lignes) <> 'array' or jsonb_array_length(p_lignes) > 6000 then return null; end if;
  delete from public.horaire_prof where true;
  insert into public.horaire_prof (groupe, d, plage, debut, fin, ens)
    select left(x->>'g', 20), (x->>'d')::date, x->>'p', (x->>'de')::time, (x->>'a')::time, left(x->>'e', 60)
      from jsonb_array_elements(p_lignes) x
     where x->>'p' in ('am', 'pm', 'soir', 'jour')
       and exists (select 1 from public.enseignants s where s.id = x->>'e')
    on conflict (groupe, d, debut) do update set plage = excluded.plage, fin = excluded.fin, ens = excluded.ens;
  select count(*) into v_n from public.horaire_prof;
  insert into public.horaire_avis_reglage (id) values (1) on conflict (id) do nothing;
  update public.horaire_avis_reglage set maj = coalesce(p_maj, current_date), charge = now(), n = v_n where id = 1;
  perform public.audit_noter('horaire_prof_charge', p_ens, v_n::text);
  return v_n;
end $$;

revoke all on function public.horaire_prof_remplacer(text, text, date, jsonb) from public;
grant execute on function public.horaire_prof_remplacer(text, text, date, jsonb) to anon, authenticated;
