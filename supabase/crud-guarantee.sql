-- EBD Vida - garantia de CRUD Supabase
-- Execute no SQL Editor depois de supabase/bootstrap.sql.
--
-- O objetivo deste arquivo e garantir:
-- - CRUD em public.ebd_records para o frontend com RLS coerente.
-- - Criacao, redefinicao de senha e exclusao de usuarios por RPC segura.
-- - Fallback para quando a Edge Function admin-users nao estiver deployada
--   ou falhar em CORS/preflight.

create extension if not exists pgcrypto;

alter table public.profiles enable row level security;
alter table public.ebd_records enable row level security;

create or replace function public.ebd_current_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.ebd_current_room()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select room from public.profiles where id = auth.uid();
$$;

drop policy if exists records_select_policy on public.ebd_records;
create policy records_select_policy
on public.ebd_records for select
to authenticated
using (
  public.ebd_current_role() = 'admin'
  or (
    public.ebd_current_role() = 'teacher'
    and (
      visibility = 'public'
      or owner_id = auth.uid()::text
      or payload_json->>'creatorId' = auth.uid()::text
      or kind in ('room', 'user', 'submission', 'assessment', 'attendance')
    )
  )
  or (
    public.ebd_current_role() = 'student'
    and (
      owner_id = auth.uid()::text
      or payload_json->>'userId' = auth.uid()::text
      or (
        kind = 'room'
        and (
          payload_json->>'name' = public.ebd_current_room()
          or room_id = public.ebd_current_room()
        )
      )
      or (
        kind = 'lesson'
        and coalesce((payload_json->>'published')::boolean, true) = true
        and (
          room_id is null
          or room_id = ''
          or room_id = public.ebd_current_room()
          or payload_json->>'room' = public.ebd_current_room()
        )
      )
    )
  )
);

drop policy if exists records_insert_policy on public.ebd_records;
create policy records_insert_policy
on public.ebd_records for insert
to authenticated
with check (
  public.ebd_current_role() = 'admin'
  or (
    public.ebd_current_role() = 'teacher'
    and kind in ('lesson', 'room', 'user', 'submission', 'assessment', 'attendance', 'notification_state', 'push_subscription')
    and coalesce(payload_json->>'role', 'student') not in ('admin', 'teacher')
  )
  or (
    public.ebd_current_role() = 'student'
    and kind in ('submission', 'attendance', 'notification_state', 'profile')
    and (
      owner_id = auth.uid()::text
      or payload_json->>'userId' = auth.uid()::text
    )
  )
);

drop policy if exists records_update_policy on public.ebd_records;
create policy records_update_policy
on public.ebd_records for update
to authenticated
using (
  public.ebd_current_role() = 'admin'
  or (
    public.ebd_current_role() = 'teacher'
    and kind <> 'system_config'
    and (
      owner_id = auth.uid()::text
      or payload_json->>'creatorId' = auth.uid()::text
      or kind in ('submission', 'assessment', 'attendance')
    )
  )
  or (
    public.ebd_current_role() = 'student'
    and kind in ('submission', 'attendance', 'notification_state', 'profile')
    and (
      owner_id = auth.uid()::text
      or payload_json->>'userId' = auth.uid()::text
    )
  )
)
with check (
  public.ebd_current_role() = 'admin'
  or owner_id = auth.uid()::text
  or payload_json->>'creatorId' = auth.uid()::text
  or payload_json->>'userId' = auth.uid()::text
);

drop policy if exists records_delete_policy on public.ebd_records;
create policy records_delete_policy
on public.ebd_records for delete
to authenticated
using (
  public.ebd_current_role() = 'admin'
  or (
    public.ebd_current_role() = 'teacher'
    and kind in ('lesson', 'room', 'submission', 'assessment', 'attendance')
    and (
      owner_id = auth.uid()::text
      or payload_json->>'creatorId' = auth.uid()::text
    )
  )
  or (
    public.ebd_current_role() = 'student'
    and kind in ('submission', 'attendance', 'notification_state')
    and (
      owner_id = auth.uid()::text
      or payload_json->>'userId' = auth.uid()::text
    )
  )
);

create or replace function public.ebd_admin_create_user(payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  caller_role text;
  caller_room text;
  new_user_id uuid;
  user_email text := lower(trim(payload->>'email'));
  user_password text := payload->>'password';
  user_name text := trim(coalesce(payload->>'name', ''));
  user_role text := coalesce(payload->>'role', 'student');
  user_room text := coalesce(payload->>'room', '');
  user_avatar text := coalesce(payload->>'avatar', '');
begin
  select role, room into caller_role, caller_room
  from public.profiles
  where id = auth.uid();

  if caller_role not in ('admin', 'teacher') then
    raise exception 'Sem permissao para criar usuarios.';
  end if;

  if caller_role = 'teacher' and user_role <> 'student' then
    raise exception 'Professor cria apenas alunos.';
  end if;

  if user_email = '' or user_password is null or length(user_password) < 6 or user_name = '' then
    raise exception 'Nome, e-mail e senha valida sao obrigatorios.';
  end if;

  if user_role not in ('admin', 'teacher', 'student') then
    raise exception 'Perfil invalido.';
  end if;

  if caller_role = 'teacher' then
    user_room := coalesce(nullif(user_room, ''), caller_room);
  end if;

  select id into new_user_id from auth.users where email = user_email limit 1;

  if new_user_id is null then
    new_user_id := gen_random_uuid();
    insert into auth.users (
      id,
      instance_id,
      aud,
      role,
      email,
      encrypted_password,
      email_confirmed_at,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at,
      confirmation_token,
      email_change,
      email_change_token_new,
      recovery_token
    )
    values (
      new_user_id,
      '00000000-0000-0000-0000-000000000000',
      'authenticated',
      'authenticated',
      user_email,
      crypt(user_password, gen_salt('bf')),
      now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      jsonb_build_object(
        'name', user_name,
        'role', user_role,
        'room', user_room,
        'firstAccess', true
      ),
      now(),
      now(),
      '',
      '',
      '',
      ''
    );

    insert into auth.identities (
      id,
      user_id,
      identity_data,
      provider,
      provider_id,
      last_sign_in_at,
      created_at,
      updated_at
    )
    values (
      new_user_id,
      new_user_id,
      jsonb_build_object(
        'sub', new_user_id::text,
        'email', user_email,
        'email_verified', true,
        'phone_verified', false
      ),
      'email',
      user_email,
      now(),
      now(),
      now()
    )
    on conflict (provider, provider_id) do nothing;
  else
    update auth.users
    set
      encrypted_password = crypt(user_password, gen_salt('bf')),
      raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) ||
        jsonb_build_object(
          'name', user_name,
          'role', user_role,
          'room', user_room,
          'firstAccess', true
        ),
      updated_at = now()
    where id = new_user_id;
  end if;

  insert into public.profiles (
    id,
    email,
    name,
    role,
    room,
    avatar,
    age_group,
    country
  )
  values (
    new_user_id,
    user_email,
    user_name,
    user_role,
    user_room,
    user_avatar,
    payload->>'ageGroup',
    coalesce(payload->>'country', 'Brasil')
  )
  on conflict (id) do update set
    email = excluded.email,
    name = excluded.name,
    role = excluded.role,
    room = excluded.room,
    avatar = excluded.avatar,
    age_group = excluded.age_group,
    country = excluded.country,
    updated_at = now();

  insert into public.ebd_records (
    external_id,
    kind,
    owner_id,
    room_id,
    status,
    visibility,
    payload_json
  )
  values (
    new_user_id::text,
    'user',
    auth.uid()::text,
    user_room,
    'active',
    'private',
    (payload - 'password') ||
      jsonb_build_object(
        'id', new_user_id::text,
        'email', user_email,
        'name', user_name,
        'role', user_role,
        'room', user_room,
        'avatar', user_avatar,
        'firstAccess', true
      )
  )
  on conflict (external_id) do update set
    kind = excluded.kind,
    owner_id = excluded.owner_id,
    room_id = excluded.room_id,
    status = excluded.status,
    visibility = excluded.visibility,
    payload_json = excluded.payload_json,
    updated_at = now();

  return jsonb_build_object(
    'user',
    jsonb_build_object(
      'id', new_user_id::text,
      'email', user_email,
      'name', user_name,
      'role', user_role,
      'room', user_room,
      'avatar', user_avatar,
      'firstAccess', true
    )
  );
end;
$$;

create or replace function public.ebd_admin_reset_user_password(
  target_user_id uuid,
  new_password text,
  first_access boolean default true
)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  caller_role text;
begin
  select role into caller_role from public.profiles where id = auth.uid();
  if caller_role not in ('admin', 'teacher') then
    raise exception 'Sem permissao para redefinir acesso.';
  end if;
  if new_password is null or length(new_password) < 6 then
    raise exception 'Senha temporaria invalida.';
  end if;

  update auth.users
  set
    encrypted_password = crypt(new_password, gen_salt('bf')),
    raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) ||
      jsonb_build_object('firstAccess', first_access),
    updated_at = now()
  where id = target_user_id;

  if not found then
    raise exception 'Usuario nao encontrado.';
  end if;

  update public.ebd_records
  set
    payload_json = payload_json ||
      jsonb_build_object(
        'firstAccess', first_access,
        'accessResetAt', now()
      ),
    updated_at = now()
  where external_id = target_user_id::text and kind = 'user';

  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.ebd_admin_delete_user(target_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  caller_role text;
begin
  select role into caller_role from public.profiles where id = auth.uid();
  if caller_role <> 'admin' then
    raise exception 'Apenas admin exclui usuarios.';
  end if;
  if target_user_id = auth.uid() then
    raise exception 'Voce nao pode excluir o proprio usuario logado.';
  end if;

  delete from public.ebd_records
  where external_id = target_user_id::text
     or payload_json->>'userId' = target_user_id::text
     or owner_id = target_user_id::text;

  delete from public.profiles where id = target_user_id;
  delete from auth.users where id = target_user_id;

  return jsonb_build_object('ok', true);
end;
$$;

grant execute on function public.ebd_admin_create_user(jsonb) to authenticated;
grant execute on function public.ebd_admin_reset_user_password(uuid, text, boolean) to authenticated;
grant execute on function public.ebd_admin_delete_user(uuid) to authenticated;

select
  'CRUD guarantee aplicado' as status,
  exists(select 1 from pg_proc where proname = 'ebd_admin_create_user') as create_user_rpc,
  exists(select 1 from pg_proc where proname = 'ebd_admin_reset_user_password') as reset_password_rpc,
  exists(select 1 from pg_proc where proname = 'ebd_admin_delete_user') as delete_user_rpc;
