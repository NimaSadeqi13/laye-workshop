-- Laye: private G-code storage. Do not change this bucket to public.
begin;
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('laye-print-files','laye-print-files',false,33554432,array['application/octet-stream'])
on conflict (id) do update set public=false, file_size_limit=33554432, allowed_mime_types=array['application/octet-stream'];

drop policy if exists laye_print_files_read on storage.objects;
create policy laye_print_files_read on storage.objects
  for select to authenticated
  using (
    bucket_id = 'laye-print-files'
    and (select auth.uid()) is not null
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and array_length(storage.foldername(name),1) = 1
  );

drop policy if exists laye_print_files_add on storage.objects;
create policy laye_print_files_add on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'laye-print-files'
    and (select auth.uid()) is not null
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and array_length(storage.foldername(name),1) = 1
    and storage.filename(name) ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}--[a-zA-Z0-9_-]{1,250}[.]gcode$'
  );
-- No UPDATE / DELETE policies: an upload cannot overwrite existing files.
-- No policies for anon: object listing and download require authenticated ownership.
commit;
