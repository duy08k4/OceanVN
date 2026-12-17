CREATE TYPE "account_status" AS ENUM (
  'pending_verification',
  'active',
  'blocked'
);

CREATE TYPE "user_sex" AS ENUM (
  'male',
  'female',
  'other'
);

CREATE TYPE "user_role" AS ENUM (
  'superadmin',
  'operator',
  'user'
);

CREATE TYPE "post_type" AS ENUM (
  'draft',
  'news',
  'activity',
  'event',
  'announcement',
  'project'
);

CREATE TYPE "auth_token_purpose" AS ENUM (
  'email_verification',
  'phone_verification',
  'password_reset'
);

CREATE TABLE "accounts" (
  "id" uuid PRIMARY KEY NOT NULL DEFAULT (gen_random_uuid()),
  "email" varchar(255) UNIQUE,
  "phone" varchar(20) UNIQUE,
  "password_hash" varchar(255) NOT NULL,
  "status" account_status NOT NULL DEFAULT 'pending_verification',
  "email_verified_at" timestamptz,
  "phone_verified_at" timestamptz,
  "password_changed_at" timestamptz,
  "last_login_at" timestamptz,
  "failed_login_attempts" int NOT NULL DEFAULT 0,
  "locked_until" timestamptz,
  "created_at" timestamptz NOT NULL DEFAULT (now()),
  "updated_at" timestamptz NOT NULL DEFAULT (now())
);

CREATE TABLE "users" (
  "id" uuid PRIMARY KEY NOT NULL DEFAULT (gen_random_uuid()),
  "account_id" uuid UNIQUE,
  "name" varchar(255) NOT NULL,
  "phone" varchar(20),
  "email" varchar(255),
  "address" varchar(255),
  "sex" user_sex,
  "role" user_role,
  "avatar_media_id" uuid,
  "updated_at" timestamptz NOT NULL DEFAULT (now()),
  "created_at" timestamptz NOT NULL DEFAULT (now())
);

CREATE TABLE "user_permissions" (
  "id" uuid PRIMARY KEY NOT NULL DEFAULT (gen_random_uuid()),
  "user_id" uuid UNIQUE NOT NULL,
  "group_id" uuid,
  "permissions" text[] NOT NULL DEFAULT '{}',
  "updated_at" timestamptz NOT NULL DEFAULT (now()),
  "created_at" timestamptz NOT NULL DEFAULT (now())
);

CREATE TABLE "permission_groups" (
  "id" uuid PRIMARY KEY NOT NULL DEFAULT (gen_random_uuid()),
  "group_name" varchar(100) UNIQUE NOT NULL,
  "description" text,
  "permissions" text[] NOT NULL DEFAULT '{}',
  "updated_at" timestamptz NOT NULL DEFAULT (now()),
  "created_at" timestamptz NOT NULL DEFAULT (now())
);

CREATE TABLE "auth_sessions" (
  "id" uuid PRIMARY KEY NOT NULL DEFAULT (gen_random_uuid()),
  "account_id" uuid NOT NULL,
  "token_family_id" uuid NOT NULL,
  "device_name" varchar(255),
  "ip_address" inet,
  "user_agent" text,
  "last_used_at" timestamptz,
  "expires_at" timestamptz NOT NULL,
  "revoked_at" timestamptz,
  "created_at" timestamptz NOT NULL DEFAULT (now())
);

CREATE TABLE "auth_refresh_tokens" (
  "id" uuid PRIMARY KEY NOT NULL DEFAULT (gen_random_uuid()),
  "session_id" uuid NOT NULL,
  "token_hash" char(64) UNIQUE NOT NULL,
  "expires_at" timestamptz NOT NULL,
  "used_at" timestamptz,
  "revoked_at" timestamptz,
  "created_at" timestamptz NOT NULL DEFAULT (now())
);

CREATE TABLE "auth_verification_tokens" (
  "id" uuid PRIMARY KEY NOT NULL DEFAULT (gen_random_uuid()),
  "account_id" uuid NOT NULL,
  "purpose" auth_token_purpose NOT NULL,
  "recipient" varchar(255) NOT NULL,
  "token_hash" char(64) UNIQUE NOT NULL,
  "expires_at" timestamptz NOT NULL,
  "used_at" timestamptz,
  "created_at" timestamptz NOT NULL DEFAULT (now())
);

CREATE TABLE "species" (
  "id" uuid PRIMARY KEY NOT NULL DEFAULT (gen_random_uuid()),
  "group" varchar(100),
  "phylum" varchar(100),
  "class" varchar(100),
  "order" varchar(100),
  "family" varchar(100),
  "genus" varchar(100),
  "species" varchar(100),
  "threatened_symbol" varchar(5),
  "impact" text,
  "description" text,
  "characteristic" text,
  "created_at" timestamptz NOT NULL DEFAULT (now()),
  "updated_at" timestamptz NOT NULL DEFAULT (now())
);

CREATE TABLE "common_names" (
  "id" uuid PRIMARY KEY NOT NULL DEFAULT (gen_random_uuid()),
  "species_id" uuid NOT NULL,
  "name" varchar(100),
  "created_at" timestamptz NOT NULL DEFAULT (now()),
  "updated_at" timestamptz NOT NULL DEFAULT (now())
);

CREATE TABLE "species_coordinates" (
  "id" uuid PRIMARY KEY NOT NULL DEFAULT (gen_random_uuid()),
  "species_id" uuid NOT NULL,
  "latitude" decimal,
  "longitude" decimal,
  "created_at" timestamptz NOT NULL DEFAULT (now()),
  "updated_at" timestamptz NOT NULL DEFAULT (now())
);

CREATE TABLE "references" (
  "id" uuid PRIMARY KEY NOT NULL DEFAULT (gen_random_uuid()),
  "species_id" uuid NOT NULL,
  "path" text,
  "created_at" timestamptz NOT NULL DEFAULT (now()),
  "updated_at" timestamptz NOT NULL DEFAULT (now())
);

CREATE TABLE "species_thumbnails" (
  "id" uuid PRIMARY KEY NOT NULL DEFAULT (gen_random_uuid()),
  "species_id" uuid NOT NULL,
  "description" text,
  "thumbnail" text,
  "is_primary" boolean NOT NULL DEFAULT false,
  "created_at" timestamptz NOT NULL DEFAULT (now()),
  "updated_at" timestamptz NOT NULL DEFAULT (now())
);

CREATE TABLE "threatened_levels" (
  "id" uuid PRIMARY KEY NOT NULL DEFAULT (gen_random_uuid()),
  "level" integer,
  "hex_color" varchar(10),
  "threatened_code" varchar(5) UNIQUE NOT NULL,
  "label" text,
  "created_at" timestamptz NOT NULL DEFAULT (now()),
  "updated_at" timestamptz NOT NULL DEFAULT (now())
);

CREATE TABLE "posts" (
  "id" uuid PRIMARY KEY NOT NULL DEFAULT (gen_random_uuid()),
  "author_id" uuid,
  "title" text NOT NULL,
  "description" text,
  "content" text NOT NULL,
  "post_type" post_type NOT NULL DEFAULT 'news',
  "is_external" boolean NOT NULL DEFAULT false,
  "published_at" timestamptz,
  "source_published_at" timestamptz,
  "source_url" text,
  "source_author" text,
  "created_at" timestamptz NOT NULL DEFAULT (now()),
  "updated_at" timestamptz NOT NULL DEFAULT (now())
);

CREATE TABLE "post_assets" (
  "id" uuid PRIMARY KEY NOT NULL DEFAULT (gen_random_uuid()),
  "post_id" uuid NOT NULL,
  "is_primary" boolean,
  "url" text NOT NULL,
  "description" text,
  "created_at" timestamptz NOT NULL DEFAULT (now()),
  "updated_at" timestamptz NOT NULL DEFAULT (now())
);

CREATE TABLE "documents" (
  "id" uuid PRIMARY KEY NOT NULL DEFAULT (gen_random_uuid()),
  "name" text NOT NULL,
  "path" text NOT NULL,
  "release_year" varchar(10),
  "author" text,
  "locality" text,
  "abstract" text,
  "created_at" timestamptz NOT NULL DEFAULT (now()),
  "updated_at" timestamptz NOT NULL DEFAULT (now())
);

CREATE TABLE "contribution_qrs" (
  "id" uuid PRIMARY KEY NOT NULL DEFAULT (gen_random_uuid()),
  "group_name" text NOT NULL DEFAULT 'Nhóm Sinh Vật Biển Việt Nam',
  "representative" text NOT NULL,
  "account_number" varchar(50) NOT NULL,
  "bank_name" text NOT NULL,
  "qr_url" text NOT NULL,
  "note" text,
  "is_active" boolean NOT NULL DEFAULT true,
  "created_at" timestamptz NOT NULL DEFAULT (now()),
  "updated_at" timestamptz NOT NULL DEFAULT (now())
);

CREATE TABLE "contribution_forms" (
  "id" uuid PRIMARY KEY NOT NULL DEFAULT (gen_random_uuid()),
  "kind" varchar(20) UNIQUE NOT NULL,
  "title" text NOT NULL,
  "form_url" text NOT NULL,
  "is_active" boolean NOT NULL DEFAULT true,
  "created_at" timestamptz NOT NULL DEFAULT (now()),
  "updated_at" timestamptz NOT NULL DEFAULT (now())
);

CREATE TABLE "system_audit_logs" (
  "id" uuid PRIMARY KEY NOT NULL DEFAULT (gen_random_uuid()),
  "account_id" uuid,
  "user_id" uuid,
  "action" varchar(100) NOT NULL,
  "target_table" varchar(100) NOT NULL,
  "target_id" varchar(100) NOT NULL,
  "before_state" jsonb,
  "after_state" jsonb,
  "ip_address" inet,
  "user_agent" text,
  "created_at" timestamptz NOT NULL DEFAULT (now())
);

CREATE TABLE "organization" (
  "id" uuid PRIMARY KEY NOT NULL DEFAULT (gen_random_uuid()),
  "name" text NOT NULL,
  "foreword" text,
  "introduction" text,
  "updated_at" timestamptz NOT NULL DEFAULT (now())
);

CREATE TABLE "members" (
  "id" uuid PRIMARY KEY NOT NULL DEFAULT (gen_random_uuid()),
  "thumbnail" text,
  "name" text NOT NULL,
  "affiliation" text,
  "description" text,
  "created_at" timestamptz NOT NULL DEFAULT (now()),
  "updated_at" timestamptz NOT NULL DEFAULT (now())
);

CREATE TABLE "contributors" (
  "id" uuid PRIMARY KEY NOT NULL DEFAULT (gen_random_uuid()),
  "thumbnail" text,
  "name" text NOT NULL,
  "affiliation" text,
  "description" text,
  "created_at" timestamptz NOT NULL DEFAULT (now()),
  "updated_at" timestamptz NOT NULL DEFAULT (now())
);

CREATE TABLE "organization_contributors" (
  "id" uuid PRIMARY KEY NOT NULL DEFAULT (gen_random_uuid()),
  "name" text NOT NULL,
  "logo_url" text NOT NULL,
  "website_url" text NOT NULL,
  "created_at" timestamptz NOT NULL DEFAULT (now()),
  "updated_at" timestamptz NOT NULL DEFAULT (now())
);

CREATE INDEX ON "auth_sessions" ("account_id");

CREATE INDEX ON "auth_sessions" ("token_family_id");

CREATE INDEX ON "auth_sessions" ("expires_at");

CREATE INDEX ON "auth_refresh_tokens" ("session_id");

CREATE INDEX ON "auth_refresh_tokens" ("expires_at");

CREATE INDEX ON "auth_verification_tokens" ("account_id", "purpose");

CREATE INDEX ON "auth_verification_tokens" ("expires_at");

CREATE INDEX ON "user_permissions" ("group_id");

CREATE INDEX ON "posts" ("author_id");

CREATE INDEX ON "post_assets" ("post_id");

CREATE INDEX ON "post_assets" ("is_primary");

CREATE INDEX ON "system_audit_logs" ("user_id");

CREATE INDEX ON "system_audit_logs" ("account_id");

CREATE INDEX ON "system_audit_logs" ("action");

CREATE INDEX ON "system_audit_logs" ("created_at");

ALTER TABLE "users" ADD FOREIGN KEY ("account_id") REFERENCES "accounts" ("id") ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "user_permissions" ADD FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "user_permissions" ADD FOREIGN KEY ("group_id") REFERENCES "permission_groups" ("id") ON DELETE SET NULL DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "auth_sessions" ADD FOREIGN KEY ("account_id") REFERENCES "accounts" ("id") ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "auth_refresh_tokens" ADD FOREIGN KEY ("session_id") REFERENCES "auth_sessions" ("id") ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "auth_verification_tokens" ADD FOREIGN KEY ("account_id") REFERENCES "accounts" ("id") ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "species" ADD FOREIGN KEY ("threatened_symbol") REFERENCES "threatened_levels" ("threatened_code") ON UPDATE CASCADE ON DELETE SET NULL DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "common_names" ADD FOREIGN KEY ("species_id") REFERENCES "species" ("id") ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "species_coordinates" ADD FOREIGN KEY ("species_id") REFERENCES "species" ("id") ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "references" ADD FOREIGN KEY ("species_id") REFERENCES "species" ("id") ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "species_thumbnails" ADD FOREIGN KEY ("species_id") REFERENCES "species" ("id") ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "posts" ADD FOREIGN KEY ("author_id") REFERENCES "users" ("id") ON DELETE SET NULL DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "post_assets" ADD FOREIGN KEY ("post_id") REFERENCES "posts" ("id") ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "system_audit_logs" ADD FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE SET NULL DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "system_audit_logs" ADD FOREIGN KEY ("account_id") REFERENCES "accounts" ("id") ON DELETE SET NULL DEFERRABLE INITIALLY IMMEDIATE;
