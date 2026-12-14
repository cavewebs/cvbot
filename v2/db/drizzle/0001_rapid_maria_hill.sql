CREATE TYPE "public"."application_outcome" AS ENUM('interview', 'offer', 'rejected');--> statement-breakpoint
ALTER TABLE "applications" ADD COLUMN "outcome" "application_outcome";