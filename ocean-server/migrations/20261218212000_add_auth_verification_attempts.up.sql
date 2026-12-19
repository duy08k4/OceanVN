-- Track wrong OTP attempts on auth_verification_tokens to prevent brute-force guessing.

ALTER TABLE "auth_verification_tokens"
  ADD COLUMN "attempts" int NOT NULL DEFAULT 0;
