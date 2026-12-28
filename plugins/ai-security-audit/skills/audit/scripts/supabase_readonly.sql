-- Read-only checks for a Supabase/Postgres project you own. Changes nothing.
-- Run each block in the SQL editor of the PRODUCTION project: repo migrations can differ from live state.
-- Replace 'public' if other schemas are exposed through the Data API.

-- 1. Tables without RLS. Expect zero rows, unless an exposed table is meant to be fully public.
select n.nspname as schema, c.relname as table_name, c.relrowsecurity as rls_enabled
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where c.relkind in ('r','p') and n.nspname = 'public' and not c.relrowsecurity;

-- 2. All policies. Read each one: always-true, missing with_check, user_metadata, role {public} or {anon}.
select tablename, policyname, cmd, permissive, roles, qual, with_check
from pg_policies where schemaname in ('public','storage')
order by (coalesce(qual,'') = 'true' or coalesce(with_check,'') = 'true') desc, tablename, cmd;

-- 3. RLS on but no policy: closed to clients. Safe, though the app may be using an elevated key to get around it.
select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind in ('r','p') and c.relrowsecurity
  and not exists (select 1 from pg_policy p where p.polrelid = c.oid);

-- 4. What the client roles may do.
select grantee, table_name, string_agg(privilege_type, ', ' order by privilege_type) as privileges
from information_schema.role_table_grants
where table_schema = 'public' and grantee in ('anon','authenticated') group by 1, 2 order by 2, 1;

-- 5. SECURITY DEFINER functions, who can call them, and whether search_path is fixed.
select p.oid::regprocedure as function, p.proconfig as settings,
       has_function_privilege('anon', p.oid, 'execute') as anon_can_call,
       has_function_privilege('authenticated', p.oid, 'execute') as authenticated_can_call
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.prosecdef;

-- 6. Views that run with the owner's rights and may bypass RLS.
select c.relname as view_name, c.reloptions from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'v'
  and not coalesce(c.reloptions::text ~* 'security_invoker=(true|on|1)', false);

-- 7. Public storage buckets.
select id, name, public, file_size_limit, allowed_mime_types from storage.buckets where public;
