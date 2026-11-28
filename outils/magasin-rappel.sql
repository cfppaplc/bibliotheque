-- Métier+ · Magasin de raccords : rappel à l'enseignant (28 nov.)
-- Exécuter APRÈS outils/magasin-avis-prof.sql (colonne avis_a; ajoutée ici aussi au besoin pour que le rappel ne plante pas).
-- Jeremy : « une commande demandée depuis 5 min sans acceptation devrait envoyer un rappel ».
-- Chaque minute (pg_cron), panier_rappels() cherche les paniers en attente depuis plus de 5 min (et moins de 2 h)
-- et demande à la fonction « panier-avis » ({id, rappel:true}) d'envoyer un rappel Web Push aux appareils de
-- l'enseignant choisi par l'élève (avis_a, 28 nov.) ou, sinon, de tous ses enseignants (ens + profs). Un seul rappel par panier : rappel = true est mis AVANT l'appel (pas de répétition
-- si la fonction échoue). Aucun avis à l'enseignant après l'approbation.
-- À exécuter une fois dans Supabase → SQL Editor, puis redéployer la fonction panier-avis.

alter table public.panier add column if not exists rappel boolean not null default false;
alter table public.panier add column if not exists avis_a text;   -- même colonne que magasin-avis-prof.sql (sans effet si elle existe)

create or replace function public.panier_rappels()
returns integer language plpgsql security definer set search_path = public, extensions as $$
declare r record; n integer := 0;
begin
  for r in
    update public.panier p set rappel = true
     where p.etat = 'attente' and not p.rappel
       and p.t < now() - interval '5 minutes' and p.t > now() - interval '2 hours'
       and exists (select 1 from public.panier_prof q where (case when p.avis_a is not null then q.ens = p.avis_a else (q.ens = p.ens or q.ens = any(coalesce(p.profs, '{}'))) end) and jsonb_array_length(q.abonnements) > 0)
    returning p.id
  loop
    perform net.http_post(url := 'https://nhxhfiaznuifcbobjuuv.supabase.co/functions/v1/panier-avis', headers := '{"Content-Type":"application/json"}'::jsonb, body := jsonb_build_object('id', r.id, 'rappel', true));
    n := n + 1;
  end loop;
  return n;
end $$;

revoke all on function public.panier_rappels() from public, anon, authenticated;

-- Planification chaque minute (remplace l'ancienne si elle existe)
create extension if not exists pg_cron;
select cron.unschedule('magasin-rappels') where exists (select 1 from cron.job where jobname = 'magasin-rappels');
select cron.schedule('magasin-rappels', '* * * * *', 'select public.panier_rappels()');
