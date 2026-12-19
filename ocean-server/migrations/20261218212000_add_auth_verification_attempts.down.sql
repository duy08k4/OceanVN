-- Revert attempts tracking column on auth_verification_tokens.

ALTER TABLE "auth_verification_tokens"
  DROP COLUMN IF EXISTS "attempts";
