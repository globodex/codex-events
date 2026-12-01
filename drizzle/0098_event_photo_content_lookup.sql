-- An upload looks up whether the gallery of the event already holds a file with the same fingerprint.
CREATE INDEX `event_photos_event_content_sha256_idx` ON `event_photos` (`event_id`, `content_sha256`);
