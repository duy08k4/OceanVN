-- Revert posts nullable content, post_assets normalization, and public visibility index.

DROP INDEX IF EXISTS "posts_public_visibility_idx";

ALTER TABLE "post_assets"
  DROP COLUMN IF EXISTS "cloudinary_public_id",
  ALTER COLUMN "is_primary" DROP NOT NULL,
  ALTER COLUMN "is_primary" DROP DEFAULT;

UPDATE "posts"
SET "content" = ''
WHERE "content" IS NULL;

ALTER TABLE "posts"
  ALTER COLUMN "content" SET NOT NULL;
