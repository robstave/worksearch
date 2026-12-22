BEGIN;
ALTER TABLE "User"
  ADD COLUMN "jobProfileMd" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "profileRevision" TEXT NOT NULL DEFAULT 'initial';

ALTER TABLE "Application"
  ADD COLUMN "otherNotesMd" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "matchScore" INTEGER CHECK ("matchScore" BETWEEN 0 AND 100),
  ADD COLUMN "scoreNotesMd" TEXT,
  ADD COLUMN "matchScoredAt" TIMESTAMP(3),
  ADD COLUMN "matchFingerprint" TEXT,
  ADD COLUMN "matchTextRevision" TEXT NOT NULL DEFAULT 'initial';

CREATE TABLE "ApplicationScoreRun" (
  "id" TEXT PRIMARY KEY,
  "applicationId" TEXT NOT NULL REFERENCES "Application"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "score" INTEGER NOT NULL CHECK ("score" BETWEEN 0 AND 100),
  "scoreNotesMd" TEXT NOT NULL,
  "matched" TEXT[],
  "missing" TEXT[],
  "tip" TEXT NOT NULL,
  "provider" TEXT NOT NULL,
  "model" TEXT NOT NULL,
  "rubricVersion" TEXT NOT NULL,
  "rubricHash" TEXT NOT NULL,
  "resumeId" TEXT NOT NULL,
  "resumeRevision" TEXT NOT NULL,
  "profileRevision" TEXT NOT NULL,
  "inputs" JSONB NOT NULL,
  "scoredAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "ApplicationScoreRun_applicationId_scoredAt_idx" ON "ApplicationScoreRun"("applicationId", "scoredAt");
COMMIT;
