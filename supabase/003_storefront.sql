begin;

create schema if not exists laye_links;
revoke all on schema laye_links from public, anon, authenticated;

create table laye_links.snapshots (
  token uuid primary key default pg_catalog.gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  payload jsonb not null,
  expires_at timestamptz not null default (pg_catalog.now() + interval '90 days')
);
create index laye_snapshots_owner_expires on laye_links.snapshots (owner_id, expires_at);
alter table laye_links.snapshots enable row level security;
revoke all on table laye_links.snapshots from public, anon, authenticated;

-- Only explicit allowed fields cross from the owner to the shareable snapshot.
create function public.laye_create_storefront(snapshot jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  user_id uuid := auth.uid();
  new_token uuid;
  item jsonb;
  item_thumb text;
  image_type text;
  image_header bytea;
begin
  if user_id is null or (auth.jwt()->>'is_anonymous') = 'true' then
    raise exception using errcode = '42501', message = 'Authenticated account required';
  end if;
  if snapshot is null or pg_catalog.jsonb_typeof(snapshot) <> 'object'
    or pg_catalog.octet_length(snapshot::text) > 5001000 then
    raise exception using errcode = '22023', message = 'Invalid storefront snapshot';
  end if;
  if snapshot - array['v','title','items'] <> '{}'::jsonb
    or snapshot->'v' is distinct from '1'::jsonb
    or pg_catalog.jsonb_typeof(snapshot->'title') is distinct from 'string'
    or pg_catalog.char_length(pg_catalog.btrim(snapshot->>'title')) not between 1 and 120
    or pg_catalog.jsonb_typeof(snapshot->'items') is distinct from 'array' then
    raise exception using errcode = '22023', message = 'Invalid storefront fields';
  end if;
  if pg_catalog.jsonb_array_length(snapshot->'items') > 100 then
    raise exception using errcode = '22023', message = 'Too many storefront items';
  end if;
  for item in select value from pg_catalog.jsonb_array_elements(snapshot->'items')
  loop
    if pg_catalog.jsonb_typeof(item) <> 'object'
      or item - array['name','description','price','available','thumb'] <> '{}'::jsonb
      or pg_catalog.jsonb_typeof(item->'name') is distinct from 'string'
      or pg_catalog.char_length(pg_catalog.btrim(item->>'name')) not between 1 and 160
      or pg_catalog.jsonb_typeof(item->'description') is distinct from 'string'
      or pg_catalog.char_length(item->>'description') > 800
      or (item ? 'available' and pg_catalog.jsonb_typeof(item->'available') <> 'boolean') then
      raise exception using errcode = '22023', message = 'Invalid storefront item';
    end if;
    if item ? 'price' then
      if pg_catalog.jsonb_typeof(item->'price') <> 'number'
        or (item->>'price') !~ '^[0-9]{1,13}$' then
        raise exception using errcode = '22023', message = 'Invalid storefront price';
      end if;
      if (item->>'price')::bigint > 1000000000000 then
        raise exception using errcode = '22023', message = 'Invalid storefront price';
      end if;
    end if;
    if item ? 'thumb' then
      item_thumb := item->>'thumb';
      if pg_catalog.jsonb_typeof(item->'thumb') <> 'string'
        or pg_catalog.char_length(item_thumb) > 80000
        or item_thumb !~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$'
        or pg_catalog.char_length(pg_catalog.split_part(item_thumb, ',', 2)) % 4 <> 0 then
        raise exception using errcode = '22023', message = 'Invalid storefront image';
      end if;
      image_type := pg_catalog.split_part(pg_catalog.split_part(item_thumb, ';', 1), '/', 2);
      image_header := pg_catalog.decode(pg_catalog.left(pg_catalog.split_part(item_thumb, ',', 2), 16),'base64');
      if not (
        (image_type='jpeg' and pg_catalog.encode(substring(image_header from 1 for 3),'hex')='ffd8ff') or
        (image_type='png' and pg_catalog.encode(substring(image_header from 1 for 8),'hex')='89504e470d0a1a0a') or
        (image_type='webp' and pg_catalog.encode(substring(image_header from 1 for 4),'hex')='52494646'
          and pg_catalog.encode(substring(image_header from 9 for 4),'hex')='57454250')
      ) then
        raise exception using errcode = '22023', message = 'Invalid storefront image signature';
      end if;
    end if;
  end loop;

  -- One owner cannot fill the project with indefinitely retained snapshots.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(user_id::text,0));
  delete from laye_links.snapshots where owner_id = user_id and expires_at <= pg_catalog.now();
  if (select count(*) from laye_links.snapshots where owner_id = user_id) >= 60 then
    raise exception using errcode = '54000', message = 'Too many active links';
  end if;
  insert into laye_links.snapshots (owner_id,payload) values (user_id,snapshot) returning token into new_token;
  return new_token;
end
$$;

create function public.laye_read_storefront(link_token uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select s.payload from laye_links.snapshots s
    where s.token = link_token and s.expires_at > pg_catalog.now();
$$;

create function public.laye_revoke_storefront(link_token uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or (auth.jwt()->>'is_anonymous') = 'true' then
    raise exception using errcode = '42501', message = 'Authenticated account required';
  end if;
  delete from laye_links.snapshots s where s.token=link_token and s.owner_id=auth.uid();
  return found;
end
$$;

revoke all on function public.laye_create_storefront(jsonb) from public, anon, authenticated;
revoke all on function public.laye_read_storefront(uuid) from public, anon, authenticated;
revoke all on function public.laye_revoke_storefront(uuid) from public, anon, authenticated;
grant execute on function public.laye_create_storefront(jsonb) to authenticated;
grant execute on function public.laye_read_storefront(uuid) to anon, authenticated;
grant execute on function public.laye_revoke_storefront(uuid) to authenticated;

commit;
