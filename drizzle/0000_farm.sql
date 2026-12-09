CREATE TABLE records (id TEXT PRIMARY KEY, kind TEXT NOT NULL, body TEXT NOT NULL, actor TEXT NOT NULL, updated TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE ledger_revision (id INTEGER PRIMARY KEY, version INTEGER NOT NULL DEFAULT 0);
--> statement-breakpoint
CREATE TABLE accounts (username TEXT PRIMARY KEY, name TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('admin','employee')), verifier TEXT NOT NULL, must_change INTEGER NOT NULL DEFAULT 1);
--> statement-breakpoint
CREATE TABLE sessions (id TEXT PRIMARY KEY, username TEXT NOT NULL REFERENCES accounts(username), expires INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE login_limits (id TEXT NOT NULL, bucket INTEGER NOT NULL, attempts INTEGER NOT NULL, PRIMARY KEY(id,bucket));
--> statement-breakpoint
CREATE TABLE notices (day TEXT NOT NULL, recipient TEXT NOT NULL, status TEXT NOT NULL, updated INTEGER NOT NULL, PRIMARY KEY(day,recipient));
