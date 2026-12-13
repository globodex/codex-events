ALTER TABLE event_role_assignments ADD COLUMN certificate_hidden_at text;
--> statement-breakpoint
ALTER TABLE event_role_assignments ADD COLUMN certificate_revoked_at text;
--> statement-breakpoint
ALTER TABLE event_role_assignments ADD COLUMN certificate_revoked_by_user_id text REFERENCES users(id);
--> statement-breakpoint
ALTER TABLE event_role_assignments ADD COLUMN certificate_email_queued_at text;
--> statement-breakpoint
ALTER TABLE event_role_assignments ADD COLUMN certificate_email_queued_by_user_id text REFERENCES users(id);
--> statement-breakpoint
ALTER TABLE event_role_assignments ADD COLUMN certificate_email_sent_at text;
