# Arquitetura do EBD Vida

`GitHub Pages (frontend estático) -> Supabase Auth/Postgres/RLS`

- `src/domain`: entidades, atividades e políticas de negócio.
- `src/services`: integração Supabase/HTTP, armazenamento e importação.
- `src/repositories`: comunicação com registros persistidos.
- `src/controllers`: coordenação da interface Alpine.js.
- `supabase/bootstrap.sql`: banco, RLS, seed e admin inicial.
- `supabase/functions/keepalive`: Edge Function para manter atividade no projeto.

A `anon key` do Supabase pode ficar no frontend porque as regras de segurança ficam no banco via RLS. A `service_role key` nunca deve ir para `config.js`; use apenas em Edge Functions/Secrets do Supabase.
