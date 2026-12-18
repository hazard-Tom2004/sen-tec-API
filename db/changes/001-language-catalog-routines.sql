BEGIN;

DO $$ BEGIN CREATE TYPE "LanguageDirection" AS ENUM ('LTR', 'RTL'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "LanguageScript" AS ENUM ('Latn', 'Guru', 'Arab'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "CardKind" AS ENUM ('WORD', 'PHRASE'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "ContentAvailability" AS ENUM ('LAUNCH', 'LATER'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "SignStatus" AS ENUM ('PENDING_LICENCE', 'APPROVED'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

ALTER TABLE "Language" ADD COLUMN IF NOT EXISTS "direction" "LanguageDirection" NOT NULL DEFAULT 'LTR';
ALTER TABLE "Language" ADD COLUMN IF NOT EXISTS "script" "LanguageScript" NOT NULL DEFAULT 'Latn';
INSERT INTO "Language" ("code", "name", "nativeName", "direction", "script", "enabled", "createdAt") VALUES
  ('en', 'English', 'English', 'LTR', 'Latn', true, now()),
  ('pl', 'Polish', 'Polski', 'LTR', 'Latn', true, now()),
  ('ro', 'Romanian', 'Română', 'LTR', 'Latn', true, now()),
  ('pa', 'Panjabi', 'ਪੰਜਾਬੀ', 'LTR', 'Guru', true, now()),
  ('ur', 'Urdu', 'اردو', 'RTL', 'Arab', true, now()),
  ('ar', 'Arabic', 'العربية', 'RTL', 'Arab', true, now())
ON CONFLICT ("code") DO UPDATE SET
  "name" = EXCLUDED."name", "nativeName" = EXCLUDED."nativeName",
  "direction" = EXCLUDED."direction", "script" = EXCLUDED."script", "enabled" = true;
UPDATE "Language" SET "enabled" = false WHERE "code" NOT IN ('en', 'pl', 'ro', 'pa', 'ur', 'ar');
UPDATE "User" SET "language" = 'en' WHERE "language" NOT IN ('en', 'pl', 'ro', 'pa', 'ur', 'ar');
ALTER TABLE "User" ALTER COLUMN "language" DROP DEFAULT;
CREATE INDEX IF NOT EXISTS "Language_enabled_idx" ON "Language"("enabled");
CREATE INDEX IF NOT EXISTS "User_language_idx" ON "User"("language");

CREATE TABLE IF NOT EXISTS "CardGroup" (
  "id" TEXT NOT NULL, "key" TEXT NOT NULL, "sortOrder" INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT "CardGroup_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "CardGroup_key_key" ON "CardGroup"("key");
CREATE INDEX IF NOT EXISTS "CardGroup_sortOrder_idx" ON "CardGroup"("sortOrder");
CREATE TABLE IF NOT EXISTS "GroupTranslation" (
  "groupId" TEXT NOT NULL, "language" TEXT NOT NULL, "name" TEXT NOT NULL,
  CONSTRAINT "GroupTranslation_pkey" PRIMARY KEY ("groupId", "language")
);
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'GroupTranslation_groupId_fkey') THEN
    ALTER TABLE "GroupTranslation" ADD CONSTRAINT "GroupTranslation_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "CardGroup"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'GroupTranslation_language_fkey') THEN
    ALTER TABLE "GroupTranslation" ADD CONSTRAINT "GroupTranslation_language_fkey" FOREIGN KEY ("language") REFERENCES "Language"("code") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
CREATE INDEX IF NOT EXISTS "GroupTranslation_language_idx" ON "GroupTranslation"("language");

ALTER TABLE "WordCard" ADD COLUMN IF NOT EXISTS "groupId" TEXT;
ALTER TABLE "WordCard" ADD COLUMN IF NOT EXISTS "sortOrder" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "WordCard" ADD COLUMN IF NOT EXISTS "kind" "CardKind" NOT NULL DEFAULT 'WORD';
ALTER TABLE "WordCard" ADD COLUMN IF NOT EXISTS "availability" "ContentAvailability" NOT NULL DEFAULT 'LAUNCH';
ALTER TABLE "WordCard" ADD COLUMN IF NOT EXISTS "personalisable" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "WordCard" ADD COLUMN IF NOT EXISTS "embeddedContentKey" TEXT;
ALTER TABLE "WordCard" ADD COLUMN IF NOT EXISTS "imageVersion" INTEGER;
ALTER TABLE "WordCard" ALTER COLUMN "imagePublicId" DROP NOT NULL;
ALTER TABLE "WordCard" ADD COLUMN IF NOT EXISTS "signStatus" "SignStatus" NOT NULL DEFAULT 'PENDING_LICENCE';
ALTER TABLE "WordCard" ADD COLUMN IF NOT EXISTS "signPublicId" TEXT;
ALTER TABLE "WordCard" ADD COLUMN IF NOT EXISTS "signVersion" INTEGER;

DO $$
DECLARE item RECORD; group_id TEXT; group_key TEXT;
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = 'WordCard' AND column_name = 'category') THEN
    FOR item IN SELECT DISTINCT COALESCE(NULLIF(btrim("category"), ''), 'Uncategorised') AS label FROM "WordCard" LOOP
      group_key := trim(both '-' from regexp_replace(lower(item.label), '[^a-z0-9]+', '-', 'g'));
      IF group_key = '' THEN group_key := 'uncategorised'; END IF;
      SELECT "id" INTO group_id FROM "CardGroup" WHERE "key" = group_key;
      IF group_id IS NULL THEN
        group_id := gen_random_uuid()::text;
        INSERT INTO "CardGroup" ("id", "key", "sortOrder") VALUES (group_id, group_key, 0) ON CONFLICT ("key") DO NOTHING;
        SELECT "id" INTO group_id FROM "CardGroup" WHERE "key" = group_key;
      END IF;
      INSERT INTO "GroupTranslation" ("groupId", "language", "name") VALUES (group_id, 'en', item.label) ON CONFLICT ("groupId", "language") DO NOTHING;
      UPDATE "WordCard" SET "groupId" = group_id WHERE COALESCE(NULLIF(btrim("category"), ''), 'Uncategorised') = item.label AND "groupId" IS NULL;
    END LOOP;
  END IF;
END $$;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM "WordCard" WHERE "groupId" IS NULL) THEN
    INSERT INTO "CardGroup" ("id", "key", "sortOrder") VALUES (gen_random_uuid()::text, 'uncategorised', 0) ON CONFLICT ("key") DO NOTHING;
    UPDATE "WordCard" SET "groupId" = (SELECT "id" FROM "CardGroup" WHERE "key" = 'uncategorised') WHERE "groupId" IS NULL;
  END IF;
END $$;
ALTER TABLE "WordCard" ALTER COLUMN "groupId" SET NOT NULL;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'WordCard_groupId_fkey') THEN
    ALTER TABLE "WordCard" ADD CONSTRAINT "WordCard_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "CardGroup"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;
CREATE INDEX IF NOT EXISTS "WordCard_groupId_idx" ON "WordCard"("groupId");
CREATE INDEX IF NOT EXISTS "WordCard_isActive_availability_sortOrder_idx" ON "WordCard"("isActive", "availability", "sortOrder");
CREATE INDEX IF NOT EXISTS "WordCard_imagePublicId_idx" ON "WordCard"("imagePublicId");
CREATE INDEX IF NOT EXISTS "WordCard_kind_idx" ON "WordCard"("kind");
CREATE INDEX IF NOT EXISTS "WordCard_personalisable_idx" ON "WordCard"("personalisable");
CREATE INDEX IF NOT EXISTS "WordCard_embeddedContentKey_idx" ON "WordCard"("embeddedContentKey");
CREATE INDEX IF NOT EXISTS "WordCard_signStatus_idx" ON "WordCard"("signStatus");
ALTER TABLE "WordCard" DROP COLUMN IF EXISTS "category";
ALTER TABLE "Child" DROP COLUMN IF EXISTS "homeLanguage";

ALTER TABLE "CardTranslation" ADD COLUMN IF NOT EXISTS "audioVersion" INTEGER;
CREATE INDEX IF NOT EXISTS "CardTranslation_language_verified_idx" ON "CardTranslation"("language", "verified");

CREATE TABLE IF NOT EXISTS "RoutineActivity" (
  "id" TEXT NOT NULL, "key" TEXT NOT NULL, "title" VARCHAR(40) NOT NULL,
  "imagePublicId" TEXT, "imageVersion" INTEGER, "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "isActive" BOOLEAN NOT NULL DEFAULT true, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "RoutineActivity_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "RoutineActivity_key_key" ON "RoutineActivity"("key");
CREATE INDEX IF NOT EXISTS "RoutineActivity_isActive_sortOrder_idx" ON "RoutineActivity"("isActive", "sortOrder");
CREATE INDEX IF NOT EXISTS "RoutineActivity_imagePublicId_idx" ON "RoutineActivity"("imagePublicId");

ALTER TABLE "Routine" ALTER COLUMN "childId" DROP NOT NULL;
ALTER TABLE "Routine" ADD COLUMN IF NOT EXISTS "isActive" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "Routine" ADD COLUMN IF NOT EXISTS "templateKey" TEXT;
ALTER TABLE "Routine" ADD COLUMN IF NOT EXISTS "ageBands" "AgeBand"[] NOT NULL DEFAULT '{}';
UPDATE "Routine" SET "title" = left("title", 60) WHERE length("title") > 60;
ALTER TABLE "Routine" ALTER COLUMN "title" TYPE VARCHAR(60);
CREATE UNIQUE INDEX IF NOT EXISTS "Routine_templateKey_key" ON "Routine"("templateKey");
CREATE INDEX IF NOT EXISTS "Routine_childId_isActive_idx" ON "Routine"("childId", "isActive");
CREATE INDEX IF NOT EXISTS "Routine_ageBands_idx" ON "Routine" USING GIN ("ageBands");
CREATE INDEX IF NOT EXISTS "Routine_isActive_templateKey_idx" ON "Routine"("isActive", "templateKey");

ALTER TABLE "RoutineStep" ADD COLUMN IF NOT EXISTS "title" VARCHAR(40);
ALTER TABLE "RoutineStep" ADD COLUMN IF NOT EXISTS "activityId" TEXT;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = 'RoutineStep' AND column_name = 'cardId') THEN
    EXECUTE 'UPDATE "RoutineStep" rs SET "title" = left(COALESCE(NULLIF(btrim(ct."text"), ''''), wc."key"), 40) FROM "WordCard" wc LEFT JOIN "CardTranslation" ct ON ct."cardId" = wc."id" AND ct."language" = ''en'' WHERE rs."cardId" = wc."id" AND rs."title" IS NULL';
    IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'RoutineStep_cardId_fkey') THEN
      ALTER TABLE "RoutineStep" DROP CONSTRAINT "RoutineStep_cardId_fkey";
    END IF;
    ALTER TABLE "RoutineStep" DROP COLUMN "cardId";
  END IF;
END $$;
UPDATE "RoutineStep" SET "title" = 'Step' WHERE "title" IS NULL OR btrim("title") = '';
ALTER TABLE "RoutineStep" ALTER COLUMN "title" SET NOT NULL;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'RoutineStep_activityId_fkey') THEN
    ALTER TABLE "RoutineStep" ADD CONSTRAINT "RoutineStep_activityId_fkey" FOREIGN KEY ("activityId") REFERENCES "RoutineActivity"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;
CREATE INDEX IF NOT EXISTS "RoutineStep_activityId_idx" ON "RoutineStep"("activityId");
CREATE INDEX IF NOT EXISTS "RoutineStep_routineId_idx" ON "RoutineStep"("routineId");

CREATE TABLE IF NOT EXISTS "ChildCardOverride" (
  "childId" TEXT NOT NULL, "cardId" TEXT NOT NULL,
  "imagePublicId" TEXT, "imageVersion" INTEGER, "audioPublicId" TEXT, "audioVersion" INTEGER,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ChildCardOverride_pkey" PRIMARY KEY ("childId", "cardId"),
  CONSTRAINT "ChildCardOverride_childId_fkey" FOREIGN KEY ("childId") REFERENCES "Child"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "ChildCardOverride_cardId_fkey" FOREIGN KEY ("cardId") REFERENCES "WordCard"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "ChildCardOverride_cardId_idx" ON "ChildCardOverride"("cardId");

CREATE TABLE IF NOT EXISTS "Board" (
  "id" TEXT NOT NULL, "key" TEXT NOT NULL, "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "availability" "ContentAvailability" NOT NULL DEFAULT 'LAUNCH', "starterCardId" TEXT NOT NULL,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  CONSTRAINT "Board_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Board_starterCardId_fkey" FOREIGN KEY ("starterCardId") REFERENCES "WordCard"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "Board_key_key" ON "Board"("key");
CREATE INDEX IF NOT EXISTS "Board_availability_isActive_sortOrder_idx" ON "Board"("availability", "isActive", "sortOrder");
CREATE INDEX IF NOT EXISTS "Board_starterCardId_idx" ON "Board"("starterCardId");
CREATE TABLE IF NOT EXISTS "BoardTranslation" (
  "boardId" TEXT NOT NULL, "language" TEXT NOT NULL, "title" TEXT NOT NULL,
  "verified" BOOLEAN NOT NULL DEFAULT false, "reviewer" TEXT, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "BoardTranslation_pkey" PRIMARY KEY ("boardId", "language"),
  CONSTRAINT "BoardTranslation_boardId_fkey" FOREIGN KEY ("boardId") REFERENCES "Board"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "BoardTranslation_language_fkey" FOREIGN KEY ("language") REFERENCES "Language"("code") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "BoardTranslation_language_verified_idx" ON "BoardTranslation"("language", "verified");
CREATE TABLE IF NOT EXISTS "BoardItem" (
  "boardId" TEXT NOT NULL, "cardId" TEXT NOT NULL, "position" INTEGER NOT NULL,
  CONSTRAINT "BoardItem_pkey" PRIMARY KEY ("boardId", "cardId"),
  CONSTRAINT "BoardItem_boardId_position_key" UNIQUE ("boardId", "position"),
  CONSTRAINT "BoardItem_boardId_fkey" FOREIGN KEY ("boardId") REFERENCES "Board"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "BoardItem_cardId_fkey" FOREIGN KEY ("cardId") REFERENCES "WordCard"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "BoardItem_cardId_idx" ON "BoardItem"("cardId");

COMMIT;
