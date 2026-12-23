-- Banque d'heures (22 déc. 2026; Jeremy : « l'admin devrait pouvoir ajouter ou changer les banques d'horaire des autres »).
-- À exécuter UNE fois dans Supabase (SQL Editor), APRÈS outils/echanges.sql. Idempotent.
--   Ajustement = ligne de horaire_echange de type 'ajustement' : de_ens doit « heures » à a_ens (négatif permis). Admin seulement (admin_ok).
alter table public.horaire_echange add column if not exists heures numeric;

-- administrateur : ajouter des heures à la banque entre deux enseignants
create or replace function public.echange_ajuster(p_ens text, p_jeton text, p_de text, p_a text, p_h numeric, p_note text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare i bigint;
begin
  if not public.admin_ok(p_ens, p_jeton) then return jsonb_build_object('ok', false, 'err', 'admin'); end if;
  if coalesce(p_de, '') !~ '^[a-z0-9._-]{3,64}$' or coalesce(p_a, '') !~ '^[a-z0-9._-]{3,64}$' or p_de = p_a
     or p_h is null or abs(p_h) < 0.01 or abs(p_h) > 500 or length(coalesce(p_note, '')) > 80 then
    return jsonb_build_object('ok', false, 'err', 'donnees'); end if;
  insert into public.horaire_echange (de_ens, a_ens, type, groupe, d, h1, h2, module, heures, statut, rep_t)
    values (p_de, p_a, 'ajustement', '-', current_date, '00:00', '00:00', coalesce(nullif(trim(p_note), ''), 'Ajustement'), round(p_h, 2), 'accepte', now()) returning id into i;
  return jsonb_build_object('ok', true, 'id', i);
end $$;

-- administrateur : toute la banque (remplacements et ajustements acceptés, 1 an)
create or replace function public.echange_banque(p_ens text, p_jeton text)
returns jsonb language plpgsql stable security definer set search_path = public, extensions as $$
begin
  if not public.admin_ok(p_ens, p_jeton) then return null; end if;
  return coalesce((select jsonb_agg(to_jsonb(e) - 'rep_t' order by e.d) from public.horaire_echange e
    where e.statut = 'accepte' and e.type in ('remplacement', 'ajustement') and e.d >= current_date - 365), '[]'::jsonb);
end $$;

-- administrateur : retirer une ligne de la banque (ajustement ou remplacement)
create or replace function public.echange_admin_annuler(p_ens text, p_jeton text, p_id bigint)
returns boolean language plpgsql security definer set search_path = public, extensions as $$
begin
  if not public.admin_ok(p_ens, p_jeton) then return false; end if;
  update public.horaire_echange set statut = 'annule' where id = p_id and statut = 'accepte';
  return found;
end $$;

-- enseignant : comme avant, plus ses ajustements (pour son solde)
create or replace function public.echange_lire(p_ens text, p_jeton text)
returns jsonb language plpgsql stable security definer set search_path = public, extensions as $$
begin
  if not public.panier_prof_ok(p_ens, p_jeton) then return null; end if;
  return coalesce((select jsonb_agg(to_jsonb(e) - 'rep_t' order by e.d) from public.horaire_echange e
    where (e.statut = 'accepte' and e.type <> 'ajustement' and e.d >= current_date - 60)
       or (e.statut = 'accepte' and e.type in ('remplacement', 'ajustement') and (e.de_ens = p_ens or e.a_ens = p_ens) and e.d >= current_date - 365)
       or (e.statut = 'propose' and (e.de_ens = p_ens or e.a_ens = p_ens) and e.d >= current_date)), '[]'::jsonb);
end $$;

grant execute on function public.echange_ajuster(text, text, text, text, numeric, text), public.echange_banque(text, text),
  public.echange_admin_annuler(text, text, bigint), public.echange_lire(text, text) to anon, authenticated;
