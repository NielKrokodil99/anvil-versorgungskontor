CREATE TABLE "kontor_state" (
	"id" text PRIMARY KEY NOT NULL,
	"revision" integer DEFAULT 0 NOT NULL,
	"payload" text NOT NULL
);


CREATE TABLE "auth_user" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"email_verified" boolean NOT NULL,
	"image" text,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL
);

CREATE TABLE "auth_account" (
	"id" text PRIMARY KEY NOT NULL,
	"account_id" text NOT NULL,
	"provider_id" text NOT NULL,
	"user_id" text NOT NULL,
	"access_token" text,
	"refresh_token" text,
	"id_token" text,
	"access_token_expires_at" timestamp with time zone,
	"refresh_token_expires_at" timestamp with time zone,
	"scope" text,
	"password" text,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	FOREIGN KEY ("user_id") REFERENCES "auth_user"("id") ON UPDATE no action ON DELETE cascade
);


CREATE TABLE "auth_rate_limit" (
	"id" text PRIMARY KEY NOT NULL,
	"key" text NOT NULL,
	"count" integer NOT NULL,
	"last_request" bigint NOT NULL
);


CREATE TABLE "auth_session" (
	"id" text PRIMARY KEY NOT NULL,
	"token" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"user_id" text NOT NULL,
	FOREIGN KEY ("user_id") REFERENCES "auth_user"("id") ON UPDATE no action ON DELETE cascade
);


CREATE TABLE "auth_verification" (
	"id" text PRIMARY KEY NOT NULL,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL
);


CREATE UNIQUE INDEX "auth_account_provider_idx" ON "auth_account" ("provider_id","account_id");

CREATE INDEX "auth_account_user_idx" ON "auth_account" ("user_id");

CREATE UNIQUE INDEX "auth_rate_limit_key_unique" ON "auth_rate_limit" ("key");

CREATE UNIQUE INDEX "auth_session_token_unique" ON "auth_session" ("token");

CREATE INDEX "auth_session_user_idx" ON "auth_session" ("user_id");

CREATE UNIQUE INDEX "auth_user_email_unique" ON "auth_user" ("email");

CREATE INDEX "auth_verification_identifier_idx" ON "auth_verification" ("identifier");
