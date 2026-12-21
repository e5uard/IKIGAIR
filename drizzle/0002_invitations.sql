ALTER TABLE editions ADD COLUMN owner TEXT;
--> statement-breakpoint
CREATE TABLE invitations (
  id TEXT PRIMARY KEY, owner TEXT NOT NULL, version TEXT NOT NULL,
  material TEXT NOT NULL, point TEXT NOT NULL, question TEXT NOT NULL, author TEXT NOT NULL,
  listed INTEGER NOT NULL, writable INTEGER NOT NULL, created INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE responses (
  id TEXT PRIMARY KEY, invitation TEXT NOT NULL REFERENCES invitations(id) ON DELETE CASCADE,
  owner TEXT NOT NULL, author TEXT NOT NULL, body TEXT NOT NULL, created INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX responses_by_invitation ON responses(invitation,created);
--> statement-breakpoint
INSERT INTO invitations VALUES ('studio','', 'b3','shell','grain',
  'Where should the wood meet the metal so you can open the shell by touch?', 'Studio',1,1,0);
