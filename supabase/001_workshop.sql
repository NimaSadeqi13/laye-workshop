begin;
create table if not exists public.laye_workshop_state (
 owner_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
 revision bigint not null default 1,
 payload jsonb not null check (jsonb_typeof(payload) = 'object' and payload->>'version' is not distinct from '1' and octet_length(payload::text) <= 10000000),
 updated_at timestamptz not null default now()
);
alter table public.laye_workshop_state enable row level security;
revoke all on table public.laye_workshop_state from public, anon, authenticated;
grant select on table public.laye_workshop_state to authenticated;
grant insert (payload), update (payload) on table public.laye_workshop_state to authenticated;
create policy laye_owner_select on public.laye_workshop_state for select to authenticated using ((select auth.uid()) = owner_id);
create policy laye_owner_insert on public.laye_workshop_state for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy laye_owner_update on public.laye_workshop_state for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create function public.laye_bump_revision() returns trigger language plpgsql set search_path = '' as $$
begin
 new.revision := old.revision + 1;
 new.updated_at := pg_catalog.now();
 return new;
end
$$;
revoke all on function public.laye_bump_revision() from public, anon, authenticated;
create trigger laye_revision before update on public.laye_workshop_state for each row execute function public.laye_bump_revision();
commit;
