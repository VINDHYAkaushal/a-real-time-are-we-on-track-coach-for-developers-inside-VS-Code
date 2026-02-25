/*
  Warnings:

  - Added the required column `expires_at` to the `intent_extension_tokens` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "intent_extension_tokens" ADD COLUMN     "expires_at" TIMESTAMP(3) NOT NULL,
ADD COLUMN     "token_enc" JSONB NOT NULL DEFAULT '{}';
