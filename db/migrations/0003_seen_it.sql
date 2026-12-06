CREATE TABLE "watched_imports" (
	"user_id" varchar(255) NOT NULL,
	"source_type" varchar(20) NOT NULL,
	"titles" integer NOT NULL,
	"imported_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "watched_imports_user_id_source_type_pk" PRIMARY KEY("user_id","source_type")
);
--> statement-breakpoint
ALTER TABLE "watched_imports" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "watched_titles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" varchar(255) NOT NULL,
	"media_type" varchar(10) NOT NULL,
	"tmdb_id" integer NOT NULL,
	"source" varchar(20) DEFAULT 'seen_it' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "watched_titles_user_id_media_type_tmdb_id_unique" UNIQUE("user_id","media_type","tmdb_id")
);
--> statement-breakpoint
ALTER TABLE "watched_titles" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "skip_watched" boolean DEFAULT false NOT NULL;