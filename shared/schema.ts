import { sql } from "drizzle-orm";
import { pgTable, text, varchar, jsonb, integer, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;

export const surveys = pgTable("surveys", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  code: varchar("code", { length: 12 }).notNull().unique(),
  title: text("title").notNull().default(""),
  description: text("description").notNull().default(""),
  theme: varchar("theme", { length: 32 }).notNull().default("lavender"),
  ownerSecretHash: varchar("owner_secret_hash", { length: 128 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
});

export const questions = pgTable("questions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  surveyId: varchar("survey_id").notNull().references(() => surveys.id, { onDelete: "cascade" }),
  creatorParticipantHash: varchar("creator_participant_hash", { length: 128 }).notNull(),
  type: varchar("type", { length: 16 }).notNull(),
  title: text("title").notNull(),
  options: jsonb("options").notNull().default(sql`'[]'::jsonb`),
  required: integer("required").notNull().default(0),
  sortOrder: integer("sort_order").notNull().default(0),
  version: integer("version").notNull().default(1),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const responses = pgTable("responses", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  surveyId: varchar("survey_id").notNull().references(() => surveys.id, { onDelete: "cascade" }),
  participantHash: varchar("participant_hash", { length: 128 }).notNull(),
  answers: jsonb("answers").notNull().default(sql`'[]'::jsonb`),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  oneResponsePerParticipant: uniqueIndex("responses_survey_participant_unique").on(table.surveyId, table.participantHash),
}));

export type SurveyRecord = typeof surveys.$inferSelect;
export type QuestionRecord = typeof questions.$inferSelect;
export type ResponseRecord = typeof responses.$inferSelect;
