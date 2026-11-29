-- Jalankan SETELAH supabase/schema.sql dan seed-example.sql.
-- Constraint ini memang membatasi satu inspeksi untuk kombinasi checkpoint + tanggal operasional + shift + tim.
-- Ini melindungi dari submit ganda walaupun dua perangkat mengirim bersamaan.

create or replace function public.submit_checkpoint_inspection(
  p_checkpoint_id bigint,
  p_team_id bigint,
  p_shift_id bigint,
  p_operator_note text,
  p_answers jsonb
) returns uuid
language plpgsql
security definer
set search_path = public, auth, extensions
as $$
declare
  v_user uuid := auth.uid();
  v_inspection uuid;
  v_answer jsonb;
  v_detail uuid;
  v_count int := 0;
  v_expected int := 0;
  v_item_id bigint;
  v_result public.inspection_result;
  v_note text;
  v_photo jsonb;
begin
  if v_user is null then raise exception 'Sesi login tidak valid.'; end if;
  if not exists(select 1 from public.profiles where id=v_user and is_active=true) then
    raise exception 'Akun tidak aktif.';
  end if;
  if not exists(select 1 from public.checkpoints where id=p_checkpoint_id and is_active=true) then
    raise exception 'Checkpoint tidak aktif atau tidak ditemukan.';
  end if;
  if not exists(select 1 from public.teams where id=p_team_id and is_active=true) then raise exception 'Tim tidak valid.'; end if;
  if not exists(select 1 from public.shifts where id=p_shift_id and is_active=true) then raise exception 'Shift tidak valid.'; end if;
  if jsonb_typeof(p_answers) <> 'array' then raise exception 'Format checklist tidak valid.'; end if;

  select count(*) into v_expected from public.inspection_items
   where checkpoint_id=p_checkpoint_id and is_active=true;
  if v_expected=0 then raise exception 'Checkpoint belum memiliki checklist aktif.'; end if;
  if jsonb_array_length(p_answers) <> v_expected then raise exception 'Semua item checklist wajib dikirim.'; end if;

  insert into public.inspection_headers(checkpoint_id,operator_id,team_id,shift_id,operator_note)
  values(p_checkpoint_id,v_user,p_team_id,p_shift_id,p_operator_note)
  returning id into v_inspection;

  for v_answer in select * from jsonb_array_elements(p_answers) loop
    v_item_id := (v_answer->>'item_id')::bigint;
    v_result := (v_answer->>'result')::public.inspection_result;
    v_note := nullif(trim(v_answer->>'note'),'');
    v_photo := v_answer->'photo';

    if not exists(select 1 from public.inspection_items where id=v_item_id and checkpoint_id=p_checkpoint_id and is_active=true) then
      raise exception 'Item checklist tidak valid.';
    end if;
    if v_result='abnormal' then
      if v_note is null then raise exception 'Catatan wajib untuk item abnormal.'; end if;
      if v_photo is null or v_photo->>'storage_path' is null then raise exception 'Foto wajib untuk item abnormal.'; end if;
      if split_part(v_photo->>'storage_path','/',1) <> v_user::text then raise exception 'Path foto tidak valid.'; end if;
    elsif v_photo is not null then
      raise exception 'Foto hanya diperbolehkan untuk kondisi abnormal.';
    end if;

    insert into public.inspection_details(inspection_id,item_id,result,note)
    values(v_inspection,v_item_id,v_result,v_note)
    returning id into v_detail;

    if v_photo is not null then
      insert into public.inspection_photos(detail_id,storage_path,original_file_name,mime_type,file_size_bytes,uploaded_by)
      values(v_detail,v_photo->>'storage_path',v_photo->>'original_file_name',v_photo->>'mime_type',
             nullif(v_photo->>'file_size_bytes','')::bigint,v_user);
    end if;
    v_count := v_count+1;
  end loop;

  if v_count <> v_expected then raise exception 'Jumlah item checklist tidak sesuai.'; end if;
  return v_inspection;
exception
  when unique_violation then
    raise exception 'Checkpoint ini sudah diinspeksi oleh tim tersebut pada shift dan tanggal operasional yang sama.';
end;
$$;

revoke all on function public.submit_checkpoint_inspection(bigint,bigint,bigint,text,jsonb) from public;
grant execute on function public.submit_checkpoint_inspection(bigint,bigint,bigint,text,jsonb) to authenticated;

-- Helper untuk memastikan hanya admin yang dapat mengubah role / mengelola profil.
drop policy if exists "profiles_admin_manage" on public.profiles;
create policy "profiles_admin_manage" on public.profiles
for all to authenticated
using (public.current_app_role()='admin')
with check (public.current_app_role()='admin');

-- Allow supervisors to review and update inspection status only.
drop policy if exists "inspection_headers_management_update" on public.inspection_headers;
create policy "inspection_headers_management_update" on public.inspection_headers
for update to authenticated
using (public.is_admin_or_supervisor())
with check (public.is_admin_or_supervisor());

-- Private storage bucket remains private. The application uses signed URLs for evidence preview.
