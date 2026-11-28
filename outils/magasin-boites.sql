-- 28 nov. (Jeremy : « quand le magasinier a fini, il place la commande sur une étagère numérotée 1 à 4, ou la laisse au comptoir;
-- l'élève reçoit une notification "Commande prête · boîte 1" »). À exécuter une fois dans l'éditeur SQL de Supabase.
alter table public.panier add column if not exists lieu text;                          -- '1' à '4' (boîte de l'étagère) ou 'comptoir'
alter table public.panier add column if not exists avise_pret boolean not null default false;
alter table public.panier add column if not exists t_recupere timestamptz;              -- 28 nov. : heure où la boîte a été vidée (élève ou magasinier)

drop function if exists public.panier_remettre_c(text, uuid, boolean);
drop function if exists public.panier_remettre(uuid, boolean);

create or replace function public.panier_remettre(p_id uuid, p_remis boolean default true, p_lieu text default null)
returns boolean language plpgsql security definer set search_path = public as $$
declare l text := case when p_remis and p_lieu in ('1', '2', '3', '4', 'comptoir') then p_lieu end; a jsonb;
begin
  update public.panier set etat = case when p_remis then 'remis' else 'approuve' end, t_remis = case when p_remis then now() else null end,
    lieu = l, t_recupere = null, avise_pret = case when p_remis then avise_pret else false end
    where id = p_id and etat in ('approuve', 'remis') returning abo into a;
  if not found then return false; end if;
  if l is not null and a is not null then   -- avis « Commande prête » au cellulaire de l'élève (fonction « panier-avis »)
    perform net.http_post(url := 'https://nhxhfiaznuifcbobjuuv.supabase.co/functions/v1/panier-avis', headers := '{"Content-Type":"application/json"}'::jsonb, body := jsonb_build_object('id', p_id, 'pret', true));
  end if;
  return true;
end; $$;

create or replace function public.panier_remettre_c(p_cle text, p_id uuid, p_remis boolean default true, p_lieu text default null)
returns boolean language plpgsql security definer set search_path = public as $$
begin if not public.magasin_cle_ok(p_cle) then return false; end if; return public.panier_remettre(p_id, p_remis, p_lieu); end $$;

-- élève : où en est mon panier (avec la boîte)
create or replace function public.panier_etat(p_id uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('etat', etat, 'motif', motif, 't_app', t_app, 't_remis', t_remis, 'lieu', lieu, 't_recupere', t_recupere, 'items', case when etat = 'attente' then items end, 'note', case when etat = 'attente' then note end)
  from public.panier where id = p_id;
$$;

revoke all on function public.panier_remettre(uuid, boolean, text), public.panier_remettre_c(text, uuid, boolean, text) from public, anon, authenticated;
grant execute on function public.panier_remettre_c(text, uuid, boolean, text) to anon, authenticated;
grant execute on function public.panier_etat(uuid) to anon, authenticated;

-- 28 nov. (Jeremy : « savoir quand une boîte est vidée », option « les deux ») : l'élève touche « J'ai pris ma commande »,
-- ou le magasinier touche « Vider » au comptoir. Une boîte remise un jour précédent est considérée libre (filtre du jour, America/Toronto).
create or replace function public.panier_recupere(p_id uuid, p_code text, p_cle text) returns boolean language plpgsql security definer set search_path = public, extensions as $$
begin
  if not public.absence_carte_ok(p_code, p_cle) then return false; end if;
  update public.panier set t_recupere = now() where id = p_id and code = p_code and etat = 'remis' and lieu is not null and t_recupere is null;
  return found;
end; $$;

-- comptoir : boîtes de l'étagère encore occupées aujourd'hui
create or replace function public.panier_boites_c(p_cle text) returns table(id uuid, code text, lieu text) language plpgsql stable security definer set search_path = public as $$
begin
  if not public.magasin_cle_ok(p_cle) then return; end if;
  return query select p.id, p.code, p.lieu from public.panier p
    where p.etat = 'remis' and p.lieu in ('1', '2', '3', '4') and p.t_recupere is null
      and p.t_remis >= (date_trunc('day', now() at time zone 'America/Toronto') at time zone 'America/Toronto')
    order by p.t_remis;
end; $$;

create or replace function public.panier_vider_c(p_cle text, p_id uuid) returns boolean language plpgsql security definer set search_path = public as $$
begin
  if not public.magasin_cle_ok(p_cle) then return false; end if;
  update public.panier set t_recupere = now() where id = p_id and etat = 'remis' and t_recupere is null;
  return found;
end; $$;

revoke all on function public.panier_recupere(uuid, text, text), public.panier_boites_c(text), public.panier_vider_c(text, uuid) from public;
grant execute on function public.panier_recupere(uuid, text, text), public.panier_boites_c(text), public.panier_vider_c(text, uuid) to anon, authenticated;
grant execute on function public.panier_etat(uuid) to anon, authenticated;
