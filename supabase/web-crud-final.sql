-- EBD Vida - Web CRUD Final
-- Execute este arquivo no Supabase Web > SQL Editor.
-- Ele substitui/garante as funcoes RPC usadas pelo frontend.

create extension if not exists pgcrypto;

alter table public.profiles
  add column if not exists room_ids text[] not null default '{}',
  add column if not exists age_group text,
  add column if not exists birth_date date,
  add column if not exists country text default 'Brasil';

alter table public.ebd_records enable row level security;
alter table public.profiles enable row level security;

do $$
begin
  alter table public.ebd_records drop constraint if exists ebd_records_kind_check;
  alter table public.ebd_records add constraint ebd_records_kind_check check (
    kind in (
      'lesson','room','user','submission','assessment','attendance',
      'notification','notification_state','push_subscription',
      'password_reset_request','profile','system_config'
    )
  );
end $$;

create or replace function public.ebd_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select role from public.profiles where id = auth.uid()),
    auth.jwt()->'user_metadata'->>'role'
  )
$$;

create or replace function public.ebd_room_ids()
returns text[]
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    nullif(room_ids, '{}'::text[]),
    case when room is null or room = '' then '{}'::text[] else array[room] end
  )
  from public.profiles
  where id = auth.uid()
$$;

create or replace function public.ebd_age_group()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select age_group from public.profiles where id = auth.uid()
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (
    id, email, name, role, room, room_id, avatar, age_group, birth_date, country
  )
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'name', new.email),
    coalesce(new.raw_user_meta_data->>'role', 'student'),
    new.raw_user_meta_data->>'room',
    new.raw_user_meta_data->>'room_id',
    new.raw_user_meta_data->>'avatar',
    new.raw_user_meta_data->>'age_group',
    nullif(new.raw_user_meta_data->>'birth_date', '')::date,
    coalesce(new.raw_user_meta_data->>'country', 'Brasil')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

drop policy if exists records_select_policy on public.ebd_records;
create policy records_select_policy
on public.ebd_records for select
to authenticated
using (
  public.ebd_role() = 'admin'
  or (
    public.ebd_role() = 'teacher'
    and (
      visibility = 'public'
      or owner_id = auth.uid()::text
      or payload_json->>'creatorId' = auth.uid()::text
      or kind in ('room', 'user', 'submission', 'assessment', 'attendance','notification')
    )
  )
  or (
    public.ebd_role() = 'student'
    and (
      owner_id = auth.uid()::text
      or payload_json->>'userId' = auth.uid()::text
      or (
        kind = 'room'
        and (
          coalesce(payload_json->'ageGroups', '[]'::jsonb) = '[]'::jsonb
          or payload_json->>'ageGroup' is null
          or payload_json->>'ageGroup' = ''
          or payload_json->>'ageGroup' = 'Livre'
          or payload_json->>'ageGroup' = public.ebd_age_group()
          or payload_json->>'name' = any(public.ebd_room_ids())
          or external_id = any(public.ebd_room_ids())
        )
      )
      or (
        kind = 'lesson'
        and coalesce((payload_json->>'published')::boolean, true) = true
        and (
          payload_json->>'room' = any(public.ebd_room_ids())
          or payload_json->>'roomId' = any(public.ebd_room_ids())
          or room_id = any(public.ebd_room_ids())
        )
      )
      or (
        kind = 'notification'
        and visibility = 'public'
        and coalesce(payload_json->>'role', 'student') = 'student'
      )
      or (
        kind = 'attendance'
        and visibility = 'public'
        and (
          payload_json->>'room' = any(public.ebd_room_ids())
          or payload_json->>'roomId' = any(public.ebd_room_ids())
          or room_id = any(public.ebd_room_ids())
          or payload_json->>'type' = 'call_open'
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
  public.ebd_role() = 'admin'
  or (
    public.ebd_role() = 'teacher'
    and kind in ('lesson','room','user','submission','assessment','attendance','notification','notification_state','push_subscription')
    and coalesce(payload_json->>'role', 'student') not in ('admin','teacher')
  )
  or (
    public.ebd_role() = 'student'
    and kind in ('submission','attendance','notification','notification_state','push_subscription')
    and (owner_id = auth.uid()::text or payload_json->>'userId' = auth.uid()::text)
    and (
      kind <> 'notification'
      or (
        coalesce(payload_json->>'role', '') = 'teacher'
        and coalesce(payload_json->>'type', '') in ('room_join','student_presence','activity_submission')
      )
    )
  )
);

drop policy if exists records_update_policy on public.ebd_records;
create policy records_update_policy
on public.ebd_records for update
to authenticated
using (
  public.ebd_role() = 'admin'
  or (
    public.ebd_role() = 'teacher'
    and kind <> 'system_config'
    and (
      owner_id = auth.uid()::text
      or payload_json->>'creatorId' = auth.uid()::text
      or kind in ('submission','assessment','attendance','notification')
    )
  )
  or (
    public.ebd_role() = 'student'
    and kind in ('submission','attendance','notification_state','push_subscription')
    and (owner_id = auth.uid()::text or payload_json->>'userId' = auth.uid()::text)
  )
)
with check (
  public.ebd_role() = 'admin'
  or owner_id = auth.uid()::text
  or payload_json->>'creatorId' = auth.uid()::text
  or payload_json->>'userId' = auth.uid()::text
);

drop policy if exists records_delete_policy on public.ebd_records;
create policy records_delete_policy
on public.ebd_records for delete
to authenticated
using (
  public.ebd_role() = 'admin'
  or (
    public.ebd_role() = 'teacher'
    and kind in ('lesson','room','submission','assessment','attendance','notification')
    and (owner_id = auth.uid()::text or payload_json->>'creatorId' = auth.uid()::text)
  )
);

drop policy if exists profiles_select_policy on public.profiles;
create policy profiles_select_policy
on public.profiles for select
to authenticated
using (
  id = auth.uid()
  or public.ebd_role() = 'admin'
  or (
    public.ebd_role() = 'teacher'
    and role = 'student'
    and (
      room = any(public.ebd_room_ids())
      or room_ids && public.ebd_room_ids()
    )
  )
);

drop policy if exists profiles_update_policy on public.profiles;
create policy profiles_update_policy
on public.profiles for update
to authenticated
using (id = auth.uid() or public.ebd_role() = 'admin')
with check (id = auth.uid() or public.ebd_role() = 'admin');

create or replace function public.ebd_admin_create_user(payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  caller_role text;
  caller_rooms text[];
  new_user_id uuid;
  user_email text := lower(trim(payload->>'email'));
  user_password text := payload->>'password';
  user_name text := trim(coalesce(payload->>'name', ''));
  user_role text := coalesce(payload->>'role', 'student');
  user_room text := coalesce(payload->>'room', '');
  user_first_access boolean := coalesce(nullif(payload->>'firstAccess','')::boolean, true);
  user_rooms text[] := case
    when jsonb_typeof(payload->'roomIds') = 'array'
      then array(select jsonb_array_elements_text(payload->'roomIds'))
    when user_room <> ''
      then array[user_room]
    else '{}'::text[]
  end;
begin
  select role, coalesce(nullif(room_ids, '{}'::text[]), case when room is null or room = '' then '{}'::text[] else array[room] end)
  into caller_role, caller_rooms
  from public.profiles
  where id = auth.uid();

  if caller_role not in ('admin','teacher') then
    raise exception 'Sem permissao para criar usuarios.';
  end if;
  if caller_role = 'teacher' and user_role <> 'student' then
    raise exception 'Professor cria apenas alunos.';
  end if;
  if user_email = '' or user_name = '' then
    raise exception 'Nome e e-mail sao obrigatorios.';
  end if;
  if user_role not in ('admin','teacher','student') then
    raise exception 'Perfil invalido.';
  end if;
  if caller_role = 'teacher' and not (user_rooms && caller_rooms) then
    raise exception 'Professor so cria alunos nas suas salas.';
  end if;

  if payload ? 'id' and nullif(payload->>'id','') is not null then
    select id into new_user_id from auth.users where id = (payload->>'id')::uuid limit 1;
  end if;
  if new_user_id is null then
    select id into new_user_id from auth.users where email = user_email limit 1;
  end if;
  if new_user_id is null then
    if user_password is null or length(user_password) < 6 then
      raise exception 'Senha valida e obrigatoria para novo usuario.';
    end if;
    new_user_id := gen_random_uuid();
    insert into auth.users (
      id, instance_id, aud, role, email, encrypted_password,
      email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
      created_at, updated_at, confirmation_token, email_change,
      email_change_token_new, recovery_token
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
        'roomIds', user_rooms,
        'firstAccess', user_first_access
      ),
      now(), now(), '', '', '', ''
    );
    insert into auth.identities (
      id, user_id, identity_data, provider, provider_id,
      last_sign_in_at, created_at, updated_at
    )
    values (
      new_user_id,
      new_user_id,
      jsonb_build_object('sub', new_user_id::text, 'email', user_email, 'email_verified', true),
      'email',
      user_email,
      now(), now(), now()
    )
    on conflict (provider, provider_id) do nothing;
  else
    update auth.users
    set email = user_email,
        encrypted_password = case
          when user_password is not null and length(user_password) >= 6
            then crypt(user_password, gen_salt('bf'))
          else encrypted_password
        end,
        raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) ||
          jsonb_build_object('name', user_name, 'role', user_role, 'room', user_room, 'roomIds', user_rooms, 'firstAccess', user_first_access),
        updated_at = now()
    where id = new_user_id;
  end if;

  update auth.identities
  set provider_id = user_email,
      identity_data = coalesce(identity_data, '{}'::jsonb) ||
        jsonb_build_object('sub', new_user_id::text, 'email', user_email, 'email_verified', true),
      updated_at = now()
  where user_id = new_user_id and provider = 'email';

  insert into public.profiles (
    id, email, name, role, room, room_ids, avatar, age_group, birth_date, country
  )
  values (
    new_user_id,
    user_email,
    user_name,
    user_role,
    user_room,
    user_rooms,
    coalesce(payload->>'avatar',''),
    nullif(payload->>'ageGroup',''),
    nullif(payload->>'birthDate','')::date,
    coalesce(payload->>'country','Brasil')
  )
  on conflict (id) do update set
    email = excluded.email,
    name = excluded.name,
    role = excluded.role,
    room = excluded.room,
    room_ids = excluded.room_ids,
    avatar = excluded.avatar,
    age_group = excluded.age_group,
    birth_date = excluded.birth_date,
    country = excluded.country,
    updated_at = now();

  insert into public.ebd_records (
    external_id, kind, owner_id, room_id, status, visibility, payload_json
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
        'roomIds', user_rooms,
        'firstAccess', user_first_access
      )
  )
  on conflict (external_id) do update set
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
      'roomIds', user_rooms,
      'avatar', coalesce(payload->>'avatar',''),
      'ageGroup', payload->>'ageGroup',
      'firstAccess', user_first_access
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
declare caller_role text;
begin
  select role into caller_role from public.profiles where id = auth.uid();
  if caller_role not in ('admin','teacher') then
    raise exception 'Sem permissao para redefinir acesso.';
  end if;
  if new_password is null or length(new_password) < 6 then
    raise exception 'Senha temporaria invalida.';
  end if;
  update auth.users
  set encrypted_password = crypt(new_password, gen_salt('bf')),
      raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) || jsonb_build_object('firstAccess', first_access),
      updated_at = now()
  where id = target_user_id;
  if not found then raise exception 'Usuario nao encontrado.'; end if;
  update public.ebd_records
  set payload_json = payload_json || jsonb_build_object('firstAccess', first_access, 'accessResetAt', now()),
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
declare caller_role text;
begin
  select role into caller_role from public.profiles where id = auth.uid();
  if caller_role <> 'admin' then raise exception 'Apenas admin exclui usuarios.'; end if;
  if target_user_id = auth.uid() then raise exception 'Voce nao pode excluir o proprio usuario logado.'; end if;
  delete from public.ebd_records
  where external_id = target_user_id::text
     or payload_json->>'userId' = target_user_id::text
     or owner_id = target_user_id::text;
  delete from public.profiles where id = target_user_id;
  delete from auth.users where id = target_user_id;
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.ebd_request_password_reset(user_email text)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  target_user record;
  request_id text;
begin
  user_email := lower(trim(coalesce(user_email, '')));
  if user_email = '' then
    raise exception 'Informe o e-mail cadastrado.';
  end if;

  select u.id, u.email, coalesce(p.name, u.email) as name
  into target_user
  from auth.users u
  left join public.profiles p on p.id = u.id
  where lower(u.email) = user_email
  limit 1;

  if target_user.id is not null then
    request_id := 'password-reset-' || target_user.id::text;
    insert into public.ebd_records (
      external_id, kind, owner_id, room_id, status, visibility, payload_json
    )
    values (
      request_id,
      'password_reset_request',
      target_user.id::text,
      null,
      'pending',
      'private',
      jsonb_build_object(
        'id', request_id,
        'userId', target_user.id::text,
        'email', target_user.email,
        'name', target_user.name,
        'status', 'pending',
        'requestedAt', now()
      )
    )
    on conflict (external_id) do update set
      status = 'pending',
      payload_json = excluded.payload_json,
      updated_at = now();
  end if;

  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.ebd_change_own_password(
  current_password text,
  new_password text
)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  current_hash text;
begin
  if auth.uid() is null then
    raise exception 'Usuario nao autenticado.';
  end if;
  if current_password is null or current_password = '' then
    raise exception 'Informe a senha atual.';
  end if;
  if new_password is null or length(new_password) < 10 then
    raise exception 'A nova senha precisa ter no minimo 10 caracteres.';
  end if;

  select encrypted_password into current_hash from auth.users where id = auth.uid();
  if current_hash is null or crypt(current_password, current_hash) <> current_hash then
    raise exception 'Senha atual incorreta.';
  end if;

  update auth.users
  set encrypted_password = crypt(new_password, gen_salt('bf')),
      raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) || jsonb_build_object('firstAccess', false),
      updated_at = now()
  where id = auth.uid();

  update public.ebd_records
  set payload_json = payload_json || jsonb_build_object('firstAccess', false, 'passwordChangedAt', now()),
      updated_at = now()
  where external_id = auth.uid()::text and kind = 'user';

  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.ebd_upsert_record(
  record_kind text,
  record_payload jsonb,
  record_body jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  caller_role text := public.ebd_role();
  external text := coalesce(record_body->>'external_id', record_payload->>'id', gen_random_uuid()::text);
  owner text := coalesce(record_body->>'owner_id', record_payload->>'ownerId', record_payload->>'creatorId', auth.uid()::text);
  room text := coalesce(record_body->>'room_id', record_payload->>'roomId', record_payload->>'room');
  record_status text := coalesce(record_body->>'status', record_payload->>'status', 'active');
  record_visibility text := coalesce(record_body->>'visibility', record_payload->>'visibility', 'private');
  saved public.ebd_records;
begin
  if auth.uid() is null then
    raise exception 'Usuario nao autenticado.';
  end if;
  if record_kind is null or record_kind = '' then
    raise exception 'Tipo de registro invalido.';
  end if;

  if caller_role = 'admin' then
    null;
  elsif caller_role = 'teacher' then
    if record_kind not in ('lesson','room','user','submission','assessment','attendance','notification','notification_state','push_subscription','password_reset_request') then
      raise exception 'Professor nao pode salvar este tipo de registro.';
    end if;
    if coalesce(record_payload->>'role', 'student') in ('admin','teacher') and record_kind = 'user' then
      raise exception 'Professor cria apenas alunos.';
    end if;
  elsif caller_role = 'student' then
    if record_kind not in ('submission','attendance','notification','notification_state','push_subscription') then
      raise exception 'Aluno nao pode salvar este tipo de registro.';
    end if;
    if record_kind = 'notification' and (
      coalesce(record_payload->>'role', '') <> 'teacher'
      or coalesce(record_payload->>'type', '') not in ('room_join','student_presence','activity_submission')
    ) then
      raise exception 'Aluno so pode notificar professores sobre entrada, presenca e entrega.';
    end if;
    if owner <> auth.uid()::text and coalesce(record_payload->>'userId','') <> auth.uid()::text then
      raise exception 'Aluno so pode salvar seus proprios registros.';
    end if;
    owner := auth.uid()::text;
  else
    raise exception 'Perfil sem permissao para salvar registros.';
  end if;

  insert into public.ebd_records (
    external_id, kind, owner_id, room_id, status, visibility, payload_json
  )
  values (
    external,
    record_kind,
    owner,
    room,
    record_status,
    record_visibility,
    record_payload || jsonb_build_object('id', external)
  )
  on conflict (external_id) do update set
    kind = excluded.kind,
    owner_id = excluded.owner_id,
    room_id = excluded.room_id,
    status = excluded.status,
    visibility = excluded.visibility,
    payload_json = excluded.payload_json,
    updated_at = now()
  returning * into saved;

  return jsonb_build_object(
    'id', saved.id,
    'externalId', saved.external_id,
    'kind', saved.kind,
    'ownerId', saved.owner_id,
    'roomId', saved.room_id,
    'status', saved.status,
    'visibility', saved.visibility,
    'payload', saved.payload_json,
    'createdAt', saved.created_at,
    'updatedAt', saved.updated_at
  );
end;
$$;

grant execute on function public.ebd_admin_create_user(jsonb) to authenticated;
grant execute on function public.ebd_admin_reset_user_password(uuid, text, boolean) to authenticated;
grant execute on function public.ebd_admin_delete_user(uuid) to authenticated;
grant execute on function public.ebd_request_password_reset(text) to anon, authenticated;
grant execute on function public.ebd_change_own_password(text, text) to authenticated;
grant execute on function public.ebd_upsert_record(text, jsonb, jsonb) to authenticated;

do $$
declare
  admin_id uuid;
begin
  select id into admin_id from auth.users where email = 'admin@ipv.com.br' limit 1;
  if admin_id is null then
    admin_id := gen_random_uuid();
    insert into auth.users (
      id, instance_id, aud, role, email, encrypted_password,
      email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
      created_at, updated_at, confirmation_token, email_change,
      email_change_token_new, recovery_token
    )
    values (
      admin_id,
      '00000000-0000-0000-0000-000000000000',
      'authenticated',
      'authenticated',
      'admin@ipv.com.br',
      crypt('ALTERE_ESTA_SENHA_ANTES_DE_EXECUTAR', gen_salt('bf')),
      now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      jsonb_build_object('name','Administrador EBD Vida','role','admin','room','Todas as salas','roomIds','[]'::jsonb,'firstAccess',false),
      now(), now(), '', '', '', ''
    );
    insert into auth.identities (
      id, user_id, identity_data, provider, provider_id,
      last_sign_in_at, created_at, updated_at
    )
    values (
      admin_id,
      admin_id,
      jsonb_build_object('sub', admin_id::text, 'email', 'admin@ipv.com.br', 'email_verified', true),
      'email',
      'admin@ipv.com.br',
      now(), now(), now()
    )
    on conflict (provider, provider_id) do nothing;
  else
    update auth.users
    set raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) ||
          jsonb_build_object('name','Administrador EBD Vida','role','admin','room','Todas as salas','roomIds','[]'::jsonb,'firstAccess',false),
        email_confirmed_at = coalesce(email_confirmed_at, now()),
        updated_at = now()
    where id = admin_id;
  end if;

  insert into public.profiles (id, email, name, role, room, room_ids, avatar, age_group, country)
  values (admin_id, 'admin@ipv.com.br', 'Administrador EBD Vida', 'admin', 'Todas as salas', '{}'::text[], '', 'Adulto', 'Brasil')
  on conflict (id) do update set
    email = excluded.email,
    name = excluded.name,
    role = excluded.role,
    room = excluded.room,
    room_ids = excluded.room_ids,
    age_group = excluded.age_group,
    updated_at = now();

  insert into public.ebd_records (external_id, kind, owner_id, room_id, status, visibility, payload_json)
  values (
    admin_id::text,
    'user',
    admin_id::text,
    'Todas as salas',
    'active',
    'private',
    jsonb_build_object(
      'id', admin_id::text,
      'email', 'admin@ipv.com.br',
      'name', 'Administrador EBD Vida',
      'role', 'admin',
      'room', 'Todas as salas',
      'roomIds', '[]'::jsonb,
      'ageGroup', 'Adulto',
      'firstAccess', false
    )
  )
  on conflict (external_id) do update set
    payload_json = excluded.payload_json,
    updated_at = now();
end;
$$;

notify pgrst, 'reload schema';

select
  'web-crud-final aplicado' as status,
  exists(select 1 from pg_proc where proname = 'ebd_admin_create_user') as create_user_rpc,
  exists(select 1 from pg_proc where proname = 'ebd_admin_reset_user_password') as reset_password_rpc,
  exists(select 1 from pg_proc where proname = 'ebd_admin_delete_user') as delete_user_rpc,
  exists(select 1 from pg_proc where proname = 'ebd_request_password_reset') as request_password_reset_rpc,
  exists(select 1 from pg_proc where proname = 'ebd_change_own_password') as change_own_password_rpc,
  exists(select 1 from pg_proc where proname = 'ebd_upsert_record') as upsert_record_rpc;


