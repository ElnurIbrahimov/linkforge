-- Prevent duplicate email collection per profile
-- Remove existing duplicates first (keep earliest)
DELETE FROM collected_emails a
  USING collected_emails b
  WHERE a.profile_id = b.profile_id
    AND a.email = b.email
    AND a.created_at > b.created_at;

CREATE UNIQUE INDEX idx_collected_emails_unique
  ON collected_emails(profile_id, email);
