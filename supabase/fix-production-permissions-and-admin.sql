-- EBD Vida - reparo de producao
-- Execute no Supabase Web > SQL Editor.
-- 1) Corrige permissao para notificacoes aluno -> professor.
-- 2) Garante leitura historica de notificacoes.
-- 3) Permite attendance/chamada para alunos.
-- 4) Opcional: redefina a senha do admin no bloco final.

create extension if not exists pgcrypto;

alter table public.ebd_records enable row level security;
alter table public.profiles enable row level security;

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
      or kind in ('room', 'user', 'submission', 'assessment', 'attendance', 'notification')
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
    'external_id', saved.external_id,
    'kind', saved.kind,
    'payload_json', saved.payload_json
  );
end;
$$;

grant execute on function public.ebd_upsert_record(text, jsonb, jsonb) to authenticated;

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

-- OPCIONAL: descomente e troque a senha abaixo se o admin foi resetado por um script antigo.
-- update auth.users
-- set encrypted_password = crypt('TROQUE_AQUI_PELA_NOVA_SENHA_ADMIN', gen_salt('bf')),
--     email_confirmed_at = coalesce(email_confirmed_at, now()),
--     updated_at = now()
-- where email = 'admin@ipv.com.br';
