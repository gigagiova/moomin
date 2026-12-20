CREATE TABLE home_decor (
  valley TEXT NOT NULL REFERENCES valleys(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  value TEXT NOT NULL,
  PRIMARY KEY (valley,name)
);
--> statement-breakpoint
CREATE TABLE keepsakes (
  id TEXT PRIMARY KEY NOT NULL,
  valley TEXT NOT NULL REFERENCES valleys(id) ON DELETE CASCADE,
  author TEXT NOT NULL,
  device TEXT NOT NULL,
  kind TEXT NOT NULL,
  message TEXT NOT NULL,
  room TEXT NOT NULL,
  anchor TEXT NOT NULL,
  x REAL NOT NULL,
  z REAL NOT NULL,
  created INTEGER NOT NULL,
  photo TEXT
);
--> statement-breakpoint
CREATE INDEX keepsakes_by_valley ON keepsakes(valley,created);
--> statement-breakpoint
CREATE TABLE brushstrokes (
  valley TEXT NOT NULL REFERENCES valleys(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  stroke TEXT NOT NULL,
  created INTEGER NOT NULL,
  PRIMARY KEY (valley,id)
);
