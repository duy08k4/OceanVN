-- Add composite index for filtering audit logs by target entity.

CREATE INDEX IF NOT EXISTS "system_audit_logs_target_idx"
  ON "system_audit_logs" ("target_table", "target_id");
