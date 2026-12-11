ALTER TABLE event_attendee_eligibilities ADD COLUMN invitation_due_at text;
--> statement-breakpoint
ALTER TABLE event_attendee_eligibilities ADD COLUMN invitation_hash text;
--> statement-breakpoint
ALTER TABLE event_attendee_eligibilities ADD COLUMN invitation_sent_at text;
--> statement-breakpoint
CREATE UNIQUE INDEX attendee_invitation_hash_idx ON event_attendee_eligibilities (invitation_hash) WHERE invitation_hash IS NOT NULL;
--> statement-breakpoint
CREATE INDEX attendee_invitation_due_idx ON event_attendee_eligibilities (invitation_due_at) WHERE invitation_due_at IS NOT NULL;
