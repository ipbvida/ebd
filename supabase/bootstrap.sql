-- EBD Vida - Supabase bootstrap
-- Execute este arquivo uma vez no SQL Editor do Supabase.
--
-- Este e o arquivo mestre do banco:
-- - cria tabelas
-- - cria funcoes SQL
-- - cria triggers
-- - cria RLS/policies
-- - cria usuario admin inicial
-- - cria seeds iniciais
-- - cria keepalive SQL
-- - registra manifesto das Edge Functions
--
-- Observacao importante:
-- Supabase Edge Functions sao arquivos TypeScript deployados fora do SQL.
-- Este SQL cria tudo que as Edge Functions precisam no banco e registra
-- o manifesto delas em public.edge_function_manifest, mas o deploy dos
-- arquivos em supabase/functions/* ainda precisa ser feito pelo Supabase.
--
-- Admin inicial:
--   email: admin@ipv.com.br
--   senha: defina uma senha temporária forte antes de executar o SQL público

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  name text not null,
  role text not null check (role in ('admin', 'teacher', 'student')),
  room text,
  room_id text,
  avatar text,
  age_group text,
  country text default 'Brasil',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.ebd_records (
  id uuid primary key default gen_random_uuid(),
  external_id text not null unique,
  kind text not null check (
    kind in (
      'lesson',
      'user',
      'room',
      'submission',
      'assessment',
      'attendance',
      'notification','notification_state',
      'profile',
      'system_config',
      'push_subscription'
    )
  ),
  owner_id text,
  room_id text,
  status text not null default 'active',
  visibility text not null default 'private' check (visibility in ('public', 'private')),
  payload_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.keepalive_logs (
  id bigint generated always as identity primary key,
  source text not null default 'edge_function',
  checked_at timestamptz not null default now()
);

create table if not exists public.edge_function_manifest (
  name text primary key,
  purpose text not null,
  path text not null,
  required_secrets text[] not null default '{}',
  public_url_hint text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_touch_updated_at on public.profiles;
create trigger profiles_touch_updated_at
before update on public.profiles
for each row execute function public.touch_updated_at();

drop trigger if exists ebd_records_touch_updated_at on public.ebd_records;
create trigger ebd_records_touch_updated_at
before update on public.ebd_records
for each row execute function public.touch_updated_at();

drop trigger if exists edge_function_manifest_touch_updated_at on public.edge_function_manifest;
create trigger edge_function_manifest_touch_updated_at
before update on public.edge_function_manifest
for each row execute function public.touch_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (
    id,
    email,
    name,
    role,
    room,
    room_id,
    avatar,
    age_group,
    birth_date,
    country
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

create or replace function public.current_profile_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.current_profile_room()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select room from public.profiles where id = auth.uid();
$$;

create or replace function public.keepalive_touch()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  total_records integer;
begin
  insert into public.keepalive_logs(source) values ('edge_function');
  select count(*) into total_records from public.ebd_records;
  return jsonb_build_object(
    'ok', true,
    'checked_at', now(),
    'records', total_records
  );
end;
$$;

alter table public.profiles enable row level security;
alter table public.ebd_records enable row level security;
alter table public.keepalive_logs enable row level security;

drop policy if exists profiles_select_policy on public.profiles;
create policy profiles_select_policy
on public.profiles for select
to authenticated
using (
  id = auth.uid()
  or public.current_profile_role() = 'admin'
  or (
    public.current_profile_role() = 'teacher'
    and role = 'student'
    and room = public.current_profile_room()
  )
);

drop policy if exists profiles_update_policy on public.profiles;
create policy profiles_update_policy
on public.profiles for update
to authenticated
using (id = auth.uid() or public.current_profile_role() = 'admin')
with check (id = auth.uid() or public.current_profile_role() = 'admin');

drop policy if exists records_select_policy on public.ebd_records;
create policy records_select_policy
on public.ebd_records for select
to authenticated
using (
  public.current_profile_role() = 'admin'
  or (
    public.current_profile_role() = 'teacher'
    and (
      visibility = 'public'
      or owner_id = auth.uid()::text
      or payload_json->>'creatorId' = auth.uid()::text
      or kind in ('room', 'user', 'submission', 'assessment', 'attendance','notification')
    )
  )
  or (
    public.current_profile_role() = 'student'
    and (
      owner_id = auth.uid()::text
      or payload_json->>'userId' = auth.uid()::text
      or (
        kind = 'lesson'
        and coalesce((payload_json->>'published')::boolean, true) = true
        and (
          room_id is null
          or room_id = ''
          or room_id = public.current_profile_room()
          or payload_json->>'room' = public.current_profile_room()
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
          room_id is null
          or room_id = ''
          or room_id = public.current_profile_room()
          or payload_json->>'room' = public.current_profile_room()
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
  public.current_profile_role() = 'admin'
  or (
    public.current_profile_role() = 'teacher'
    and kind <> 'system_config'
    and coalesce(payload_json->>'role', 'student') not in ('admin', 'teacher')
  )
  or (
    public.current_profile_role() = 'student'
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
  public.current_profile_role() = 'admin'
  or (
    public.current_profile_role() = 'teacher'
    and kind <> 'system_config'
    and (
      owner_id = auth.uid()::text
      or payload_json->>'creatorId' = auth.uid()::text
      or kind in ('submission', 'assessment', 'attendance','notification')
    )
  )
  or (
    public.current_profile_role() = 'student'
    and kind in ('submission', 'attendance', 'notification_state', 'profile')
    and (owner_id = auth.uid()::text or payload_json->>'userId' = auth.uid()::text)
  )
)
with check (
  public.current_profile_role() = 'admin'
  or owner_id = auth.uid()::text
  or payload_json->>'creatorId' = auth.uid()::text
  or payload_json->>'userId' = auth.uid()::text
);

drop policy if exists records_delete_policy on public.ebd_records;
create policy records_delete_policy
on public.ebd_records for delete
to authenticated
using (public.current_profile_role() = 'admin');

drop policy if exists keepalive_select_admin_policy on public.keepalive_logs;
create policy keepalive_select_admin_policy
on public.keepalive_logs for select
to authenticated
using (public.current_profile_role() = 'admin');

alter table public.edge_function_manifest enable row level security;

drop policy if exists edge_manifest_select_admin_policy on public.edge_function_manifest;
create policy edge_manifest_select_admin_policy
on public.edge_function_manifest for select
to authenticated
using (public.current_profile_role() = 'admin');

-- Usuario admin inicial. Em projetos Supabase novos isso funciona no SQL Editor.
-- Se o Supabase mudar o schema interno de auth, crie o usuario pelo painel
-- Authentication > Users e mantenha o insert em public.profiles abaixo.
do $$
declare
  admin_user_id uuid;
begin
  select id into admin_user_id
  from auth.users
  where email = 'admin@ipv.com.br'
  limit 1;

  if admin_user_id is null then
    admin_user_id := gen_random_uuid();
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
      admin_user_id,
      '00000000-0000-0000-0000-000000000000',
      'authenticated',
      'authenticated',
      'admin@ipv.com.br',
      crypt('ALTERE_ESTA_SENHA_ANTES_DE_EXECUTAR', gen_salt('bf')),
      now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"name":"Administrador EBD Vida","role":"admin","room":"Todas as salas"}'::jsonb,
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
      admin_user_id,
      admin_user_id,
      jsonb_build_object(
        'sub', admin_user_id::text,
        'email', 'admin@ipv.com.br',
        'email_verified', true,
        'phone_verified', false
      ),
      'email',
      'admin@ipv.com.br',
      now(),
      now(),
      now()
    )
    on conflict (provider, provider_id) do nothing;
  end if;

  insert into public.profiles (id, email, name, role, room)
  values (
    admin_user_id,
    'admin@ipv.com.br',
    'Administrador EBD Vida',
    'admin',
    'Todas as salas'
  )
  on conflict (id) do update set
    name = excluded.name,
    role = 'admin',
    room = excluded.room;
end $$;

insert into public.ebd_records (
  external_id,
  kind,
  owner_id,
  room_id,
  status,
  visibility,
  payload_json
)
values
  (
    'room-infantil',
    'room',
    'root-admin',
    '',
    'active',
    'private',
    '{"id":"room-infantil","name":"EBD Infantil","description":"Sala para criancas.","ageGroup":"infantil","teacherIds":[],"studentIds":[],"status":"active"}'
  ),
  (
    'room-teen',
    'room',
    'root-admin',
    '',
    'active',
    'private',
    '{"id":"room-teen","name":"EBD Teen","description":"Sala para adolescentes.","ageGroup":"teen","teacherIds":[],"studentIds":[],"status":"active"}'
  ),
  (
    'room-jovens',
    'room',
    'root-admin',
    '',
    'active',
    'private',
    '{"id":"room-jovens","name":"EBD Jovens","description":"Sala para jovens.","ageGroup":"jovens","teacherIds":[],"studentIds":[],"status":"active"}'
  ),
  (
    'room-adultos',
    'room',
    'root-admin',
    '',
    'active',
    'private',
    '{"id":"room-adultos","name":"EBD Adultos","description":"Sala para adultos.","ageGroup":"adultos","teacherIds":[],"studentIds":[],"status":"active"}'
  ),
  (
    'room-catecumenos',
    'room',
    'root-admin',
    '',
    'active',
    'private',
    '{"id":"room-catecumenos","name":"EBD Catecumenos","description":"Sala para catecumenos.","ageGroup":"catecumenos","teacherIds":[],"studentIds":[],"status":"active"}'
  ),
  (
    'system-defaults',
    'system_config',
    'root-admin',
    '',
    'active',
    'private',
    '{"id":"system-defaults","appName":"EBD Vida","defaultCountry":"Brasil","lessonWeekStartsOn":"sunday","homeworkDueDay":"saturday","status":"active"}'
  )
on conflict (external_id) do update set
  kind = excluded.kind,
  owner_id = excluded.owner_id,
  room_id = excluded.room_id,
  status = excluded.status,
  visibility = excluded.visibility,
  payload_json = excluded.payload_json;

insert into public.edge_function_manifest (
  name,
  purpose,
  path,
  required_secrets,
  public_url_hint
)
values
  (
    'keepalive',
    'Chama public.keepalive_touch() usando service_role para registrar atividade do projeto.',
    'supabase/functions/keepalive/index.ts',
    array['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY'],
    'https://nsbmftgiuvajttxeegyd.functions.supabase.co/keepalive'
  ),
  (
    'admin-users',
    'Cria usuarios no Supabase Auth com permissoes de admin/professor sem expor service_role no frontend.',
    'supabase/functions/admin-users/index.ts',
    array['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY'],
    'https://nsbmftgiuvajttxeegyd.functions.supabase.co/admin-users'
  )
on conflict (name) do update set
  purpose = excluded.purpose,
  path = excluded.path,
  required_secrets = excluded.required_secrets,
  public_url_hint = excluded.public_url_hint;

-- Keepalive interno opcional via pg_cron.
-- Em alguns projetos Supabase a extensao pg_cron pode nao estar habilitada.
-- Se estiver disponivel, isso agenda uma chamada SQL a cada 12 horas.
do $$
begin
  begin
    execute 'create extension if not exists pg_cron with schema extensions';
  exception
    when others then
      raise notice 'pg_cron nao disponivel neste projeto. Use a Edge Function keepalive ou um agendador HTTP externo.';
  end;

  if exists (
    select 1
    from pg_extension
    where extname = 'pg_cron'
  ) then
    begin
      perform cron.unschedule('ebd_vida_keepalive');
    exception
      when others then
        null;
    end;

    begin
      perform cron.schedule(
        'ebd_vida_keepalive',
        '0 */12 * * *',
        'select public.keepalive_touch();'
      );
    exception
      when others then
        raise notice 'Nao foi possivel agendar pg_cron. Use a Edge Function keepalive ou um agendador HTTP externo.';
    end;
  end if;
end $$;

select
  'EBD Vida Supabase bootstrap concluido' as status,
  'admin@ipv.com.br' as admin_email,
  'ALTERE_ESTA_SENHA_ANTES_DE_EXECUTAR' as admin_initial_password,
  count(*) filter (where kind = 'room') as seeded_rooms
from public.ebd_records;


