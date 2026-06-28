# EBD Vida — PWA gamificada

Plataforma responsiva para aulas da Escola Bíblica Dominical, com Administrador, Professor e Aluno.

## Arquitetura atual

`GitHub Pages -> Supabase Auth + Postgres + RLS`

O frontend fica estático. O login, banco de dados, permissões e persistência ficam no Supabase.

## O que está implementado

- Login por Supabase Auth.
- Banco `public.ebd_records` para aulas, usuários, salas, respostas, notas, presença e configurações.
- RLS para separar admin, professor e aluno.
- Fluxo por sala: crie/edite a sala, personalize imagem/icone, entre nela e cadastre aulas vinculadas a essa sala.
- Aula ao vivo vinculada a sala e ao professor criador; professores e alunos acessam pela sala.
- Cadastro específico por tipo de atividade: quiz, verdadeiro/falso, completar frase, caça-palavras, caça-versículo, ordenar eventos, relacionar colunas, resposta com imagem, reflexão aberta e missão prática.
- Caça-palavras com grade gerada automaticamente, letras aleatórias, seleção por mouse/toque e destaque de acertos.
- Correção automática para quiz, verdadeiro/falso, completar frase e caça-palavras.
- Importação CSV/JSON com o mesmo contrato do editor.
- PWA, acessibilidade, notificações e tooltips.

## 1. Criar o banco no Supabase

1. Crie um projeto no Supabase.
2. Abra **SQL Editor**.
3. Execute o arquivo mestre [supabase/bootstrap.sql](./supabase/bootstrap.sql).
4. Execute tambem [supabase/crud-guarantee.sql](./supabase/crud-guarantee.sql).

Esse SQL cria o banco completo: tabelas, policies RLS, triggers, funções SQL, seeds, admin inicial, manifesto das Edge Functions e keepalive interno opcional via `pg_cron` quando disponível.

O `crud-guarantee.sql` reforca as policies de CRUD e cria RPCs seguras para criar usuario, redefinir senha e excluir usuario mesmo se a Edge Function ainda nao estiver publicada.

Admin inicial criado pelo SQL:

```text
E-mail: admin@ipv.com.br
Senha: defina uma senha temporária forte antes de executar o SQL público
```

Depois de testar, troque essa senha no Supabase.

## 2. Configurar o frontend

No Supabase, copie:

- Project URL
- anon public key

Edite [config.js](./config.js):

```js
window.EBD_CONFIG = {
  supabaseUrl: "https://SEU-PROJETO.supabase.co",
  supabaseAnonKey: "SUA_SUPABASE_ANON_KEY",
};
```

A `anon key` pode ficar no frontend. Ela nao e uma chave administrativa. A seguranca real esta nas politicas RLS do banco.

Nunca coloque a `service_role key` no frontend.

## 3. Supabase Web sem CLI

Se voce esta usando apenas o painel do Supabase, execute no SQL Editor:

1. [supabase/bootstrap.sql](./supabase/bootstrap.sql), se o banco ainda nao foi criado.
2. [supabase/web-crud-final.sql](./supabase/web-crud-final.sql), para garantir CRUD de usuarios, reset de senha, exclusao, RLS, varias salas por usuario e filtro por faixa etaria.

O frontend usa as RPCs `ebd_admin_create_user`, `ebd_admin_reset_user_password`, `ebd_admin_delete_user`, `ebd_request_password_reset` e `ebd_change_own_password`. Esse arquivo SQL tambem executa `notify pgrst, 'reload schema'`; se o Supabase ainda responder 404 em `/rpc/ebd_admin_create_user`, aguarde alguns segundos e recarregue o app com cache limpo.

## 4. Edge Functions

Edge Functions:

- [supabase/functions/keepalive/index.ts](./supabase/functions/keepalive/index.ts): mantem atividade e registra `keepalive_logs`.
- [supabase/functions/admin-users/index.ts](./supabase/functions/admin-users/index.ts): permite que admin/professor criem usuarios no Supabase Auth sem expor `service_role` no frontend.

Para publicar pelo Supabase CLI:

```bash
supabase functions deploy keepalive
supabase functions deploy admin-users
```

No arquivo [supabase/config.toml](./supabase/config.toml), `admin-users` usa `verify_jwt = false` porque a propria function valida o token. Isso evita erro de CORS no preflight `OPTIONS`.

O SQL registra o manifesto das Edge Functions em `public.edge_function_manifest`, mas o Supabase nao permite criar/deployar Edge Function apenas com SQL. O deploy dos arquivos `.ts` ainda precisa ser feito pelo Supabase CLI/painel.

Configure os secrets da function:

```bash
supabase secrets set SUPABASE_URL=https://SEU-PROJETO.supabase.co
supabase secrets set SUPABASE_SERVICE_ROLE_KEY=SUA_SERVICE_ROLE_KEY
```

Depois agende uma chamada periodica para:

```text
https://SEU-PROJETO.functions.supabase.co/keepalive
```

Pode ser pelo painel do Supabase, GitHub Actions, cron-job.org ou outro agendador HTTP.

## 4. Testar localmente

```bash
npm run serve
```

Acesse:

```text
http://localhost:8080
```

## 5. Publicar no GitHub Pages

1. Envie a pasta raiz para um repositorio GitHub.
2. Ative **Settings -> Pages**.
3. Publique a branch principal pela pasta raiz.
4. Confirme que `config.js` tem `supabaseUrl` e `supabaseAnonKey`.

## Importação

Use:

- [samples/aula-exemplo.json](./samples/aula-exemplo.json)
- [samples/importacao-demo-completa.json](./samples/importacao-demo-completa.json)
- [samples/aulas-template.csv](./samples/aulas-template.csv)
- [docs/ACTIVITY-SCHEMA.md](./docs/ACTIVITY-SCHEMA.md)

## Testes

```bash
npm test
```

