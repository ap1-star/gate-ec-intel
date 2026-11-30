ALTER TABLE profiles ADD COLUMN target_marks REAL CHECK (target_marks BETWEEN 0 AND 100);
--> statement-breakpoint
ALTER TABLE profiles ADD COLUMN target_rank INTEGER CHECK (typeof(target_rank) = 'integer' AND target_rank BETWEEN 1 AND 1000000000 OR target_rank IS NULL);
--> statement-breakpoint

CREATE INDEX study_tasks_user_completed_topic_idx ON study_tasks(user_id, subject, topic) WHERE completed = 1;
--> statement-breakpoint
