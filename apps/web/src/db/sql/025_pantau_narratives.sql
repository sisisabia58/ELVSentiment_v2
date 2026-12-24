create table pantau_narratives (
  project_id uuid not null references projects (id) on delete cascade,
  customer_id uuid not null references customers (id) on delete cascade,
  range_key text not null,
  source_key text not null,
  snapshot_hash text not null,
  snapshot_json jsonb not null,
  status text not null default 'pending'
    check (status in ('pending', 'running', 'done', 'failed')),
  failure_code text,
  generated_json jsonb,
  edited_body text,
  reviewed_at timestamptz,
  model text,
  updated_at timestamptz not null default now(),
  primary key (project_id, range_key, source_key)
);

create index pantau_narratives_pending_idx on pantau_narratives (status, updated_at)
  where status in ('pending', 'running');

alter table pantau_narratives enable row level security;
alter table pantau_narratives force row level security;

grant select, insert, update on pantau_narratives to app_user;
grant select, update on pantau_narratives to worker_role;

create policy pantau_narratives_tenant on pantau_narratives to app_user
  using (customer_id = current_setting('app.customer_id', true)::uuid)
  with check (customer_id = current_setting('app.customer_id', true)::uuid);

create policy pantau_narratives_worker_select on pantau_narratives for select to worker_role using (true);
create policy pantau_narratives_worker_update on pantau_narratives for update to worker_role using (true) with check (true);