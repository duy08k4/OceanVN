-- Flag accounts created with a temporary/default password so users must change it after login.
ALTER TABLE "accounts"
  ADD COLUMN "must_change_password" boolean NOT NULL DEFAULT false;
