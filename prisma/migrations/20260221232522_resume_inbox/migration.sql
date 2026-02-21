-- CreateEnum
CREATE TYPE "ResumeInboxStatus" AS ENUM ('inbox', 'accepted', 'rejected');

-- CreateTable
CREATE TABLE "ResumeInboxItem" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "status" "ResumeInboxStatus" NOT NULL DEFAULT 'inbox',
    "blobPathname" TEXT NOT NULL,
    "blobUrl" TEXT NOT NULL,
    "blobDownloadUrl" TEXT NOT NULL,
    "originalFilename" TEXT NOT NULL,
    "contentType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "displayName" TEXT,
    "githubLogin" TEXT,
    "email" TEXT,
    "note" TEXT,
    "detected" JSONB,
    "extractedText" JSONB,
    "reviewedByUserId" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "acceptedApplicationId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ResumeInboxItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ResumeInboxItem_companyId_status_createdAt_idx" ON "ResumeInboxItem"("companyId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "ResumeInboxItem_acceptedApplicationId_idx" ON "ResumeInboxItem"("acceptedApplicationId");

-- AddForeignKey
ALTER TABLE "ResumeInboxItem" ADD CONSTRAINT "ResumeInboxItem_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ResumeInboxItem" ADD CONSTRAINT "ResumeInboxItem_reviewedByUserId_fkey" FOREIGN KEY ("reviewedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ResumeInboxItem" ADD CONSTRAINT "ResumeInboxItem_acceptedApplicationId_fkey" FOREIGN KEY ("acceptedApplicationId") REFERENCES "Application"("id") ON DELETE SET NULL ON UPDATE CASCADE;
