-- Per-project, per-topic crisis rules and manual overrides (Phase 5).

create table project_topic_crisis (
  project_id uuid not null references projects (id) on delete cascade,
  customer_id uuid not null references customers (id) on delete cascade,
  topic_id text not null,
  waspada_rule jsonb not null,
  crisis_rule jsonb not null,
  manual_status text,
  updated_at timestamptz not null default now(),
  primary key (project_id, topic_id),
  constraint project_topic_crisis_manual_status_check
    check (manual_status is null or manual_status in ('crisis', 'waspada', 'normal'))
);

create index project_topic_crisis_customer_idx on project_topic_crisis (customer_id, project_id);

alter table project_topic_crisis enable row level security;
alter table project_topic_crisis force row level security;

grant select, insert, update, delete on project_topic_crisis to app_user;

create policy project_topic_crisis_tenant on project_topic_crisis to app_user
  using (customer_id = current_setting('app.customer_id', true)::uuid)
  with check (customer_id = current_setting('app.customer_id', true)::uuid);