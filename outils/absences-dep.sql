-- 4 déc. 2026 (Jeremy : « on garde les absences tout le DEP ») : conservation des absences 1 an -> 2 ans (durée du DEP + marge).
-- À exécuter UNE fois dans Supabase (SQL Editor). Change seulement le délai d'effacement dans les fonctions qui le contiennent.
do $$ declare f record; d text; n int := 0; begin
  for f in select p.oid, pg_get_functiondef(p.oid) def from pg_proc p join pg_namespace s on s.oid = p.pronamespace
           where s.nspname = 'public' and pg_get_functiondef(p.oid) ~ 'delete from public\.absence where t < now\(\) - interval ''1 year''' loop
    d := replace(f.def, 'delete from public.absence where t < now() - interval ''1 year''', 'delete from public.absence where t < now() - interval ''2 years''');
    execute d; n := n + 1; end loop;
  raise notice 'fonctions modifiées : %', n; end $$;
select string_agg(p.proname, ', ') as fonctions_2_ans from pg_proc p join pg_namespace s on s.oid = p.pronamespace
  where s.nspname = 'public' and pg_get_functiondef(p.oid) like '%interval ''2 years''%';
-- Dossier de l'élève : jusqu'à 400 absences lues (avant : 100), pour couvrir tout le DEP.
do $$ declare f record; begin
  for f in select p.oid, pg_get_functiondef(p.oid) def from pg_proc p join pg_namespace s on s.oid = p.pronamespace
           where s.nspname = 'public' and p.proname = 'absence_prof_eleve' loop
    execute replace(f.def, 'order by du desc, t desc limit 100', 'order by du desc, t desc limit 400'); end loop; end $$;
