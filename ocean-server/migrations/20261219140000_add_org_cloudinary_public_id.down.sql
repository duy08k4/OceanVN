ALTER TABLE "contribution_qrs"
  DROP COLUMN IF EXISTS "cloudinary_public_id";

ALTER TABLE "organization_contributors"
  DROP COLUMN IF EXISTS "cloudinary_public_id";

ALTER TABLE "contributors"
  DROP COLUMN IF EXISTS "cloudinary_public_id";

ALTER TABLE "members"
  DROP COLUMN IF EXISTS "cloudinary_public_id";
