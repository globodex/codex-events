-- The gallery shows two pictures of every photo: a preview and a full display picture. They are made
-- once from the uploaded original and stored next to it. `variants_stored_at` says when that happened.
-- `content_sha256` is the fingerprint of the uploaded file. Both stay empty for a photo from before this
-- migration until the scheduled Worker has made its pictures.
ALTER TABLE `event_photos` ADD `variants_stored_at` text;
--> statement-breakpoint
ALTER TABLE `event_photos` ADD `content_sha256` text;
