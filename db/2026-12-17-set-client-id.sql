-- 2026-12-17 audit H8: a set sent twice (weak signal: the server saved it but the phone never heard back, so the
-- queue sends it again) must be saved only once. The phone now makes a uuid per set (store.jsx logSet); the DB keeps
-- it unique, a second insert fails with 23505 and the queue drops it (store.jsx `permanent`).
-- NOT APPLIED YET. After applying: refresh the Data API schema cache (Neon Console -> Data API, or MCP update_data_api).
alter table public.set_logs add column if not exists client_id uuid;
create unique index if not exists set_logs_client_id_key on public.set_logs (client_id);
-- Undo: drop index set_logs_client_id_key; alter table public.set_logs drop column client_id;
