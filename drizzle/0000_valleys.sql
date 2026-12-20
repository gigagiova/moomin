CREATE TABLE valleys (
  id TEXT PRIMARY KEY NOT NULL,
  title TEXT NOT NULL,
  owner TEXT NOT NULL,
  host TEXT,
  peer TEXT,
  username TEXT,
  visit TEXT,
  proof TEXT,
  lease INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE TABLE members (
  valley TEXT NOT NULL REFERENCES valleys(id) ON DELETE CASCADE,
  device TEXT NOT NULL,
  joined INTEGER NOT NULL,
  last_alert INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (valley, device)
);
--> statement-breakpoint
CREATE INDEX members_device ON members(device);
--> statement-breakpoint
CREATE TABLE invitations (
  token TEXT PRIMARY KEY NOT NULL,
  valley TEXT NOT NULL REFERENCES valleys(id) ON DELETE CASCADE,
  expires INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX invitations_valley ON invitations(valley);
--> statement-breakpoint
CREATE TABLE subscriptions (
  device TEXT PRIMARY KEY NOT NULL,
  endpoint TEXT UNIQUE NOT NULL,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL
);
