-- Bootstrap only the interfaces normally provided by Supabase.
create role anon nologin;
create role authenticated nologin;
create schema auth;
create schema storage;
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid;
$$;
create table auth.users (
  id uuid primary key, email text, email_confirmed_at timestamptz, raw_user_meta_data jsonb
);
create table storage.buckets (
  id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]
);
create table storage.objects (
  id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets, name text
);
alter table storage.objects enable row level security;
grant usage on schema auth, storage to anon, authenticated;
grant select on storage.objects to anon, authenticated;
grant insert, delete on storage.objects to authenticated;
