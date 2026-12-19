-- Allow NULL content (for external link posts and drafts),
-- normalize post_assets.is_primary, and add Cloudinary public_id tracking.

ALTER TABLE "posts"
  ALTER COLUMN "content" DROP NOT NULL;

UPDATE "post_assets"
SET "is_primary" = false
WHERE "is_primary" IS NULL;

ALTER TABLE "post_assets"
  ALTER COLUMN "is_primary" SET DEFAULT false,
  ALTER COLUMN "is_primary" SET NOT NULL,
  ADD COLUMN "cloudinary_public_id" varchar(255);

CREATE INDEX IF NOT EXISTS "posts_public_visibility_idx"
  ON "posts" ("post_type", "published_at" DESC);
