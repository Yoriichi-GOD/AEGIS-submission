CREATE TABLE rooms (code TEXT PRIMARY KEY,presenter_hash TEXT NOT NULL,data TEXT NOT NULL,version INTEGER NOT NULL DEFAULT 1,created_at INTEGER NOT NULL,expires_at INTEGER NOT NULL);
--> statement-breakpoint
CREATE INDEX rooms_expiry ON rooms(expires_at);
--> statement-breakpoint
CREATE TABLE participants (token_hash TEXT PRIMARY KEY,room_code TEXT NOT NULL REFERENCES rooms(code) ON DELETE CASCADE,joined_at INTEGER NOT NULL,last_seen INTEGER NOT NULL);
--> statement-breakpoint
CREATE INDEX participants_presence ON participants(room_code,last_seen);
--> statement-breakpoint
CREATE TABLE votes (room_code TEXT NOT NULL REFERENCES rooms(code) ON DELETE CASCADE,round_id TEXT NOT NULL,participant_hash TEXT NOT NULL REFERENCES participants(token_hash) ON DELETE CASCADE,challenge_id TEXT NOT NULL,updated_at INTEGER NOT NULL,PRIMARY KEY(round_id,participant_hash));
--> statement-breakpoint
CREATE INDEX votes_room_round ON votes(room_code,round_id,challenge_id);
--> statement-breakpoint
CREATE TABLE rate_buckets (bucket TEXT PRIMARY KEY,count INTEGER NOT NULL,expires_at INTEGER NOT NULL);
--> statement-breakpoint
CREATE INDEX rate_buckets_expiry ON rate_buckets(expires_at);
