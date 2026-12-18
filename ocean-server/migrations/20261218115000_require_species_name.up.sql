-- Make species scientific name required and non-empty
ALTER TABLE "species"
  ALTER COLUMN "species" SET NOT NULL,
  ADD CONSTRAINT "species_species_non_empty" CHECK (btrim("species") <> '');
