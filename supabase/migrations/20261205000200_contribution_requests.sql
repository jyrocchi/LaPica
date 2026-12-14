create function public.valid_rut(rut text) returns boolean
language plpgsql immutable strict set search_path = '' as $$
declare
  total integer := 0;
  check_digit integer;
begin
  if rut !~ '^[1-9][0-9]{0,7}[0-9K]$' then return false; end if;
  for i in 1..length(rut) - 1 loop
    total := total + substr(rut, length(rut) - i, 1)::integer * (2 + (i - 1) % 6);
  end loop;
  check_digit := (11 - total % 11) % 11;
  return right(rut, 1) = case when check_digit = 10 then 'K' else check_digit::text end;
end;
$$;
revoke all on function public.valid_rut(text) from public, anon, authenticated;

create table public.contribution_requests (
  id uuid primary key default gen_random_uuid(),
  rut text not null check (public.valid_rut(rut)),
  name text not null check (public.clean_text(name, 2, 80)),
  company text not null check (public.clean_text(company, 2, 120)),
  reason text not null check (public.clean_text(reason, 10, 1200)),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

create unique index contribution_requests_pending_rut
  on public.contribution_requests(rut) where reviewed_at is null;
create index contribution_requests_listing
  on public.contribution_requests((reviewed_at is not null), created_at desc, id desc);
alter table public.contribution_requests enable row level security;
revoke all on public.contribution_requests from public, anon, authenticated;
grant select on public.contribution_requests to authenticated;
create policy admin_contribution_requests on public.contribution_requests
  for select to authenticated using (public.is_admin());

create function public.submit_contribution_request(applicant_rut text, applicant_name text, company_name text, applicant_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  normalized_rut text := upper(regexp_replace(left(applicant_rut, 20), '[[:space:].-]', '', 'g'));
begin
  if applicant_rut is null or length(applicant_rut) > 20 or not public.valid_rut(normalized_rut) then
    raise exception 'Ingresa un RUT válido.' using errcode = '22023';
  end if;
  if applicant_name is null or company_name is null or applicant_reason is null
    or not public.clean_text(btrim(applicant_name), 2, 80)
    or not public.clean_text(btrim(company_name), 2, 120)
    or not public.clean_text(btrim(applicant_reason), 10, 1200) then
    raise exception 'Indica un nombre, una empresa y un motivo válidos.' using errcode = '22023';
  end if;
  insert into public.contribution_requests(rut, name, company, reason)
    values (normalized_rut, btrim(applicant_name), btrim(company_name), btrim(applicant_reason))
    on conflict (rut) where reviewed_at is null do nothing;
end;
$$;
revoke all on function public.submit_contribution_request(text, text, text, text) from public;
grant execute on function public.submit_contribution_request(text, text, text, text) to anon, authenticated;

create function public.list_contribution_requests(page_offset integer default 0) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare result jsonb;
begin
  perform public.require_admin();
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'rut', rut, 'name', name, 'company', company,
    'reason', reason, 'createdAt', created_at, 'reviewedAt', reviewed_at)
    order by reviewed_at is not null, created_at desc, id desc), '[]'::jsonb)
  into result from (
    select * from public.contribution_requests
    order by reviewed_at is not null, created_at desc, id desc
    limit 25 offset greatest(0, page_offset)
  ) requests;
  return result;
end;
$$;

create function public.review_contribution_request(request_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_admin();
  update public.contribution_requests set reviewed_at = now() where id = request_id and reviewed_at is null;
  if found then perform public.log_admin('Solicitud de aporte revisada'); end if;
end;
$$;
revoke all on function public.list_contribution_requests(integer), public.review_contribution_request(uuid) from public, anon;
grant execute on function public.list_contribution_requests(integer), public.review_contribution_request(uuid) to authenticated;
