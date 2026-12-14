create function public.point_from_json(coords jsonb)
returns extensions.geography language plpgsql immutable strict set search_path = '' as $$
declare lng double precision; lat double precision;
begin
  if jsonb_typeof(coords) <> 'array' or jsonb_array_length(coords) <> 2
     or jsonb_typeof(coords->0) <> 'number' or jsonb_typeof(coords->1) <> 'number' then
    raise exception 'Indica longitud y latitud válidas.';
  end if;
  lng := (coords->>0)::double precision;
  lat := (coords->>1)::double precision;
  if not (lng between -180 and 180 and lat between -90 and 90) then
    raise exception 'Las coordenadas están fuera de rango.';
  end if;
  return extensions.st_setsrid(extensions.st_makepoint(lng, lat), 4326)::extensions.geography;
end;
$$;

create function public.point_json(point extensions.geography)
returns jsonb language sql immutable strict set search_path = '' as $$
  select jsonb_build_array(extensions.st_x(point::extensions.geometry), extensions.st_y(point::extensions.geometry));
$$;

create function public.is_open(local_id uuid, mobile boolean, zone text, at_time timestamptz default now())
returns boolean language sql stable set search_path = '' as $$
  select case when mobile then exists (
    select 1 from public.establishment_sessions s
    where s.establishment_id = local_id and s.ended_at is null and s.started_at <= at_time and s.expires_at > at_time
  ) else exists (
    select 1 from public.establishment_hours h
    cross join lateral (select at_time at time zone zone as local_time) clock
    where h.establishment_id = local_id and (
      (extract(dow from clock.local_time) = h.day and clock.local_time::time >= h.opens
        and (h.closes <= h.opens or clock.local_time::time < h.closes))
      or (h.closes <= h.opens and extract(dow from clock.local_time) = (h.day + 1) % 7 and clock.local_time::time < h.closes)
    )
  ) end;
$$;

create function public.last_session(local_id uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_strip_nulls(jsonb_build_object(
    'position', public.point_json(case when public.can_manage(local_id)
      or (s.ended_at is null and s.expires_at > now()) then s.location else e.location end),
    'startedAt', s.started_at, 'expiresAt', s.expires_at, 'endedAt', s.ended_at, 'event', s.is_event
  ))
  from public.establishment_sessions s join public.establishments e on e.id = s.establishment_id
  where s.establishment_id = local_id and s.started_at <= now()
    and (e.publication_status = 'published' or public.can_manage(local_id))
  order by s.started_at desc, s.id desc limit 1;
$$;

drop policy session_access on public.establishment_sessions;
create policy session_access on public.establishment_sessions for select to anon, authenticated
  using (public.can_manage(establishment_id) or (
    public.is_published(establishment_id) and started_at <= now() and ended_at is null and expires_at > now()
  ));

create function public.catalog_data()
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'categories', coalesce((select jsonb_agg(to_jsonb(c) order by c.name) from public.food_categories c), '[]'::jsonb),
    'types', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name) order by t.name) from public.establishment_types t), '[]'::jsonb),
    'regions', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'name', r.name, 'center', public.point_json(r.center)) order by extensions.st_y(r.center::extensions.geometry) desc) from public.regions r), '[]'::jsonb),
    'places', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'center', public.point_json(c.center), 'region', c.region_id) order by c.name) from public.communes c), '[]'::jsonb)
  );
$$;

create function public.place_data(local_id uuid, summary boolean default false)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_strip_nulls(jsonb_build_object(
    'id', e.id, 'slug', e.slug, 'name', e.name, 'description', e.description,
    'type', e.establishment_type_id, 'region', e.region_id, 'commune', e.commune_id,
    'position', public.point_json(e.location), 'timezone', e.timezone, 'address', e.address,
    'images', coalesce((select jsonb_agg(image.path order by image.created_at) from (
      select path, created_at from public.establishment_images where establishment_id = e.id
      order by created_at limit case when summary then 1 else 30 end
    ) image), '[]'::jsonb),
    'categories', coalesce((select jsonb_agg(category_id order by category_id) from public.establishment_categories where establishment_id = e.id), '[]'::jsonb),
    'hours', coalesce((select jsonb_agg(jsonb_build_object('day', day, 'opens', left(opens::text, 5), 'closes', left(closes::text, 5)) order by day, opens) from public.establishment_hours where establishment_id = e.id), '[]'::jsonb),
    'mobile', e.is_mobile, 'verified', e.is_verified, 'publication', e.publication_status,
    'phone', e.phone, 'whatsapp', e.whatsapp, 'instagram', e.instagram_url, 'website', e.website_url,
    'payments', e.payments, 'services', e.services, 'keywords', e.keywords,
    'menu', case when summary then '[]'::jsonb else coalesce((select jsonb_agg(jsonb_build_object('name', name, 'price', price) order by display_order) from public.menu_items where establishment_id = e.id), '[]'::jsonb) end,
    'promotions', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'title', title, 'description', description, 'startsAt', starts_at, 'expiresAt', expires_at) order by starts_at) from public.promotions where establishment_id = e.id and (public.can_manage(e.id) or starts_at <= now() and expires_at > now())), '[]'::jsonb),
    'reviews', case when summary then '[]'::jsonb else coalesce((select jsonb_agg(jsonb_build_object('id', id, 'author', author, 'userId', case when user_id = auth.uid() then user_id else null end, 'rating', rating, 'text', text, 'createdAt', created_at, 'hidden', hidden) order by created_at desc) from public.reviews where establishment_id = e.id), '[]'::jsonb) end,
    'rating', (select coalesce(avg(rating), 0) from public.reviews where establishment_id = e.id and not hidden),
    'session', case when e.is_mobile then public.last_session(e.id) end,
    'ownerIds', coalesce((select jsonb_agg(profile_id) from public.establishment_owners where establishment_id = e.id), '[]'::jsonb),
    'createdAt', e.created_at, 'updatedAt', e.updated_at
  )) || jsonb_build_object('minimumPrice', e.minimum_price, 'maximumPrice', e.maximum_price)
  from public.establishments e where e.id = local_id;
$$;

create function public.public_detail(local_slug text)
returns jsonb language sql stable set search_path = '' as $$
  select public.place_data(e.id) from public.establishments e where e.slug = local_slug and e.publication_status = 'published';
$$;

create function public.search_places(
  filters jsonb default '{}'::jsonb, center jsonb default null, bounds jsonb default null,
  page_offset integer default 0, page_limit integer default 24
)
returns jsonb language plpgsql stable set search_path = '' as $$
declare
  origin extensions.geography := public.point_from_json(center);
  radius_km numeric := nullif(filters->>'radius', '')::numeric;
  west double precision; south double precision; east double precision; north double precision;
  bbox extensions.geometry; bbox_extra extensions.geometry;
  order_mode text := filters->>'sort';
  terms text := extensions.unaccent(lower(left(coalesce(filters->>'query', ''), 150)));
begin
  if bounds is not null then
    if jsonb_typeof(bounds) <> 'array' or jsonb_array_length(bounds) <> 4 then
      raise exception 'El área visible no es válida.';
    end if;
    west := (bounds->>0)::double precision; south := (bounds->>1)::double precision;
    east := (bounds->>2)::double precision; north := (bounds->>3)::double precision;
    if not coalesce(west between -180 and 180 and east between -180 and 180
      and south between -90 and 90 and north between -90 and 90 and south <= north, false) then
      raise exception 'El área visible no es válida.';
    end if;
    bbox := extensions.st_makeenvelope(west, south, case when west <= east then east else 180 end, north, 4326);
    if west > east then bbox_extra := extensions.st_makeenvelope(-180, south, east, north, 4326); end if;
  end if;
  if radius_km is not null and not (radius_km > 0 and radius_km <= 200) then raise exception 'Distancia fuera de rango.'; end if;
  return (
    with positions as (
      select e.id, s.location
      from public.establishment_sessions s join public.establishments e on e.id = s.establishment_id
      where e.publication_status = 'published' and e.is_mobile and s.ended_at is null and s.started_at <= now() and s.expires_at > now()
        and (origin is null or radius_km is null or extensions.st_dwithin(s.location, origin, radius_km * 1000))
        and (bbox is null or extensions.st_intersects(s.location::extensions.geometry, bbox) or extensions.st_intersects(s.location::extensions.geometry, bbox_extra))
      union all
      select e.id, e.location from public.establishments e
      where e.publication_status = 'published'
        and (not e.is_mobile or not exists (
          select 1 from public.establishment_sessions s where s.establishment_id = e.id
          and s.ended_at is null and s.started_at <= now() and s.expires_at > now()
        ))
        and (origin is null or radius_km is null or extensions.st_dwithin(e.location, origin, radius_km * 1000))
        and (bbox is null or extensions.st_intersects(e.location::extensions.geometry, bbox) or extensions.st_intersects(e.location::extensions.geometry, bbox_extra))
    ), matching as materialized (
      select e.id, e.slug, e.created_at, e.minimum_price, rating.value as rating,
        extensions.st_distance(p.location, origin) / 1000 as distance
      from positions p
      join public.establishments e on e.id = p.id
      join public.establishment_types t on t.id = e.establishment_type_id
      join public.communes c on c.id = e.commune_id
      join public.regions r on r.id = e.region_id
      cross join lateral (
        select coalesce(array_agg(ec.category_id), '{}') as ids, coalesce(string_agg(fc.name, ' '), '') as names
        from public.establishment_categories ec join public.food_categories fc on fc.id = ec.category_id where ec.establishment_id = e.id
      ) categories
      cross join lateral (
        select coalesce(avg(reviews.rating), 0) as value from public.reviews where establishment_id = e.id and not hidden
      ) rating
      where (coalesce(filters->>'category', '') = '' or filters->>'category' = any(categories.ids))
        and (coalesce(filters->>'diet', '') = '' or filters->>'diet' = any(categories.ids))
        and (coalesce(filters->>'type', '') = '' or e.establishment_type_id = filters->>'type')
        and (coalesce(filters->>'region', '') = '' or e.region_id = filters->>'region')
        and (coalesce(filters->>'commune', '') = '' or e.commune_id = filters->>'commune')
        and (coalesce(filters->>'payment', '') = '' or filters->>'payment' = any(e.payments))
        and (coalesce(filters->>'service', '') = '' or filters->>'service' = any(e.services))
        and (filters->>'budget' is null or e.minimum_price <= (filters->>'budget')::numeric)
        and (filters->>'minimumRating' is null or rating.value >= (filters->>'minimumRating')::numeric)
        and (coalesce((filters->>'open')::boolean, false) = false or public.is_open(e.id, e.is_mobile, e.timezone))
        and (coalesce((filters->>'promotion')::boolean, false) = false or exists (
          select 1 from public.promotions pr where pr.establishment_id = e.id and pr.starts_at <= now() and pr.expires_at > now()
        ))
        and not exists (
          select 1 from regexp_split_to_table(btrim(terms), '\s+') term
          where position(term in extensions.unaccent(lower(concat_ws(' ', e.name, e.description, e.address, t.name, c.name, r.name, categories.names, array_to_string(e.keywords, ' '))))) = 0
        )
    ), ordered as (
      select m.*, row_number() over (order by
        case when order_mode = 'recent' then created_at end desc nulls last,
        case when order_mode = 'price-asc' then minimum_price end asc nulls last,
        case when order_mode = 'price-desc' then minimum_price end desc nulls last,
        case when order_mode is null or order_mode = 'near' then distance end asc nulls last,
        case when order_mode is null or order_mode in ('rating', 'near') then rating end desc nulls last,
        slug) as seq
      from matching m
    ), page as (
      select * from ordered order by seq offset greatest(0, coalesce(page_offset, 0))
      limit greatest(1, least(coalesce(page_limit, 24), 100))
    )
    select jsonb_build_object(
      'total', (select count(*) from matching),
      'items', coalesce(jsonb_agg(public.place_data(page.id, true) || jsonb_strip_nulls(jsonb_build_object('distance', page.distance)) order by page.seq), '[]'::jsonb)
    ) from page
  );
end;
$$;

create function public.places_in_radius(center jsonb, km numeric, filters jsonb default '{}'::jsonb, page_offset integer default 0, page_limit integer default 24)
returns jsonb language sql stable set search_path = '' as $$
  select public.search_places(filters || jsonb_build_object('radius', km), center, null, page_offset, page_limit);
$$;
create function public.places_in_bounds(bounds jsonb, filters jsonb default '{}'::jsonb, center jsonb default null, page_offset integer default 0, page_limit integer default 24)
returns jsonb language sql stable set search_path = '' as $$
  select public.search_places(filters, center, bounds, page_offset, page_limit);
$$;

create function public.favorite_places(page_offset integer default 0)
returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(public.place_data(page.id) order by page.saved_at desc, page.id), '[]'::jsonb)
  from (
    select e.id, f.created_at as saved_at from public.favorites f join public.establishments e on e.id = f.establishment_id
    where f.user_id = auth.uid() and e.publication_status = 'published'
    order by f.created_at desc, e.id offset greatest(page_offset, 0) limit 25
  ) page;
$$;

create function public.managed_places(page_offset integer default 0)
returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(public.place_data(page.id) order by page.name, page.id), '[]'::jsonb)
  from (select e.id, e.name from public.establishments e where public.can_manage(e.id)
    order by e.name, e.id offset greatest(page_offset, 0) limit 25) page;
$$;

revoke all on function public.favorite_places(integer), public.managed_places(integer) from public, anon;
grant execute on function public.favorite_places(integer), public.managed_places(integer) to authenticated;
