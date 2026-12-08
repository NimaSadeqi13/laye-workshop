begin;
alter table laye_links.snapshots add column if not exists price_shop integer;
alter table laye_links.snapshots add column if not exists price_product_ids jsonb;
alter table laye_links.snapshots add column if not exists price_mode text;

create or replace function public.laye_enable_live_prices(link_token uuid, shop_index integer)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  who uuid := auth.uid();
  snap laye_links.snapshots%rowtype;
  work jsonb;
  names text[] := array['فروش تکی','خانواده','کارخونه','قطعات ماشینی (علی)'];
  chosen text; item jsonb; matches jsonb; ids jsonb := '[]'::jsonb;
begin
  if who is null or auth.jwt()->>'is_anonymous'='true' then
    raise exception using errcode='42501',message='Authenticated account required';
  end if;
  if shop_index is null or shop_index not between 0 and 3 then return false; end if;
  select * into snap from laye_links.snapshots s
    where s.token=link_token and s.owner_id=who and s.expires_at>pg_catalog.now() for update;
  if not found or snap.payload->>'title' is distinct from names[shop_index+1] then return false; end if;
  select payload into work from public.laye_workshop_state where owner_id=who;
  if not found then return false; end if;
  chosen := work->'shops'->shop_index->>'price';
  if chosen is null or chosen not in ('wholesale','retail') then return false; end if;
  if snap.price_mode is not null and snap.price_mode<>chosen then return false; end if;
  for item in select value from pg_catalog.jsonb_array_elements(snap.payload->'items') loop
    if not (item ? 'price') then return false; end if;
    select pg_catalog.jsonb_agg(p->'id') into matches
    from pg_catalog.jsonb_array_elements(work->'products') p
    where pg_catalog.jsonb_typeof(p->'id')='string'
      and pg_catalog.left(pg_catalog.btrim(p->>'name'),160)=item->>'name'
      and p->'channels' @> pg_catalog.jsonb_build_array(shop_index)
      and p->>'stockOnly' is distinct from 'true'
      and p->>'archived' is distinct from 'true';
    if matches is null or pg_catalog.jsonb_array_length(matches)<>1 or ids @> matches then return false; end if;
    ids := ids || matches;
  end loop;
  update laye_links.snapshots set price_shop=shop_index,price_product_ids=ids,price_mode=chosen where token=link_token and owner_id=who;
  return true;
end
$$;

create or replace function public.laye_create_live_storefront(snapshot jsonb, shop_index integer)
returns uuid language plpgsql security definer set search_path = '' as $$
declare new_token uuid;
begin
  new_token := public.laye_create_storefront(snapshot);
  if not public.laye_enable_live_prices(new_token,shop_index) then
    raise exception using errcode='22023',message='Live storefront does not match synchronized workshop';
  end if;
  return new_token;
end
$$;

create or replace function laye_links.current_sale_price(work jsonb, product_id text, channel integer, mode text)
returns bigint language plpgsql stable set search_path = '' as $$
declare p jsonb; spool jsonb; base numeric; retail_g numeric; markup numeric; step integer; amount numeric;
begin
  if product_id is null or mode is null or mode not in ('retail','wholesale') then return null; end if;
  select q into p from pg_catalog.jsonb_array_elements(work->'products') q
    where q->>'id'=product_id and q->'channels' @> pg_catalog.jsonb_build_array(channel)
      and q->>'stockOnly' is distinct from 'true' and q->>'archived' is distinct from 'true';
  if p is null then return null; end if;
  select s into spool from pg_catalog.jsonb_array_elements(work->'spools') s where s->>'id'=p->>'spool';
  if spool is null or (spool->>'weight')::numeric<=0 then return null; end if;
  base := (p->>'grams')::numeric * ((spool->>'price')::numeric/(spool->>'weight')::numeric)
          + (p->>'hours')::numeric * (work->>'rate')::numeric + (p->>'extra')::numeric;
  if mode='wholesale' then
    amount := pg_catalog.ceil(pg_catalog.round(base/0.6/5000,10))*5000;
  else
    select pg_catalog.max((r->>'price')::numeric/nullif((r->>'weight')::numeric,0))
      into retail_g from pg_catalog.jsonb_array_elements(work->'spools') r
      where channel in (0,1) and (r->>'weight')::numeric>0;
    base := base + ((p->>'grams')::numeric * (coalesce(retail_g,(spool->>'price')::numeric/(spool->>'weight')::numeric)
      - ((spool->>'price')::numeric/(spool->>'weight')::numeric)));
    step := case when work->>'priceRound' in ('1000','5000','10000','50000','100000') then (work->>'priceRound')::integer else 1000 end;
    markup := case when p->>'pricePolicy' is distinct from 'custom'
      and pg_catalog.jsonb_typeof(p->'modelSource')='string'
      and p->>'id'='catalog-'||(p->>'modelSource')
      and (p->>'wholesale')::numeric=30 and (p->>'retail')::numeric=50 then 200 else (p->>'retail')::numeric end;
    amount := pg_catalog.ceil(pg_catalog.round(base*(1+markup/100)/step,10))*step;
  end if;
  if amount between 0 and 1000000000000 then return amount::bigint; end if;
  return null;
exception when data_exception then return null;
end
$$;

create or replace function public.laye_read_storefront(link_token uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare snap laye_links.snapshots%rowtype; work jsonb; mode text; item jsonb; n integer:=0;
  amount bigint; items jsonb:='[]'::jsonb;
begin
  select * into snap from laye_links.snapshots s where s.token=link_token and s.expires_at>pg_catalog.now();
  if not found then return null; end if;
  if snap.price_shop is null or snap.price_product_ids is null then return snap.payload; end if;
  select payload into work from public.laye_workshop_state where owner_id=snap.owner_id;
  mode := work->'shops'->snap.price_shop->>'price';
  if mode is distinct from snap.price_mode then mode:=null; end if;
  for item in select value from pg_catalog.jsonb_array_elements(snap.payload->'items') loop
    amount := laye_links.current_sale_price(work,snap.price_product_ids->>n,snap.price_shop,mode);
    item := item-'price';
    if amount is not null then item := item || pg_catalog.jsonb_build_object('price',amount); end if;
    items := items || pg_catalog.jsonb_build_array(item);
    n := n+1;
  end loop;
  return snap.payload || pg_catalog.jsonb_build_object('items',items,'livePrice',true,'wholesale',coalesce(snap.price_mode='wholesale',false));
end
$$;

revoke all on function laye_links.current_sale_price(jsonb,text,integer,text) from public,anon,authenticated;
revoke all on function public.laye_enable_live_prices(uuid,integer) from public,anon,authenticated;
grant execute on function public.laye_enable_live_prices(uuid,integer) to authenticated;
revoke all on function public.laye_create_live_storefront(jsonb,integer) from public,anon,authenticated;
grant execute on function public.laye_create_live_storefront(jsonb,integer) to authenticated;
revoke all on function public.laye_read_storefront(uuid) from public,anon,authenticated;
grant execute on function public.laye_read_storefront(uuid) to anon,authenticated;
notify pgrst,'reload schema';
commit;
