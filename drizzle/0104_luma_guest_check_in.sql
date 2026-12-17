ALTER TABLE event_luma_guests ADD COLUMN checked_in_at text;
--> statement-breakpoint
ALTER TABLE event_luma_guests ADD COLUMN check_in_applied integer NOT NULL DEFAULT false;
--> statement-breakpoint
-- A withdrawal or email change can free the guest email for another account.
-- Consume the scan in the same write that records attendance.
CREATE TRIGGER apply_luma_guest_check_in
AFTER UPDATE OF checked_in_at ON user_applications
WHEN OLD.checked_in_at IS NULL AND NEW.checked_in_at IS NOT NULL AND NEW.check_in_source = 'luma'
BEGIN
  UPDATE event_luma_guests SET check_in_applied = true
  WHERE event_id = NEW.event_id AND email = NEW.active_luma_email AND checked_in_at = NEW.checked_in_at;
END;
