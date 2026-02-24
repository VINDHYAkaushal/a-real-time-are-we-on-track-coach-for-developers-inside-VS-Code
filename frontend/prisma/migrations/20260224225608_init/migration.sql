-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "github_id" TEXT,
    "username" TEXT NOT NULL,
    "name" TEXT,
    "email" TEXT,
    "avatar_url" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "profiles" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "ai_summary" TEXT,
    "ai_strengths" JSONB,
    "ai_work_style" TEXT,
    "leetcode_username" TEXT,
    "school" TEXT,
    "role" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "github_data" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "raw_repos" JSONB,
    "raw_commits" JSONB,
    "raw_languages" JSONB,
    "raw_prs" JSONB,
    "raw_review_comments" JSONB,
    "raw_commit_messages" JSONB,
    "raw_repo_structures" JSONB,
    "raw_readme_snippets" JSONB,
    "raw_commit_timing" JSONB,
    "raw_contribution_calendar" JSONB,
    "raw_repo_metadata_extended" JSONB,
    "ingested_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "github_data_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "scores" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "total" INTEGER,
    "consistency" INTEGER,
    "velocity" INTEGER,
    "depth" INTEGER,
    "breadth" INTEGER,
    "community" INTEGER,
    "calculated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "scores_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "intent_extension_tokens" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "token_hash" TEXT NOT NULL,
    "label" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_used_at" TIMESTAMP(3),

    CONSTRAINT "intent_extension_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "intent_sessions" (
    "id" TEXT NOT NULL,
    "user_id" UUID NOT NULL,
    "repo_root" TEXT,
    "started_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "intent_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "intent_events" (
    "id" BIGSERIAL NOT NULL,
    "user_id" UUID NOT NULL,
    "session_id" TEXT NOT NULL,
    "ts" TIMESTAMP(3) NOT NULL,
    "type" TEXT NOT NULL,
    "payload" JSONB NOT NULL DEFAULT '{}',

    CONSTRAINT "intent_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_github_id_key" ON "users"("github_id");

-- CreateIndex
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");

-- CreateIndex
CREATE UNIQUE INDEX "profiles_user_id_key" ON "profiles"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "github_data_user_id_key" ON "github_data"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "scores_user_id_key" ON "scores"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "intent_extension_tokens_user_id_key" ON "intent_extension_tokens"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "intent_extension_tokens_token_hash_key" ON "intent_extension_tokens"("token_hash");

-- CreateIndex
CREATE INDEX "intent_sessions_user_id_started_at_idx" ON "intent_sessions"("user_id", "started_at" DESC);

-- CreateIndex
CREATE INDEX "intent_events_user_id_ts_idx" ON "intent_events"("user_id", "ts" DESC);

-- CreateIndex
CREATE INDEX "intent_events_session_id_ts_idx" ON "intent_events"("session_id", "ts" DESC);

-- CreateIndex
CREATE INDEX "intent_events_user_id_type_ts_idx" ON "intent_events"("user_id", "type", "ts" DESC);

-- AddForeignKey
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "github_data" ADD CONSTRAINT "github_data_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "scores" ADD CONSTRAINT "scores_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "intent_extension_tokens" ADD CONSTRAINT "intent_extension_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "intent_sessions" ADD CONSTRAINT "intent_sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "intent_events" ADD CONSTRAINT "intent_events_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "intent_events" ADD CONSTRAINT "intent_events_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "intent_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
