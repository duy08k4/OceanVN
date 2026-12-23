-- Expand user_role enum to support lead_developer, developer, and member roles.
-- Role hierarchy (highest to lowest):
--   lead_developer > superadmin > developer > operator > member > user

ALTER TYPE "user_role" ADD VALUE IF NOT EXISTS 'lead_developer';
ALTER TYPE "user_role" ADD VALUE IF NOT EXISTS 'developer';
ALTER TYPE "user_role" ADD VALUE IF NOT EXISTS 'member';
