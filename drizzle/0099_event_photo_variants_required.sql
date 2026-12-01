-- From this release on, the image routes of the gallery send the stored variants of a photo.
-- A photo from before stored variants gets its variants from the scheduled Worker of the release before.
-- This migration stops, and the release with it, while such a photo still waits: its pictures would not load.
-- Release again when this count is zero:
--   SELECT count(*) FROM event_photos WHERE variants_stored_at IS NULL AND object_key IS NOT NULL;
-- `IF NOT EXISTS` lets the migration run again after it has stopped once.
CREATE TABLE IF NOT EXISTS `event_photo_variants_guard` (
	`photos_without_variants` integer NOT NULL CHECK (`photos_without_variants` = 0)
);
--> statement-breakpoint
INSERT INTO `event_photo_variants_guard` (`photos_without_variants`)
SELECT count(*) FROM `event_photos` WHERE `variants_stored_at` IS NULL AND `object_key` IS NOT NULL;
--> statement-breakpoint
DROP TABLE `event_photo_variants_guard`;
