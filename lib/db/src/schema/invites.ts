import { pgTable, text, real, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const pactInvitesTable = pgTable("pact_invites", {
  id: text("id").primaryKey(),
  fromAddress: text("from_address").notNull(),
  fromName: text("from_name").notNull(),
  toName: text("to_name").notNull(),
  habit: text("habit").notNull(),
  stakePerDay: real("stake_per_day").notNull(),
  durationDays: integer("duration_days").notNull(),
  status: text("status").notNull().default("pending"),
  sentAt: timestamp("sent_at").notNull().defaultNow(),
  respondedAt: timestamp("responded_at"),
});

export const insertPactInviteSchema = createInsertSchema(pactInvitesTable).omit({
  sentAt: true,
  respondedAt: true,
});

export type InsertPactInvite = z.infer<typeof insertPactInviteSchema>;
export type PactInviteRow = typeof pactInvitesTable.$inferSelect;
