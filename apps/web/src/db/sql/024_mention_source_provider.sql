alter table mentions
  add column source_provider text;

alter table mentions
  add constraint mentions_source_provider_check
  check (source_provider is null or source_provider = 'scrapeatlas');

grant insert (source_provider) on mentions to worker_role;
