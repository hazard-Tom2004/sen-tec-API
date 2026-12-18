BEGIN;

DROP INDEX IF EXISTS "WordCard_isActive_availability_sortOrder_idx";
DROP INDEX IF EXISTS "Board_availability_isActive_sortOrder_idx";

ALTER TABLE "WordCard" DROP COLUMN IF EXISTS "availability";
ALTER TABLE "Board" DROP COLUMN IF EXISTS "availability";

DROP TYPE IF EXISTS "ContentAvailability";

CREATE INDEX IF NOT EXISTS "WordCard_isActive_sortOrder_idx" ON "WordCard"("isActive", "sortOrder");
CREATE INDEX IF NOT EXISTS "Board_isActive_sortOrder_idx" ON "Board"("isActive", "sortOrder");

COMMIT;
