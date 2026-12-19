-- Track Cloudinary public_id across organization media tables so replaced or
-- deleted assets can be reliably cleaned up on Cloudinary.
ALTER TABLE "members"
  ADD COLUMN "cloudinary_public_id" varchar(255);

ALTER TABLE "contributors"
  ADD COLUMN "cloudinary_public_id" varchar(255);

ALTER TABLE "organization_contributors"
  ADD COLUMN "cloudinary_public_id" varchar(255);

ALTER TABLE "contribution_qrs"
  ADD COLUMN "cloudinary_public_id" varchar(255);
