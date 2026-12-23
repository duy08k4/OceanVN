-- PostgreSQL does not support dropping individual values from an enum type in place.
-- Rolling back requires remapping rows referencing 'lead_developer', 'developer', or 'member'
-- before recreating the "user_role" enum manually.
SELECT 1;
