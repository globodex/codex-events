ALTER TABLE event_board_posts ADD COLUMN is_team_question integer NOT NULL DEFAULT 0
  CHECK (is_team_question = 0 OR (
    is_team_question = 1 AND kind = 'question' AND answer IS NOT NULL AND answered_by_user_id = author_user_id
  ));
