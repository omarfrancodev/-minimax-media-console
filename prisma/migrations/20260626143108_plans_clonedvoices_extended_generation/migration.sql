-- AlterTable
ALTER TABLE "Generation" ADD COLUMN "asyncTaskId" TEXT;
ALTER TABLE "Generation" ADD COLUMN "sourceKind" TEXT;
ALTER TABLE "Generation" ADD COLUMN "subjectFileIds" TEXT;

-- CreateTable
CREATE TABLE "UserPlan" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "plan" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "notes" TEXT,
    "detectedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "ClonedVoice" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "voiceId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "sourceFileId" INTEGER,
    "previewFileId" INTEGER,
    "previewLocalPath" TEXT,
    "expiresAt" DATETIME NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE INDEX "UserPlan_detectedAt_idx" ON "UserPlan"("detectedAt");

-- CreateIndex
CREATE UNIQUE INDEX "ClonedVoice_voiceId_key" ON "ClonedVoice"("voiceId");

-- CreateIndex
CREATE INDEX "ClonedVoice_status_expiresAt_idx" ON "ClonedVoice"("status", "expiresAt");
