-- Revert required and non-empty constraint on species.species
ALTER TABLE "species"
  DROP CONSTRAINT IF EXISTS "species_species_non_empty",
  ALTER COLUMN "species" DROP NOT NULL;
