import { sql } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type { AppContent, FormSpec, Profile, StandingAnswers } from "./types.ts";

const ts = (name: string) => timestamp(name, { withTimezone: true });
const createdAt = () => ts("created_at").notNull().defaultNow();
const updatedAt = () =>
  ts("updated_at")
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

export const applicationStatus = pgEnum("application_status", [
  "preparing",
  "ready_for_review",
  "needs_input",
  "queued",
  "running",
  "needs_tap",
  "submitted",
  "failed",
  "skipped",
]);
export const matchState = pgEnum("match_state", ["new", "dismissed", "applied"]);
export const atsKind = pgEnum("ats_kind", ["greenhouse", "lever", "ashby"]);
export const applyMode = pgEnum("apply_mode", ["auto", "review"]);
/** Set by the user in the tracker until stage 2 reads replies. */
export const applicationOutcome = pgEnum("application_outcome", ["interview", "offer", "rejected"]);

// Auth.js tables: column property names match what @auth/drizzle-adapter expects.
export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name"),
  email: text("email").notNull().unique(),
  emailVerified: ts("email_verified"),
  image: text("image"),
  plan: text("plan").notNull().default("free"),
  /** When the last daily digest was handed to the mail provider (R30). */
  digestSentAt: ts("digest_sent_at"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const accounts = pgTable(
  "accounts",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    provider: text("provider").notNull(),
    providerAccountId: text("provider_account_id").notNull(),
    refresh_token: text("refresh_token"),
    access_token: text("access_token"),
    expires_at: integer("expires_at"),
    token_type: text("token_type"),
    scope: text("scope"),
    id_token: text("id_token"),
    session_state: text("session_state"),
  },
  (t) => [primaryKey({ columns: [t.provider, t.providerAccountId] })],
);

export const sessions = pgTable("sessions", {
  sessionToken: text("session_token").primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expires: ts("expires").notNull(),
});

export const verificationTokens = pgTable(
  "verification_tokens",
  {
    identifier: text("identifier").notNull(),
    token: text("token").notNull(),
    expires: ts("expires").notNull(),
  },
  (t) => [primaryKey({ columns: [t.identifier, t.token] })],
);

/** updated_at is written with the database's clock (web/lib/actions.ts), as preparedAt is read (worker apply.ts load). */
export const profiles = pgTable("profiles", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  data: jsonb("data").$type<Profile>().notNull(),
  standingAnswers: jsonb("standing_answers").$type<StandingAnswers>().notNull().default({ other: {} }),
  originalFileKey: text("original_file_key"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const preferences = pgTable("preferences", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  keywords: text("keywords").array().notNull().default(sql`'{}'`),
  locations: text("locations").array().notNull().default(sql`'{}'`),
  remoteOk: boolean("remote_ok").notNull().default(true),
  seniority: text("seniority"),
  excludedCompanies: text("excluded_companies").array().notNull().default(sql`'{}'`),
  mode: applyMode("mode").notNull().default("auto"),
  dailyCap: integer("daily_cap").notNull().default(10),
  minScore: integer("min_score").notNull().default(75),
  autoConsentAt: ts("auto_consent_at"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const companies = pgTable(
  "companies",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    atsKind: atsKind("ats_kind").notNull(),
    /** As the board writes it: the feed API is called with it. Unique ignoring case (a pasted "Acme" is "acme"). */
    boardSlug: text("board_slug").notNull(),
    lastFetchedAt: ts("last_fetched_at"),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("companies_ats_kind_board_slug_lower_idx").on(t.atsKind, sql`lower(${t.boardSlug})`)],
);

export const jobs = pgTable(
  "jobs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    companyId: uuid("company_id")
      .notNull()
      .references(() => companies.id, { onDelete: "cascade" }),
    externalId: text("external_id").notNull(),
    title: text("title").notNull(),
    location: text("location"),
    remote: boolean("remote"),
    description: text("description"),
    url: text("url").notNull(),
    postedAt: ts("posted_at"),
    closedAt: ts("closed_at"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [unique().on(t.companyId, t.externalId)],
);

export const matches = pgTable(
  "matches",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    jobId: uuid("job_id")
      .notNull()
      .references(() => jobs.id, { onDelete: "cascade" }),
    score: integer("score").notNull(),
    reason: text("reason"),
    state: matchState("state").notNull().default("new"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [unique().on(t.userId, t.jobId), index("matches_user_state_idx").on(t.userId, t.state)],
);

export const applications = pgTable(
  "applications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    jobId: uuid("job_id")
      .notNull()
      .references(() => jobs.id, { onDelete: "cascade" }),
    status: applicationStatus("status").notNull().default("preparing"),
    attempts: integer("attempts").notNull().default(0),
    preparedAt: ts("prepared_at"),
    formSpec: jsonb("form_spec").$type<FormSpec>(),
    content: jsonb("content").$type<AppContent>(),
    cvPdfKey: text("cv_pdf_key"),
    screenshotKey: text("screenshot_key"),
    reason: text("reason"),
    outcome: applicationOutcome("outcome"),
    tapToken: text("tap_token"),
    tapExpiresAt: ts("tap_expires_at"),
    inputExpiresAt: ts("input_expires_at"),
    claimedAt: ts("claimed_at"),
    submittedAt: ts("submitted_at"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [unique().on(t.userId, t.jobId), index("applications_status_idx").on(t.status)],
);

export const savedAnswers = pgTable(
  "saved_answers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    questionKey: text("question_key").notNull(),
    answer: text("answer").notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [unique().on(t.userId, t.questionKey)],
);

export type ApplicationStatus = (typeof applicationStatus.enumValues)[number];
export type Application = typeof applications.$inferSelect;
