-- Per-mention negative trigger words/phrases (MediaPulse parity). Tenant isolation via mentions RLS.
alter table mentions
  add column if not exists negative_trigger_phrases text[] not null default '{}',
  add column if not exists negative_trigger_attempts smallint not null default 0;