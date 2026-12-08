-- 케이크 재고 앱 공유용 Supabase 설정. Supabase 대시보드 → SQL Editor 에 통째로 붙여넣고 Run.
-- 표는 직접 못 건드리게 막고(RLS, 정책 없음), 매장 코드를 아는 앱만 아래 두 함수로 읽고 쓴다.
create table if not exists cake_events (
  seq bigserial primary key,
  store text not null,
  id text not null,
  type text not null,
  data jsonb not null default '{}',
  who text,
  ts bigint not null,
  created_at timestamptz not null default now(),
  unique (store, id)
);
alter table cake_events enable row level security;
revoke all on cake_events from anon, authenticated;

create or replace function cake_get(p_store text, p_since bigint)
returns table (seq bigint, id text, type text, data jsonb, who text, ts bigint)
language sql security definer set search_path = public as $$
  select e.seq, e.id, e.type, e.data, e.who, e.ts from cake_events e
  where length(p_store) >= 12 and e.store = p_store and e.seq > p_since
  order by e.seq limit 1000
$$;

create or replace function cake_add(p_store text, p_events jsonb)
returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if length(p_store) < 12 then raise exception 'store code too short'; end if;
  if jsonb_array_length(p_events) > 500 then raise exception 'too many events'; end if;
  insert into cake_events (store, id, type, data, who, ts)
  select p_store, e->>'id', e->>'type', coalesce(e->'data', '{}'::jsonb), left(e->>'who', 40), (e->>'ts')::bigint
  from jsonb_array_elements(p_events) e
  on conflict (store, id) do nothing;
  get diagnostics n = row_count;
  return n;
end $$;

revoke all on function cake_get(text, bigint) from public;
revoke all on function cake_add(text, jsonb) from public;
grant execute on function cake_get(text, bigint) to anon;
grant execute on function cake_add(text, jsonb) to anon;
