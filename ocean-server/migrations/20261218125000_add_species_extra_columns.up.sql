-- Add missing species ecological/distribution fields, coordinate label, thumbnail Cloudinary public_id,
-- widen species name to 255 chars for full scientific citations, and seed 9 IUCN threatened levels.

ALTER TABLE "species"
  ALTER COLUMN "species" TYPE varchar(255),
  ADD COLUMN "habitat" text,
  ADD COLUMN "vietnam_distribution" text,
  ADD COLUMN "global_distribution" text;

ALTER TABLE "species_coordinates"
  ADD COLUMN "location_name" varchar(255);

ALTER TABLE "species_thumbnails"
  ADD COLUMN "cloudinary_public_id" varchar(255);

INSERT INTO "threatened_levels" ("level", "hex_color", "threatened_code", "label")
VALUES
  (0, '#FFFFFF', 'NE', 'Chưa được đánh giá'),
  (1, '#D1D1C6', 'DD', 'Thiếu dữ liệu'),
  (2, '#60C659', 'LC', 'Ít quan tâm'),
  (3, '#CCE226', 'NT', 'Sắp bị đe dọa'),
  (4, '#F9E814', 'VU', 'Sắp nguy cấp'),
  (5, '#FC7F3F', 'EN', 'Nguy cấp'),
  (6, '#D81E05', 'CR', 'Cực kỳ nguy cấp'),
  (7, '#542344', 'EW', 'Tuyệt chủng trong tự nhiên'),
  (8, '#000000', 'EX', 'Tuyệt chủng')
ON CONFLICT ("threatened_code") DO NOTHING;
