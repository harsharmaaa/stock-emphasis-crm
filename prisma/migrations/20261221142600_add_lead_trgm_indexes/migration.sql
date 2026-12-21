-- PostgreSQL pg_trgm GIN indexes for fast case-insensitive ILIKE '%...%' lead search.
-- IMPORTANT: CREATE INDEX CONCURRENTLY cannot run inside a transaction block.
-- Apply with psql (outside a transaction) or Neon SQL Editor (each statement individually).

CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX CONCURRENTLY IF NOT EXISTS "Lead_name_trgm_idx" ON "Lead" USING GIN ("name" gin_trgm_ops);
CREATE INDEX CONCURRENTLY IF NOT EXISTS "Lead_mobile_trgm_idx" ON "Lead" USING GIN ("mobile" gin_trgm_ops);
CREATE INDEX CONCURRENTLY IF NOT EXISTS "Lead_email_trgm_idx" ON "Lead" USING GIN ("email" gin_trgm_ops);
CREATE INDEX CONCURRENTLY IF NOT EXISTS "Lead_city_trgm_idx" ON "Lead" USING GIN ("city" gin_trgm_ops);
