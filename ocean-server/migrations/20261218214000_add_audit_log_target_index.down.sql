-- Revert target entity index on system_audit_logs.

DROP INDEX IF EXISTS "system_audit_logs_target_idx";
