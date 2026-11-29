-- 29 nov. : signalements santé-sécurité (Centre de contrôle des enseignants : magasin.html?mode=prof, onglet « Signaler »).
-- Jeremy : « pourraient signaler des élèves qui ne respectent pas les mesures de santé-sécurité; ça serait ajouté à leur dossier »,
-- puis : « L'élève reçoit un rappel ET c'est ajouté au dossier — pas deux options ».
-- À exécuter UNE fois dans Supabase (SQL Editor), APRÈS securite-28nov.sql (utilise panier_prof_ok et mp_avis). Idempotent.
-- Ne relancer aucun ancien fichier SQL.
--
-- Loi 25 (même modèle que magasin_avis) :
--   - aucun prénom ni nom : code de l'élève (5 chiffres), groupe, numéro du manquement, note courte (80 caractères), enseignant qui signale;
--   - conservé 1 an (purge à chaque nouveau signalement, comme magasin_avis);
--   - table fermée (RLS sans politique) : lecture et écriture seulement par les fonctions ci-dessous (security definer);
--   - visible par tous les enseignants (table enseignants, clé d'approbation valide) et l'administrateur, dans le dossier de l'élève.
-- Manquements (même liste que magasin.html, SST_L) :
--   1 Lunettes de sécurité · 2 Bottes de sécurité · 3 Protection auditive · 4 Gants · 5 Cheveux attachés / bijoux
--   6 Ménage du poste · 7 Usage dangereux d'un outil · 8 Soudage / brasage : protection inadéquate · 9 Autre (note)

create table if not exists public.sst_signal (
  id uuid primary key default gen_random_uuid(),
  t timestamptz not null default now(),
  code text not null check (code ~ '^\d{5}$'),
  groupe text check (groupe is null or length(groupe) <= 20),
  regle smallint not null check (regle between 1 and 9),
  note text check (note is null or length(note) <= 80),
  ens text not null,
  avise boolean not null default false          -- pris par la fonction panier-avis avant l'envoi (un rejeu ne renvoie rien)
);
create index if not exists sst_signal_code on public.sst_signal (code, t desc);
alter table public.sst_signal enable row level security;   -- aucune politique : personne ne lit la table directement
revoke all on public.sst_signal from anon, authenticated;
grant all on public.sst_signal to service_role;            -- la fonction panier-avis lit la ligne pour l'avis à l'élève

-- Signaler : enregistre au dossier ET envoie le rappel à l'élève (s'il a activé les notifications sur son cellulaire).
-- Retour : { ok, id, avise } ; avise = false → « Ajouté au dossier. L'élève n'a pas activé les notifications. »
create or replace function public.sst_signaler(p_ens text, p_jeton text, p_code text, p_regle int, p_note text default null, p_groupe text default null)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare n text := nullif(left(trim(coalesce(p_note, '')), 80), ''); g text := nullif(left(trim(coalesce(p_groupe, '')), 20), ''); a uuid; ab boolean;
begin
  if not public.panier_prof_ok(p_ens, p_jeton) then return jsonb_build_object('ok', false, 'err', 'refus'); end if;
  if coalesce(p_code, '') !~ '^\d{5}$' or p_regle is null or p_regle not between 1 and 9 then return jsonb_build_object('ok', false, 'err', 'donnees'); end if;
  if p_regle = 9 and n is null then return jsonb_build_object('ok', false, 'err', 'note'); end if;
  -- même élève, même manquement, même enseignant dans les 2 dernières minutes : double toucher, rien de plus
  select id into a from public.sst_signal where code = p_code and regle = p_regle and ens = p_ens and t > now() - interval '2 minutes' limit 1;
  if a is not null then return jsonb_build_object('ok', true, 'id', a, 'deja', true, 'avise', false); end if;
  if (select count(*) from public.sst_signal where t > now() - interval '1 hour') >= 200 then return jsonb_build_object('ok', false, 'err', 'trop'); end if;
  if g is null then select groupe into g from public.panier where code = p_code order by t desc limit 1; end if;
  insert into public.sst_signal (code, groupe, regle, note, ens) values (p_code, g, p_regle, n, p_ens) returning id into a;
  delete from public.sst_signal where t < now() - interval '365 days';
  -- abonnement aux notifications de l'élève = celui de sa dernière commande (panier.abo, même circuit que « pret »)
  ab := exists (select 1 from public.panier where code = p_code and abo is not null and t > now() - interval '180 days');
  if ab then perform public.mp_avis(jsonb_build_object('sst', a)); else update public.sst_signal set avise = true where id = a; end if;
  return jsonb_build_object('ok', true, 'id', a, 'avise', ab);
end $$;
revoke all on function public.sst_signaler(text, text, text, int, text, text) from public;
grant execute on function public.sst_signaler(text, text, text, int, text, text) to anon, authenticated;

-- Dossier de l'élève : signalements de la dernière année (tous les enseignants, administrateur compris)
create or replace function public.sst_dossier(p_ens text, p_jeton text, p_code text)
returns table(id uuid, t timestamptz, regle smallint, note text, ens text) language sql stable security definer set search_path = public as $$
  select s.id, s.t, s.regle, s.note, s.ens from public.sst_signal s
  where s.code = p_code and s.t > now() - interval '365 days' and public.panier_prof_ok(p_ens, p_jeton)
  order by s.t desc limit 200;
$$;
revoke all on function public.sst_dossier(text, text, text) from public;
grant execute on function public.sst_dossier(text, text, text) to anon, authenticated;
