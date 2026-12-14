alter table public.establishments add column business_until timestamptz;

create function public.has_business_plan(local_id uuid) returns boolean
language sql stable set search_path = '' as $$
  select exists (select 1 from public.establishments where id = local_id and business_until > now());
$$;

create function public.account_plan() returns text language sql stable set search_path = '' as $$
  select case when exists (
    select 1 from public.establishment_owners where profile_id = auth.uid()
      and public.has_business_plan(establishment_id)
  ) then 'premium' else 'gratis' end;
$$;
revoke all on function public.account_plan() from public, anon;
grant execute on function public.account_plan() to authenticated;

-- Public clients read contacts through the plan-aware function instead of raw columns.
revoke select on public.establishments from anon, authenticated;
grant select (id, name, slug, description, establishment_type_id, region_id, commune_id, address, location,
  minimum_price, maximum_price, is_mobile, is_verified, publication_status, timezone, payments, services,
  keywords, created_at, updated_at, business_until) on public.establishments to anon, authenticated;

create function public.business_contact(local_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select jsonb_build_object('phone', phone, 'whatsapp', whatsapp, 'instagram', instagram_url, 'website', website_url)
    from public.establishments
    where id = local_id and business_until > now()
      and (publication_status = 'published' or public.can_manage(local_id))
  ), '{"phone":"","whatsapp":"","instagram":"","website":""}'::jsonb);
$$;

drop policy public_or_manager on public.establishment_hours;
create policy business_hours on public.establishment_hours for select to anon, authenticated using (
  public.has_business_plan(establishment_id) and (public.is_published(establishment_id) or public.can_manage(establishment_id))
);
drop policy public_or_manager on public.establishment_images;
create policy business_images on public.establishment_images for select to anon, authenticated using (
  public.has_business_plan(establishment_id) and (public.is_published(establishment_id) or public.can_manage(establishment_id))
);
drop policy public_or_manager on public.promotions;
create policy business_promotions on public.promotions for select to anon, authenticated using (
  public.has_business_plan(establishment_id) and (public.is_published(establishment_id) or public.can_manage(establishment_id))
);

alter policy lapica_image_read on storage.objects using (
  bucket_id = 'establishment-images' and public.has_business_plan(public.image_establishment(name))
  and (public.can_manage(public.image_establishment(name)) or exists (
    select 1 from public.establishment_images i
    where i.path = storage.objects.name and public.is_published(i.establishment_id)
  ))
);
alter policy lapica_image_upload on storage.objects with check (
  bucket_id = 'establishment-images' and public.has_business_plan(public.image_establishment(name))
  and public.can_manage(public.image_establishment(name))
);

create function public.require_business_content() returns trigger
language plpgsql set search_path = '' as $$
begin
  perform 1 from public.establishments where id = new.establishment_id and business_until > now() for share;
  if not found then
    raise exception 'Este contenido requiere el Plan Negocio.' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger require_business_image before insert or update on public.establishment_images
  for each row execute function public.require_business_content();
create trigger require_business_promotion before insert or update on public.promotions
  for each row execute function public.require_business_content();

create or replace function public.place_data(local_id uuid, summary boolean default false)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_strip_nulls(jsonb_build_object(
    'id', e.id, 'slug', e.slug, 'name', e.name, 'description', e.description,
    'type', e.establishment_type_id, 'region', e.region_id, 'commune', e.commune_id,
    'position', public.point_json(e.location), 'timezone', e.timezone, 'address', e.address, 'businessUntil', e.business_until,
    'images', coalesce((select jsonb_agg(image.path order by image.created_at) from (
      select path, created_at from public.establishment_images where establishment_id = e.id
      order by created_at limit case when summary then 1 else 30 end
    ) image), '[]'::jsonb),
    'categories', coalesce((select jsonb_agg(category_id order by category_id) from public.establishment_categories where establishment_id = e.id), '[]'::jsonb),
    'hours', coalesce((select jsonb_agg(jsonb_build_object('day', day, 'opens', left(opens::text, 5), 'closes', left(closes::text, 5)) order by day, opens) from public.establishment_hours where establishment_id = e.id), '[]'::jsonb),
    'mobile', e.is_mobile, 'verified', e.is_verified, 'publication', e.publication_status,
    'payments', e.payments, 'services', e.services, 'keywords', e.keywords,
    'menu', case when summary then '[]'::jsonb else coalesce((select jsonb_agg(jsonb_build_object('name', name, 'price', price) order by display_order) from public.menu_items where establishment_id = e.id), '[]'::jsonb) end,
    'promotions', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'title', title, 'description', description, 'startsAt', starts_at, 'expiresAt', expires_at) order by starts_at) from public.promotions where establishment_id = e.id and (public.can_manage(e.id) or starts_at <= now() and expires_at > now())), '[]'::jsonb),
    'reviews', case when summary then '[]'::jsonb else coalesce((select jsonb_agg(jsonb_build_object('id', id, 'author', author, 'userId', case when user_id = auth.uid() then user_id else null end, 'rating', rating, 'text', text, 'createdAt', created_at, 'hidden', hidden) order by created_at desc) from public.reviews where establishment_id = e.id), '[]'::jsonb) end,
    'rating', (select coalesce(avg(rating), 0) from public.reviews where establishment_id = e.id and not hidden),
    'session', case when e.is_mobile then public.last_session(e.id) end,
    'ownerIds', coalesce((select jsonb_agg(profile_id) from public.establishment_owners where establishment_id = e.id), '[]'::jsonb),
    'createdAt', e.created_at, 'updatedAt', e.updated_at
  )) || jsonb_build_object('minimumPrice', e.minimum_price, 'maximumPrice', e.maximum_price) || public.business_contact(e.id)
  from public.establishments e where e.id = local_id;
$$;

create or replace function public.update_place(local_id uuid, payload jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  target uuid := coalesce(local_id, gen_random_uuid());
  ids text[]; mobile boolean; coords extensions.geography; premium boolean;
  business_payments text[]; business_services text[];
begin
  if local_id is null then perform public.require_admin(); else perform public.require_manager(target); end if;
  if jsonb_typeof(payload->'hours') is distinct from 'array' or jsonb_typeof(payload->'menu') is distinct from 'array'
    or jsonb_array_length(payload->'hours') > 35 or jsonb_array_length(payload->'menu') > 50 then
    raise exception 'Los horarios o el menú no son válidos.';
  end if;
  ids := public.category_ids(payload->'categories');
  coords := public.point_from_json(payload->'position');
  select is_mobile into strict mobile from public.establishment_types where id = payload->>'type';
  business_payments := array(select distinct value from jsonb_array_elements_text(payload->'payments'));
  business_services := array(select distinct value from jsonb_array_elements_text(payload->'services'));
  if local_id is null then
    insert into public.establishments (id, name, slug, establishment_type_id, region_id, commune_id, location, publication_status)
    values (target, btrim(payload->>'name'), public.slug_for(payload->>'name', target), payload->>'type', payload->>'region', payload->>'commune', coords, 'published');
  end if;
  select coalesce(business_until > now(), false) into strict premium
  from public.establishments where id = target for update;
  if not premium and (
    jsonb_array_length(payload->'hours') > 0 or
    exists (select 1 from unnest(array['phone', 'whatsapp', 'instagram', 'website']) as contact(field)
      where btrim(coalesce(payload->>field, '')) <> '')
  ) then
    raise exception 'Los horarios y el contacto requieren el Plan Negocio.' using errcode = '42501';
  end if;
  update public.establishments set
    name = btrim(payload->>'name'), description = btrim(payload->>'description'), establishment_type_id = payload->>'type',
    region_id = payload->>'region', commune_id = payload->>'commune', address = btrim(coalesce(payload->>'address', '')), location = coords,
    minimum_price = (payload->>'minimumPrice')::integer, maximum_price = (payload->>'maximumPrice')::integer,
    timezone = payload->>'timezone', payments = business_payments, services = business_services, is_mobile = mobile, updated_at = now()
  where id = target;
  if premium then
    update public.establishments set
      phone = btrim(coalesce(payload->>'phone', '')), whatsapp = btrim(coalesce(payload->>'whatsapp', '')),
      instagram_url = btrim(coalesce(payload->>'instagram', '')), website_url = btrim(coalesce(payload->>'website', ''))
    where id = target;
    delete from public.establishment_hours where establishment_id = target;
    insert into public.establishment_hours (establishment_id, day, opens, closes)
      select distinct target, h.day, h.opens, h.closes from jsonb_to_recordset(payload->'hours') h(day smallint, opens time, closes time);
  end if;
  if not mobile then
    update public.establishment_sessions set ended_at = greatest(now(), started_at) where establishment_id = target and ended_at is null;
  end if;
  delete from public.establishment_categories where establishment_id = target;
  insert into public.establishment_categories select target, unnest(ids);
  delete from public.menu_items where establishment_id = target;
  insert into public.menu_items (establishment_id, name, price, display_order)
    select target, btrim(entry->>'name'), (entry->>'price')::integer, ordering::integer
    from jsonb_array_elements(payload->'menu') with ordinality as products(entry, ordering);
  perform public.log_admin(case when local_id is null then 'Local creado' else 'Local editado' end);
  return target;
end;
$$;
