-- Revert extra columns added to species, species_coordinates, and species_thumbnails

ALTER TABLE "species_thumbnails"
  DROP COLUMN IF EXISTS "cloudinary_public_id";

ALTER TABLE "species_coordinates"
  DROP COLUMN IF EXISTS "location_name";

ALTER TABLE "species"
  DROP COLUMN IF EXISTS "global_distribution",
  DROP COLUMN IF EXISTS "vietnam_distribution",
  DROP COLUMN IF EXISTS "habitat";
