CREATE TABLE "form_ldv_state" (
	"scope" text PRIMARY KEY,
	"revision" bigint DEFAULT 1 NOT NULL,
	"data" jsonb NOT NULL
);
