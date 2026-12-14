create schema if not exists extensions;
create extension if not exists postgis with schema extensions;
create extension if not exists unaccent with schema extensions;
grant usage on schema extensions to anon, authenticated;

create function public.clean_text(value text, minimum integer, maximum integer)
returns boolean language sql immutable strict set search_path = '' as $$
  select char_length(btrim(value)) between minimum and maximum and value !~ '[<>]';
$$;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null check (public.clean_text(name, 2, 80)),
  role text not null default 'usuario' check (role in ('usuario', 'propietario', 'administrador')),
  created_at timestamptz not null default now()
);
create table public.regions (
  id text primary key, name text not null, center extensions.geography(Point, 4326) not null
);
create table public.communes (
  id text primary key, region_id text not null references public.regions,
  name text not null, center extensions.geography(Point, 4326) not null,
  unique (id, region_id)
);
create table public.establishment_types (
  id text primary key, name text not null unique, is_mobile boolean not null default false
);
create table public.food_categories (
  id text primary key check (id ~ '^[a-z0-9]+(-[a-z0-9]+)*$'), name text not null unique check (public.clean_text(name, 2, 80))
);
create table public.establishments (
  id uuid primary key default gen_random_uuid(),
  name text not null check (public.clean_text(name, 3, 100)),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  description text not null default '' check (public.clean_text(description, 0, 1200)),
  establishment_type_id text not null references public.establishment_types,
  region_id text not null references public.regions,
  commune_id text not null,
  address text not null default '' check (public.clean_text(address, 0, 180)),
  location extensions.geography(Point, 4326) not null,
  minimum_price integer check (minimum_price between 0 and 1000000),
  maximum_price integer check (maximum_price between 0 and 1000000 and (minimum_price is null or maximum_price >= minimum_price)),
  phone text not null default '' check (phone ~ '^(\+?[0-9 ()-]{7,20})?$'),
  whatsapp text not null default '' check (whatsapp ~ '^(\+?[0-9 ()-]{7,20})?$'),
  instagram_url text not null default '' check (instagram_url = '' or instagram_url ~ '^https://[^\s<>]{1,292}$'),
  website_url text not null default '' check (website_url = '' or website_url ~ '^https://[^\s<>]{1,292}$'),
  is_mobile boolean not null default false,
  is_verified boolean not null default false,
  publication_status text not null default 'pending' check (publication_status in ('published', 'pending', 'disabled')),
  timezone text not null default 'America/Santiago' check (timezone in ('America/Santiago', 'America/Coyhaique', 'America/Punta_Arenas', 'Pacific/Easter')),
  payments text[] not null default '{}' check (payments <@ array['Efectivo', 'Débito', 'Crédito', 'Transferencia']),
  services text[] not null default '{}' check (services <@ array['Consumo en local', 'Retiro']),
  keywords text[] not null default '{}',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  foreign key (commune_id, region_id) references public.communes (id, region_id)
);
create table public.establishment_categories (
  establishment_id uuid not null references public.establishments on delete cascade,
  category_id text not null references public.food_categories,
  primary key (establishment_id, category_id)
);
create table public.establishment_hours (
  id uuid primary key default gen_random_uuid(),
  establishment_id uuid not null references public.establishments on delete cascade,
  day smallint not null check (day between 0 and 6),
  opens time not null, closes time not null,
  unique (establishment_id, day, opens, closes)
);
create table public.establishment_images (
  id uuid primary key default gen_random_uuid(),
  establishment_id uuid not null references public.establishments on delete cascade,
  path text not null unique check (char_length(path) <= 250), created_at timestamptz not null default now()
);
create table public.establishment_owners (
  establishment_id uuid not null references public.establishments on delete cascade,
  profile_id uuid not null references public.profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (establishment_id, profile_id)
);
create table public.establishment_sessions (
  id uuid primary key default gen_random_uuid(),
  establishment_id uuid not null references public.establishments on delete cascade,
  location extensions.geography(Point, 4326) not null,
  started_at timestamptz not null default now(),
  expires_at timestamptz not null, ended_at timestamptz,
  created_by uuid references public.profiles on delete set null,
  is_event boolean not null default false,
  check (expires_at > started_at and expires_at <= started_at + interval '24 hours'),
  check (ended_at is null or ended_at >= started_at)
);
create table public.menu_items (
  id uuid primary key default gen_random_uuid(),
  establishment_id uuid not null references public.establishments on delete cascade,
  name text not null check (public.clean_text(name, 2, 100)),
  price integer not null check (price between 0 and 1000000),
  display_order integer not null default 0
);
create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  establishment_id uuid not null references public.establishments on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  author text not null check (public.clean_text(author, 2, 80)),
  rating smallint not null check (rating between 1 and 5),
  text text not null check (public.clean_text(text, 5, 1000)),
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, establishment_id)
);
create table public.favorites (
  user_id uuid not null references public.profiles on delete cascade,
  establishment_id uuid not null references public.establishments on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, establishment_id)
);
create table public.promotions (
  id uuid primary key default gen_random_uuid(),
  establishment_id uuid not null references public.establishments on delete cascade,
  title text not null check (public.clean_text(title, 3, 100)),
  description text not null check (public.clean_text(description, 5, 500)),
  starts_at timestamptz not null, expires_at timestamptz not null check (expires_at > starts_at)
);
create table public.establishment_suggestions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  name text not null check (public.clean_text(name, 3, 100)),
  description text not null check (public.clean_text(description, 10, 1200)),
  type_id text not null references public.establishment_types,
  region_id text not null references public.regions,
  commune_id text not null,
  category_ids text[] not null check (cardinality(category_ids) between 1 and 18),
  address text not null check (public.clean_text(address, 0, 180)),
  location extensions.geography(Point, 4326) not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  foreign key (commune_id, region_id) references public.communes (id, region_id)
);
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  establishment_id uuid not null references public.establishments on delete cascade,
  reason text not null check (public.clean_text(reason, 8, 700)),
  status text not null default 'pending' check (status in ('pending', 'resolved')),
  created_at timestamptz not null default now()
);
create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles on delete set null,
  action text not null, created_at timestamptz not null default now()
);

create index establishments_location_idx on public.establishments using gist(location);
create index establishments_location_geometry_idx on public.establishments using gist((location::extensions.geometry));
create index establishments_catalog_idx on public.establishments(publication_status, region_id, commune_id, establishment_type_id);
create index sessions_location_idx on public.establishment_sessions using gist(location);
create index sessions_location_geometry_idx on public.establishment_sessions using gist((location::extensions.geometry));
create unique index sessions_one_unended_idx on public.establishment_sessions(establishment_id) where ended_at is null;
create index sessions_latest_idx on public.establishment_sessions(establishment_id, started_at desc);
create index establishment_categories_category_idx on public.establishment_categories(category_id, establishment_id);
create index establishment_images_local_idx on public.establishment_images(establishment_id);
create index menu_items_local_idx on public.menu_items(establishment_id);
create index reviews_local_idx on public.reviews(establishment_id, hidden);
create index reviews_frequency_idx on public.reviews(user_id, created_at desc);
create index promotions_local_idx on public.promotions(establishment_id, expires_at);
create index suggestions_frequency_idx on public.establishment_suggestions(user_id, created_at desc);
create index reports_frequency_idx on public.reports(user_id, created_at desc);
create unique index reports_one_pending_idx on public.reports(user_id, establishment_id) where status = 'pending';

create function public.create_profile() returns trigger language plpgsql security definer set search_path = '' as $$
declare display_name text := left(btrim(coalesce(new.raw_user_meta_data->>'name', '')), 80);
begin
  if not public.clean_text(display_name, 2, 80) then display_name := 'Persona de LaPicá'; end if;
  insert into public.profiles (id, name) values (new.id, display_name);
  return new;
end;
$$;
create trigger create_lapica_profile after insert on auth.users for each row execute function public.create_profile();
revoke all on function public.create_profile() from public, anon, authenticated;

create function public.is_admin() returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.profiles where id = auth.uid() and role = 'administrador');
$$;
create function public.can_manage(local_id uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_admin() or exists (
    select 1 from public.establishment_owners o join public.profiles p on p.id = o.profile_id
    where o.establishment_id = local_id and p.id = auth.uid() and p.role = 'propietario'
  );
$$;
create function public.is_published(local_id uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.establishments where id = local_id and publication_status = 'published');
$$;

do $$
declare table_name text;
begin
  foreach table_name in array array[
    'profiles','regions','communes','establishments','establishment_types','food_categories',
    'establishment_categories','establishment_hours','establishment_images','establishment_owners',
    'establishment_sessions','menu_items','reviews','favorites','promotions','establishment_suggestions','reports','audit_logs'
  ] loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format('revoke all on table public.%I from public, anon, authenticated', table_name);
    execute format('grant select on table public.%I to anon, authenticated', table_name);
  end loop;
  foreach table_name in array array['regions','communes','establishment_types','food_categories'] loop
    execute format('create policy public_catalog on public.%I for select to anon, authenticated using (true)', table_name);
  end loop;
  foreach table_name in array array['establishment_categories','establishment_hours','establishment_images','menu_items','promotions'] loop
    execute format('create policy public_or_manager on public.%I for select to anon, authenticated using (public.is_published(establishment_id) or public.can_manage(establishment_id))', table_name);
  end loop;
end;
$$;

create policy published_or_managed on public.establishments for select to anon, authenticated
  using (publication_status = 'published' or public.can_manage(id));
create policy session_access on public.establishment_sessions for select to anon, authenticated
  using (public.can_manage(establishment_id) or (
    public.is_published(establishment_id) and started_at <= now()
    and (ended_at is null and expires_at > now() or started_at > now() - interval '7 days')
  ));
create policy own_profile on public.profiles for select to authenticated using (id = auth.uid() or public.is_admin());
create policy own_name on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
grant update (name) on public.profiles to authenticated;
create policy own_ownership on public.establishment_owners for select to authenticated using (profile_id = auth.uid() or public.is_admin());
create policy review_access on public.reviews for select to anon, authenticated
  using (public.is_admin() or not hidden and (public.is_published(establishment_id) or public.can_manage(establishment_id)));
create policy own_favorites on public.favorites for select to authenticated using (user_id = auth.uid());
create policy add_favorite on public.favorites for insert to authenticated with check (user_id = auth.uid() and public.is_published(establishment_id));
create policy remove_favorite on public.favorites for delete to authenticated using (user_id = auth.uid());
grant insert, delete on public.favorites to authenticated;
create policy own_suggestions on public.establishment_suggestions for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy own_reports on public.reports for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy admin_log on public.audit_logs for select to authenticated using (public.is_admin());

revoke all on function public.is_admin(), public.can_manage(uuid), public.is_published(uuid) from public;
grant execute on function public.is_admin(), public.can_manage(uuid), public.is_published(uuid) to anon, authenticated;
