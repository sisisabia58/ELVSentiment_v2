-- Project lens and keyword roles for Phase 3 lens foundations.

alter table projects
  add column lens text not null default 'customer_voice';

alter table projects
  add constraint projects_lens_check
  check (lens in ('customer_voice', 'brand_media'));

alter table keyword_variants
  add column keyword_role text not null default 'brand';

alter table keyword_variants
  add constraint keyword_variants_keyword_role_check
  check (keyword_role in ('brand', 'product', 'spokesperson', 'competitor'));

alter table mention_keyword_associations
  add column keyword_role text not null default 'brand';

alter table mention_keyword_associations
  add constraint mention_keyword_associations_keyword_role_check
  check (keyword_role in ('brand', 'product', 'spokesperson', 'competitor'));

update mention_keyword_associations mka
  set keyword_role = kv.keyword_role
  from keyword_variants kv
  where kv.project_id = mka.project_id
    and kv.customer_id = mka.customer_id
    and kv.text = mka.keyword_text;