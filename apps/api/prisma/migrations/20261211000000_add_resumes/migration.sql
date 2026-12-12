CREATE TABLE "Resume" (
  "id" TEXT PRIMARY KEY,
  "ownerId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "key" TEXT NOT NULL,
  "text" TEXT NOT NULL,
  "revision" TEXT NOT NULL
);
CREATE UNIQUE INDEX "Resume_ownerId_key_key" ON "Resume"("ownerId", "key");
CREATE UNIQUE INDEX "Resume_id_ownerId_key" ON "Resume"("id", "ownerId");
ALTER TABLE "Application" ADD COLUMN "resumeId" TEXT;
CREATE INDEX "Application_resumeId_ownerId_idx" ON "Application"("resumeId", "ownerId");
ALTER TABLE "Application" ADD CONSTRAINT "Application_resumeId_ownerId_fkey"
  FOREIGN KEY ("resumeId", "ownerId") REFERENCES "Resume"("id", "ownerId") ON DELETE NO ACTION ON UPDATE NO ACTION;
