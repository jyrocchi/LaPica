create function public.require_user() returns uuid language plpgsql stable set search_path = '' as $$
begin
  if auth.uid() is null or not exists(select 1 from public.profiles where id = auth.uid()) then
    raise exception 'Inicia sesión para continuar.' using errcode = '42501';
  end if;
  return auth.uid();
end;
$$;
create function public.require_admin() returns void language plpgsql stable set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Se requiere permiso de administración.' using errcode = '42501'; end if;
end;
$$;
create function public.require_manager(local_id uuid) returns void language plpgsql stable set search_path = '' as $$
begin
  if not public.can_manage(local_id) then raise exception 'No puedes gestionar este local.' using errcode = '42501'; end if;
end;
$$;
create function public.log_admin(action_name text) returns void language sql set search_path = '' as $$
  insert into public.audit_logs(actor_id, action) select auth.uid(), action_name where public.is_admin();
$$;
create function public.category_ids(payload jsonb) returns text[] language plpgsql stable set search_path = '' as $$
declare ids text[];
begin
  select array_agg(distinct value) into ids from jsonb_array_elements_text(payload);
  if ids is null or cardinality(ids) not between 1 and 18
      or exists (select 1 from unnest(ids) category where not exists (select 1 from public.food_categories where id = category)) then
    raise exception 'Elige categorías válidas.';
  end if;
  return ids;
end;
$$;
create function public.slug_for(value text, id uuid) returns text language sql stable set search_path = '' as $$
  select coalesce(nullif(trim(both '-' from regexp_replace(extensions.unaccent(lower(value)), '[^a-z0-9]+', '-', 'g')), ''), 'local') || '-' || left(id::text, 8);
$$;

create function public.submit_suggestion(payload jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare author_id uuid := public.require_user();
begin
  perform pg_advisory_xact_lock(hashtextextended('suggest:' || author_id::text, 0));
  if (select count(*) from public.establishment_suggestions where user_id = author_id and created_at > now() - interval '1 hour') >= 3 then
    raise exception 'Alcanzaste el límite de sugerencias. Intenta en una hora.';
  end if;
  insert into public.establishment_suggestions (user_id, name, description, type_id, region_id, commune_id, category_ids, address, location)
  values (author_id, btrim(payload->>'name'), btrim(payload->>'description'), payload->>'type', payload->>'region',
    payload->>'commune', public.category_ids(payload->'categories'), btrim(coalesce(payload->>'address', '')), public.point_from_json(payload->'position'));
end;
$$;

create function public.submit_review(local_id uuid, score smallint, body text) returns void language plpgsql security definer set search_path = '' as $$
declare author_id uuid := public.require_user();
begin
  if not public.is_published(local_id) then raise exception 'Este local no está publicado.'; end if;
  perform pg_advisory_xact_lock(hashtextextended('review:' || author_id::text, 0));
  if (select count(*) from public.reviews where user_id = author_id and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'Alcanzaste el límite de reseñas. Intenta en una hora.';
  end if;
  insert into public.reviews (establishment_id, user_id, author, rating, text)
  select local_id, p.id, p.name, score, btrim(body) from public.profiles p where p.id = author_id;
exception when unique_violation then
  raise exception 'Ya publicaste una reseña de este local.';
end;
$$;

create function public.submit_report(local_id uuid, body text) returns void language plpgsql security definer set search_path = '' as $$
declare author_id uuid := public.require_user();
begin
  if not public.is_published(local_id) then raise exception 'Este local no está publicado.'; end if;
  perform pg_advisory_xact_lock(hashtextextended('report:' || author_id::text, 0));
  if (select count(*) from public.reports where user_id = author_id and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'Alcanzaste el límite de reportes. Intenta en una hora.';
  end if;
  insert into public.reports(user_id, establishment_id, reason) values (author_id, local_id, btrim(body));
exception when unique_violation then
  raise exception 'Ya tienes un reporte pendiente para este local.';
end;
$$;

create function public.update_place(local_id uuid, payload jsonb) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  target uuid := coalesce(local_id, gen_random_uuid());
  ids text[]; mobile boolean; coords extensions.geography;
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
  update public.establishments set
    name = btrim(payload->>'name'), description = btrim(payload->>'description'), establishment_type_id = payload->>'type',
    region_id = payload->>'region', commune_id = payload->>'commune', address = btrim(coalesce(payload->>'address', '')), location = coords,
    minimum_price = (payload->>'minimumPrice')::integer, maximum_price = (payload->>'maximumPrice')::integer,
    phone = btrim(coalesce(payload->>'phone', '')), whatsapp = btrim(coalesce(payload->>'whatsapp', '')),
    instagram_url = btrim(coalesce(payload->>'instagram', '')), website_url = btrim(coalesce(payload->>'website', '')),
    timezone = payload->>'timezone', payments = business_payments, services = business_services, is_mobile = mobile, updated_at = now()
  where id = target;
  if not found then raise exception 'No se encontró el local.'; end if;
  if not mobile then
    update public.establishment_sessions set ended_at = greatest(now(), started_at) where establishment_id = target and ended_at is null;
  end if;
  delete from public.establishment_categories where establishment_id = target;
  insert into public.establishment_categories select target, unnest(ids);
  delete from public.establishment_hours where establishment_id = target;
  insert into public.establishment_hours (establishment_id, day, opens, closes)
    select distinct target, h.day, h.opens, h.closes from jsonb_to_recordset(payload->'hours') h(day smallint, opens time, closes time);
  delete from public.menu_items where establishment_id = target;
  insert into public.menu_items (establishment_id, name, price, display_order)
    select target, btrim(entry->>'name'), (entry->>'price')::integer, ordering::integer
    from jsonb_array_elements(payload->'menu') with ordinality as products(entry, ordering);
  perform public.log_admin(case when local_id is null then 'Local creado' else 'Local editado' end);
  return target;
end;
$$;

create function public.set_session(local_id uuid, payload jsonb default null) returns void language plpgsql security definer set search_path = '' as $$
declare
  author_id uuid := public.require_user();
  mobile boolean; ending timestamptz; started timestamptz;
begin
  perform public.require_manager(local_id);
  select is_mobile into mobile from public.establishments where id = local_id for update;
  if mobile is distinct from true then raise exception 'Solo los locales móviles pueden publicar jornadas.'; end if;
  started := clock_timestamp();
  if payload is not null then
    ending := (payload->>'expiresAt')::timestamptz;
    if ending is null or ending <= started or ending > started + interval '24 hours' then
      raise exception 'La jornada debe durar hasta 24 horas.';
    end if;
  end if;
  update public.establishment_sessions set ended_at = greatest(started, started_at) where establishment_id = local_id and ended_at is null;
  if payload is not null then
    insert into public.establishment_sessions(establishment_id, location, started_at, expires_at, created_by, is_event)
    values (local_id, public.point_from_json(payload->'position'), started, ending, author_id, coalesce((payload->>'event')::boolean, false));
  end if;
  update public.establishments set updated_at = started where id = local_id;
end;
$$;

create function public.save_promotion(local_id uuid, payload jsonb) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_manager(local_id);
  perform 1 from public.establishments where id = local_id for update;
  if (select count(*) from public.promotions where establishment_id = local_id) >= 50 and
      not exists(select 1 from public.promotions where establishment_id = local_id and id = (payload->>'id')::uuid) then
    raise exception 'Este local alcanzó el límite de promociones.';
  end if;
  insert into public.promotions as p(id, establishment_id, title, description, starts_at, expires_at)
  values ((payload->>'id')::uuid, local_id, btrim(payload->>'title'), btrim(payload->>'description'),
    (payload->>'startsAt')::timestamptz, (payload->>'expiresAt')::timestamptz)
  on conflict (id) do update set title = excluded.title, description = excluded.description, starts_at = excluded.starts_at, expires_at = excluded.expires_at
    where p.establishment_id = local_id;
  if not found then raise exception 'La promoción no pertenece a este local.'; end if;
  update public.establishments set updated_at = now() where id = local_id;
end;
$$;
create function public.remove_promotion(local_id uuid, promotion_id uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_manager(local_id);
  delete from public.promotions where establishment_id = local_id and id = promotion_id;
  update public.establishments set updated_at = now() where id = local_id;
end;
$$;

create function public.list_suggestions(page_offset integer default 0) returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', id, 'name', name, 'description', description, 'type', type_id, 'categories', category_ids,
    'region', region_id, 'commune', commune_id, 'address', address,
    'position', public.point_json(location), 'status', status, 'createdAt', created_at
  ) order by created_at desc, id), '[]'::jsonb)
  from (select * from public.establishment_suggestions where public.is_admin() order by created_at desc, id offset greatest(page_offset, 0) limit 25) page;
$$;

create function public.moderate_suggestion(suggestion_id uuid, approve boolean) returns void language plpgsql security definer set search_path = '' as $$
declare suggestion public.establishment_suggestions; target uuid := gen_random_uuid();
begin
  perform public.require_admin();
  select * into suggestion from public.establishment_suggestions where id = suggestion_id for update;
  if not found or suggestion.status <> 'pending' then raise exception 'La sugerencia ya fue revisada.'; end if;
  if approve then
    insert into public.establishments (id, name, slug, description, establishment_type_id, region_id, commune_id, address, location, is_mobile, publication_status)
    select target, suggestion.name, public.slug_for(suggestion.name, target), suggestion.description, t.id, suggestion.region_id,
      suggestion.commune_id, suggestion.address, suggestion.location, t.is_mobile, 'published'
    from public.establishment_types t where t.id = suggestion.type_id;
    insert into public.establishment_categories select target, unnest(suggestion.category_ids);
  end if;
  update public.establishment_suggestions set status = case when approve then 'approved' else 'rejected' end where id = suggestion_id;
  perform public.log_admin(case when approve then 'Sugerencia aprobada' else 'Sugerencia rechazada' end);
end;
$$;

create function public.set_publication(local_id uuid, status text) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_admin();
  update public.establishments set publication_status = status, updated_at = now() where id = local_id;
  if not found then raise exception 'No se encontró el local.'; end if;
  perform public.log_admin('Estado de publicación actualizado');
end;
$$;
create function public.set_verified(local_id uuid, verified boolean) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_admin();
  update public.establishments set is_verified = verified, updated_at = now() where id = local_id;
  if not found then raise exception 'No se encontró el local.'; end if;
  perform public.log_admin('Verificación actualizada');
end;
$$;
create function public.moderate_review(local_id uuid, review_id uuid, conceal boolean) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_admin();
  update public.reviews set hidden = conceal where establishment_id = local_id and id = review_id;
  if not found then raise exception 'No se encontró la reseña.'; end if;
  perform public.log_admin(case when conceal then 'Reseña ocultada' else 'Reseña restaurada' end);
end;
$$;
create function public.save_category(category_id text, category_name text) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_admin();
  insert into public.food_categories(id, name) values (category_id, btrim(category_name))
  on conflict (id) do update set name = excluded.name;
  perform public.log_admin('Categoría guardada');
end;
$$;
create function public.authorize_owner(local_id uuid, account_email text) returns void language plpgsql security definer set search_path = '' as $$
declare account uuid;
begin
  perform public.require_admin();
  select id into account from auth.users where lower(email) = lower(btrim(account_email)) and email_confirmed_at is not null;
  if not found then raise exception 'No se encontró una cuenta confirmada con ese correo.'; end if;
  update public.profiles set role = 'propietario' where id = account and role in ('usuario', 'propietario');
  if not found then raise exception 'El perfil no se puede autorizar como propietario.'; end if;
  insert into public.establishment_owners (establishment_id, profile_id) values (local_id, account) on conflict do nothing;
  perform public.log_admin('Propietario autorizado');
end;
$$;
create function public.resolve_report(report_id uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_admin();
  update public.reports set status = 'resolved' where id = report_id and status = 'pending';
  if not found then raise exception 'El reporte ya fue revisado.'; end if;
  perform public.log_admin('Reporte resuelto');
end;
$$;

revoke all on function public.require_user(), public.require_admin(), public.require_manager(uuid), public.log_admin(text) from public, anon, authenticated;
revoke all on function public.submit_suggestion(jsonb), public.submit_review(uuid, smallint, text), public.submit_report(uuid, text),
  public.update_place(uuid, jsonb), public.set_session(uuid, jsonb), public.save_promotion(uuid, jsonb), public.remove_promotion(uuid, uuid),
  public.list_suggestions(integer), public.moderate_suggestion(uuid, boolean), public.set_publication(uuid, text), public.set_verified(uuid, boolean),
  public.moderate_review(uuid, uuid, boolean), public.save_category(text, text), public.authorize_owner(uuid, text), public.resolve_report(uuid) from public, anon;
grant execute on function public.submit_suggestion(jsonb), public.submit_review(uuid, smallint, text), public.submit_report(uuid, text),
  public.update_place(uuid, jsonb), public.set_session(uuid, jsonb), public.save_promotion(uuid, jsonb), public.remove_promotion(uuid, uuid),
  public.list_suggestions(integer), public.moderate_suggestion(uuid, boolean), public.set_publication(uuid, text), public.set_verified(uuid, boolean),
  public.moderate_review(uuid, uuid, boolean), public.save_category(text, text), public.authorize_owner(uuid, text), public.resolve_report(uuid) to authenticated;
