CREATE TABLE event_board_posts (
  id text PRIMARY KEY NOT NULL,
  event_id text NOT NULL REFERENCES events(id),
  author_user_id text NOT NULL REFERENCES users(id),
  kind text NOT NULL CHECK (kind IN ('announcement', 'question')),
  body text NOT NULL CHECK (length(trim(body)) BETWEEN 1 AND 2000),
  created_at text NOT NULL,
  answer text,
  answered_by_user_id text REFERENCES users(id),
  answered_at text,
  CHECK (
    (answer IS NULL AND answered_by_user_id IS NULL AND answered_at IS NULL)
    OR (kind = 'question' AND answer IS NOT NULL AND length(trim(answer)) BETWEEN 1 AND 2000
      AND answered_by_user_id IS NOT NULL AND answered_at IS NOT NULL)
  )
);
--> statement-breakpoint
CREATE INDEX event_board_posts_feed ON event_board_posts(event_id, kind, coalesce(answered_at, created_at), id);
--> statement-breakpoint
CREATE INDEX event_board_answers ON event_board_posts(event_id, author_user_id, answered_at) WHERE answered_at IS NOT NULL;
