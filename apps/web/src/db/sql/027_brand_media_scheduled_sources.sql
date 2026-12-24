-- Phase 4: scheduled Brand & Media sources (YouTube now; Google News id reserved).

alter table mentions drop constraint if exists mentions_source_check;
alter table mentions add constraint mentions_source_check
  check (source in ('x', 'threads', 'instagram', 'tiktok', 'youtube', 'google_news'));

alter table source_status drop constraint if exists source_status_source_check;
alter table source_status add constraint source_status_source_check
  check (source in ('x', 'threads', 'instagram', 'tiktok', 'youtube', 'google_news'));

alter table source_cursors drop constraint if exists source_cursors_source_check;
alter table source_cursors add constraint source_cursors_source_check
  check (source in ('x', 'threads', 'instagram', 'tiktok', 'youtube', 'google_news'));

alter table project_settings drop constraint if exists project_settings_enabled_sources_check;
alter table project_settings add constraint project_settings_enabled_sources_check
  check (
    enabled_sources <@ array['x', 'threads', 'instagram', 'tiktok', 'youtube', 'google_news']::text[]
  );

alter table mentions
  add column story_cluster_key text,
  add column story_outlet_count integer not null default 1
    check (story_outlet_count >= 1);

create unique index if not exists mentions_story_cluster_per_project_idx
  on mentions (customer_id, project_id, story_cluster_key)
  where story_cluster_key is not null;

grant insert (story_cluster_key, story_outlet_count) on mentions to worker_role;
grant update (story_cluster_key, story_outlet_count) on mentions to worker_role;