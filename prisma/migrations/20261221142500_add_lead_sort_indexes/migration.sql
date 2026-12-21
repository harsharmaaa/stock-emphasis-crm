-- Add composite updatedAt sort indexes on Lead for 100k+ lead list pagination
CREATE INDEX IF NOT EXISTS "Lead_allotToId_updatedAt_idx" ON "Lead"("allotToId", "updatedAt" DESC);
CREATE INDEX IF NOT EXISTS "Lead_allotToId_status_updatedAt_idx" ON "Lead"("allotToId", "status", "updatedAt" DESC);
CREATE INDEX IF NOT EXISTS "Lead_teamId_updatedAt_idx" ON "Lead"("teamId", "updatedAt" DESC);
CREATE INDEX IF NOT EXISTS "Lead_updatedAt_createdAt_idx" ON "Lead"("updatedAt" DESC, "createdAt" DESC);
