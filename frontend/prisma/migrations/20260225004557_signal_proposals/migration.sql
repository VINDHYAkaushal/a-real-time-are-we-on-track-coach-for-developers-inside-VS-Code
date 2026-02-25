-- CreateEnum
CREATE TYPE "SignalStatus" AS ENUM ('Draft', 'Under Review', 'Accepted', 'Rejected', 'Experimental');

-- CreateEnum
CREATE TYPE "SignalCategory" AS ENUM ('Architecture', 'Infrastructure', 'Collaboration', 'Documentation', 'Refactoring', 'Impact');

-- CreateTable
CREATE TABLE "signal_proposals" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "category" "SignalCategory" NOT NULL,
    "status" "SignalStatus" NOT NULL DEFAULT 'Draft',
    "author_id" UUID NOT NULL,
    "description" TEXT NOT NULL,
    "problem_statement" TEXT NOT NULL,
    "version" TEXT NOT NULL DEFAULT 'v0.1',
    "research_backed" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "signal_proposals_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "signal_proposals_status_updated_at_idx" ON "signal_proposals"("status", "updated_at" DESC);

-- CreateIndex
CREATE INDEX "signal_proposals_category_updated_at_idx" ON "signal_proposals"("category", "updated_at" DESC);

-- AddForeignKey
ALTER TABLE "signal_proposals" ADD CONSTRAINT "signal_proposals_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
