-- Worker poll and Pantau triage complete must persist frasa pemicu on mentions.
-- Migration 019 narrowed worker_role to column-level UPDATE on mentions; 029 added
-- columns without grants (production hit permission denied for worker writes).
grant update (negative_trigger_phrases, negative_trigger_attempts) on mentions to worker_role;