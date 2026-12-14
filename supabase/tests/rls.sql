begin;

insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values
  ('77700000-0000-0000-0000-000000000001', 'guest@example.invalid', now(), '{"name":"Perfil de prueba","role":"administrador"}'),
  ('77700000-0000-0000-0000-000000000002', 'owner@example.invalid', now(), '{"name":"Dueño de prueba"}'),
  ('77700000-0000-0000-0000-000000000003', 'admin@example.invalid', now(), '{"name":"Admin de prueba"}');
update public.profiles set role = 'administrador' where id = '77700000-0000-0000-0000-000000000003';
update public.profiles set role = 'propietario' where id = '77700000-0000-0000-0000-000000000002';
insert into public.establishment_owners
select id, '77700000-0000-0000-0000-000000000002', now()
from public.establishments where slug = 'el-italiano-del-maule';

set local role anon;
do $$
begin
  if (select count(*) from public.establishments) <> 57 then raise exception 'Anon must see 57 published places'; end if;
  if (select count(*) from public.profiles) <> 0 then raise exception 'Profiles must be private'; end if;
  if (select count(*) from public.communes) <> 346 then raise exception 'Missing communes'; end if;
  if (public.search_places('{"query":"CAFE Encuentro Curico"}')->>'total')::integer <> 1 then raise exception 'Accent-independent query failed'; end if;
  if (public.places_in_radius('[-71.282,-35.115]', 2)->>'total')::integer <> 19 then raise exception 'Radius query failed'; end if;
  if (public.places_in_bounds('[-71.3,-35.13,-71.27,-35.10]')->>'total')::integer <> 19 then raise exception 'Bounds query failed'; end if;
  if (public.places_in_bounds('[170,-5,-170,5]')->>'total')::integer <> 0 then raise exception 'Antimeridian query failed'; end if;
  if jsonb_array_length(public.search_places(page_limit => 2, page_offset => 1)->'items') <> 2 then raise exception 'Pagination failed'; end if;
  if (public.public_detail('la-mesa-viajera')) is not null then raise exception 'Unpublished detail was exposed'; end if;
  if not public.is_open((select id from public.establishments where slug = 'la-terraza-del-sabor'), false, 'America/Santiago', '2026-03-17T04:59:00Z')
      or public.is_open((select id from public.establishments where slug = 'la-terraza-del-sabor'), false, 'America/Santiago', '2026-03-17T05:00:00Z') then
    raise exception 'Overnight hours failed';
  end if;
  if exists(select 1 from public.establishment_sessions where expires_at <= now()) then raise exception 'Old exact positions exposed'; end if;
  begin
    perform public.submit_suggestion('{}');
    raise exception 'Public mutation was granted';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.submit_contribution_request('12.345.678-4', 'Persona ficticia', 'Empresa de prueba', 'Motivo ficticio para la prueba.');
    raise exception 'Invalid RUT was accepted';
  exception when invalid_parameter_value then null;
  end;
  perform public.submit_contribution_request('12.345.678-5', 'Persona ficticia', 'Empresa de prueba', 'Motivo ficticio para la prueba.');
  perform public.submit_contribution_request('123456785', 'Otro nombre', 'Empresa de prueba', 'Intento duplicado de prueba.');
  begin
    perform public.list_contribution_requests();
    raise exception 'Anonymous visitor could read private requests';
  exception when insufficient_privilege then null;
  end;
end;
$$;
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub', '77700000-0000-0000-0000-000000000001', true);
do $$
declare local_id uuid := (select id from public.establishments where slug = 'el-italiano-del-maule');
begin
  if public.is_admin() then raise exception 'Signup role metadata escalated privileges'; end if;
  if exists (select 1 from public.contribution_requests) then raise exception 'Request was visible to a regular user'; end if;
  begin
    perform public.review_contribution_request(gen_random_uuid());
    raise exception 'Non-admin could review a request';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.profiles set role = 'administrador' where id = auth.uid();
    raise exception 'User escalated own role';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.update_place(local_id, '{}');
    raise exception 'Non-owner edited a place';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.favorites values ('77700000-0000-0000-0000-000000000002', local_id, now());
    raise exception 'User wrote favorites for a different account';
  exception when insufficient_privilege then null;
  end;
  insert into public.favorites(user_id, establishment_id) values (auth.uid(), local_id) on conflict do nothing;
  if jsonb_array_length(public.favorite_places()) <> 1 then raise exception 'Favorite lookup failed'; end if;
  perform public.submit_review(local_id, 5::smallint, 'Reseña válida para la prueba.');
  begin
    perform public.submit_review(local_id, 4::smallint, 'Reseña duplicada para la prueba.');
    raise exception 'Duplicate review succeeded';
  exception when raise_exception then
    if sqlerrm <> 'Ya publicaste una reseña de este local.' then raise; end if;
  end;
  perform public.submit_report(local_id, 'Revisar dirección en la ficha.');
  begin
    perform public.submit_report(local_id, 'Segundo reporte sobre el mismo local.');
    raise exception 'Duplicate pending report succeeded';
  exception when raise_exception then
    if sqlerrm <> 'Ya tienes un reporte pendiente para este local.' then raise; end if;
  end;
  for attempt in 1..3 loop
    perform public.submit_suggestion('{"name":"Picada RLS","description":"Restaurante de prueba local","type":"restaurante","region":"maule","commune":"molina","categories":["casera"],"address":"Sector Centro","position":[-71.282,-35.115]}');
  end loop;
  begin
    perform public.submit_suggestion('{"name":"Picada RLS","description":"Restaurante de prueba local","type":"restaurante","region":"maule","commune":"molina","categories":["casera"],"address":"Sector Centro","position":[-71.282,-35.115]}');
    raise exception 'Contribution rate limit did not trigger';
  exception when raise_exception then
    if sqlerrm not like 'Alcanzaste el límite%' then raise; end if;
  end;
  if (public.search_places('{"query":"Picada RLS"}')->>'total')::integer <> 0 then raise exception 'Suggestion published automatically'; end if;
end;
$$;
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub', '77700000-0000-0000-0000-000000000002', true);
do $$
declare
  local_id uuid := (select id from public.establishments where slug = 'el-italiano-del-maule');
  other_id uuid := (select id from public.establishments where slug = 'sabor-sobre-ruedas');
  image_path text;
begin
  if jsonb_array_length(public.managed_places()) <> 1 then raise exception 'Owner scope was not isolated'; end if;
  if public.account_plan() <> 'premium' then raise exception 'Active owner did not receive Premium'; end if;
  perform public.update_place(local_id, public.place_data(local_id) ||
    '{"description":"Prueba de edición autorizada.","phone":"+56912345678","hours":[{"day":1,"opens":"08:00","closes":"17:00"}]}'::jsonb);
  if (select description from public.establishments where id = local_id) <> 'Prueba de edición autorizada.' then raise exception 'Owner edit did not persist'; end if;
  if public.business_contact(local_id)->>'phone' <> '+56912345678' or not exists (
    select 1 from public.establishment_hours where establishment_id = local_id and day = 1 and opens = time '08:00'
  ) then raise exception 'Active business could not publish contact and hours'; end if;
  perform public.set_session(local_id, jsonb_build_object('position', '[-71.285,-35.114]'::jsonb, 'expiresAt', clock_timestamp() + interval '2 hours'));
  if not public.is_open(local_id, true, 'America/Santiago', clock_timestamp()) then raise exception 'Mobile session was not active'; end if;
  perform public.set_session(local_id, null);
  if exists (select 1 from public.establishment_sessions where establishment_id = local_id and ended_at is null) then raise exception 'Session did not close'; end if;
  image_path := local_id::text || '/77700000-0000-0000-0000-000000000002.webp';
  insert into storage.objects(bucket_id, name) values ('establishment-images', image_path);
  perform public.link_image(local_id, image_path);
  begin
    insert into storage.objects(bucket_id, name) values ('establishment-images', other_id::text || '/77700000-0000-0000-0000-000000000002.webp');
    raise exception 'Owner uploaded an image to another business';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.set_verified(local_id, true);
    raise exception 'Owner verified their place';
  exception when insufficient_privilege then null;
  end;
end;
$$;
reset role;

update public.establishments set business_until = now() - interval '1 second'
where slug = 'el-italiano-del-maule';

set local role authenticated;
select set_config('request.jwt.claim.sub', '77700000-0000-0000-0000-000000000002', true);
do $$
declare
  local_id uuid := (select id from public.establishments where slug = 'el-italiano-del-maule');
  payload jsonb := public.place_data(local_id);
begin
  if public.account_plan() <> 'gratis' then raise exception 'Expired owner kept Premium'; end if;
  if payload->>'phone' <> '' or payload->'images' <> '[]'::jsonb or payload->'hours' <> '[]'::jsonb
    or payload->'promotions' <> '[]'::jsonb then raise exception 'Expired benefits were returned'; end if;
  perform public.update_place(local_id, payload);
  perform public.set_session(local_id, null);
  begin
    perform public.update_place(local_id, payload || '{"phone":"+56911111111"}');
    raise exception 'Free owner saved contact data';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.update_place(local_id, payload || '{"hours":[{"day":1,"opens":"08:00","closes":"17:00"}]}');
    raise exception 'Free owner saved hours';
  exception when insufficient_privilege then null;
  end;
  begin
    perform phone from public.establishments where id = local_id;
    raise exception 'Raw contact data was accessible';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into storage.objects(bucket_id, name)
    values ('establishment-images', local_id::text || '/77700000-0000-0000-0000-000000000005.webp');
    raise exception 'Free owner uploaded an image';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.link_image(local_id, local_id::text || '/77700000-0000-0000-0000-000000000002.webp');
    raise exception 'Free owner linked an existing image';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.save_promotion(local_id, jsonb_build_object(
      'id', gen_random_uuid(), 'title', 'Promo de prueba', 'description', 'Descripción de la promoción.',
      'startsAt', now(), 'expiresAt', now() + interval '1 day'
    ));
    raise exception 'Free owner saved a promotion';
  exception when insufficient_privilege then null;
  end;
end;
$$;
reset role;

set local role anon;
select set_config('request.jwt.claim.sub', '', true);
do $$
declare
  local_id uuid := (select id from public.establishments where slug = 'el-italiano-del-maule');
begin
  if public.public_detail('el-italiano-del-maule')->>'phone' <> '' or
    exists (select 1 from public.establishment_images where establishment_id = local_id) or
    exists (select 1 from storage.objects where bucket_id = 'establishment-images' and name like local_id::text || '/%')
  then raise exception 'Expired business content remained public'; end if;
end;
$$;
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub', '77700000-0000-0000-0000-000000000003', true);
do $$
declare local_id uuid := (select id from public.establishments where slug = 'el-italiano-del-maule');
begin
  if jsonb_array_length(public.managed_places(50)) <> 10 then raise exception 'Admin pagination failed'; end if;
  if jsonb_array_length(public.list_contribution_requests()) <> 1
    or public.list_contribution_requests()->0->>'name' <> 'Persona ficticia'
    or public.list_contribution_requests()->0->>'rut' <> '123456785'
  then raise exception 'Contribution request was not normalized and deduplicated'; end if;
  perform public.review_contribution_request((select id from public.contribution_requests limit 1));
  if public.list_contribution_requests()->0->>'reviewedAt' is null then raise exception 'Admin review was not recorded'; end if;
  perform public.moderate_suggestion((select id from public.establishment_suggestions order by id limit 1), true);
  if (public.search_places('{"query":"Picada RLS"}')->>'total')::integer <> 1 then raise exception 'Approved suggestion missing'; end if;
  perform public.moderate_review(local_id, (select id from public.reviews where establishment_id = local_id), true);
  perform public.set_publication(local_id, 'disabled');
  if (select count(*) from public.audit_logs) <> 4 then raise exception 'Admin actions missing from audit'; end if;
end;
$$;
reset role;

set local role anon;
select set_config('request.jwt.claim.sub', '', true);
do $$
begin
  if public.public_detail('el-italiano-del-maule') is not null then raise exception 'Disabled place still visible'; end if;
  if (select count(*) from public.reviews) <> 0 then raise exception 'Moderated review visible'; end if;
  if (select count(*) from storage.objects where bucket_id = 'establishment-images') <> 0 then raise exception 'Unpublished image accessible'; end if;
end;
$$;
reset role;

-- The script can be reused against a seeded Supabase local database.
rollback;
