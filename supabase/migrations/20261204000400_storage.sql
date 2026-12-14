insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('establishment-images', 'establishment-images', false, 4194304,
  array['image/jpeg', 'image/png', 'image/webp', 'image/avif'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create function public.image_establishment(object_name text) returns uuid language sql immutable strict set search_path = '' as $$
  select case when object_name ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/[0-9a-f-]{36}\.(jpg|png|webp|avif)$'
    then split_part(object_name, '/', 1)::uuid else null end;
$$;
create policy lapica_image_read on storage.objects for select to anon, authenticated using (
  bucket_id = 'establishment-images' and (public.can_manage(public.image_establishment(name)) or exists (
    select 1 from public.establishment_images i
    where i.path = storage.objects.name and public.is_published(i.establishment_id)
  ))
);
create policy lapica_image_upload on storage.objects for insert to authenticated with check (
  bucket_id = 'establishment-images' and public.can_manage(public.image_establishment(name))
  and exists(select 1 from public.establishments e where e.id = public.image_establishment(storage.objects.name))
);
create policy lapica_image_delete on storage.objects for delete to authenticated using (
  bucket_id = 'establishment-images' and public.can_manage(public.image_establishment(name))
);

create function public.link_image(local_id uuid, object_path text) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_manager(local_id);
  if public.image_establishment(object_path) is distinct from local_id or not exists (
    select 1 from storage.objects o where o.bucket_id = 'establishment-images' and o.name = object_path
  ) then raise exception 'La imagen no pertenece a este local.'; end if;
  perform 1 from public.establishments where id = local_id for update;
  if (select count(*) from public.establishment_images where establishment_id = local_id) >= 30 then
    raise exception 'Alcanzaste el límite de fotos del local.';
  end if;
  insert into public.establishment_images(establishment_id, path) values (local_id, object_path) on conflict (path) do nothing;
  update public.establishments set updated_at = now() where id = local_id;
end;
$$;
create function public.unlink_image(local_id uuid, object_path text) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_manager(local_id);
  delete from public.establishment_images where establishment_id = local_id and path = object_path;
  update public.establishments set updated_at = now() where id = local_id;
end;
$$;
revoke all on function public.link_image(uuid, text), public.unlink_image(uuid, text) from public, anon;
grant execute on function public.link_image(uuid, text), public.unlink_image(uuid, text) to authenticated;
