CREATE TABLE "McpToken" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "digest" TEXT NOT NULL,
    "permission" TEXT NOT NULL DEFAULT 'read',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),

    CONSTRAINT "McpToken_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "McpToken_digest_key" ON "McpToken"("digest");
CREATE INDEX "McpToken_ownerId_createdAt_idx" ON "McpToken"("ownerId", "createdAt");
CREATE INDEX "McpToken_expiresAt_idx" ON "McpToken"("expiresAt");
ALTER TABLE "McpToken" ADD CONSTRAINT "McpToken_ownerId_fkey"
  FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
