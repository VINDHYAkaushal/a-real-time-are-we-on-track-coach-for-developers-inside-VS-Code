-- CreateTable
CREATE TABLE "signal_proposal_upvotes" (
    "id" UUID NOT NULL,
    "proposal_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "signal_proposal_upvotes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "signal_proposal_comments" (
    "id" UUID NOT NULL,
    "proposal_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "body" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "signal_proposal_comments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "signal_proposal_upvotes_proposal_id_created_at_idx" ON "signal_proposal_upvotes"("proposal_id", "created_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "signal_proposal_upvotes_proposal_id_user_id_key" ON "signal_proposal_upvotes"("proposal_id", "user_id");

-- CreateIndex
CREATE INDEX "signal_proposal_comments_proposal_id_created_at_idx" ON "signal_proposal_comments"("proposal_id", "created_at" DESC);

-- AddForeignKey
ALTER TABLE "signal_proposal_upvotes" ADD CONSTRAINT "signal_proposal_upvotes_proposal_id_fkey" FOREIGN KEY ("proposal_id") REFERENCES "signal_proposals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "signal_proposal_upvotes" ADD CONSTRAINT "signal_proposal_upvotes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "signal_proposal_comments" ADD CONSTRAINT "signal_proposal_comments_proposal_id_fkey" FOREIGN KEY ("proposal_id") REFERENCES "signal_proposals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "signal_proposal_comments" ADD CONSTRAINT "signal_proposal_comments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
