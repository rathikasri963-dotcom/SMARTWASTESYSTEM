import { pgTable, serial, text, integer, boolean, real, timestamp, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const wasteTypeEnum = pgEnum("waste_type", ["plastic", "paper", "metal", "glass", "organic", "mixed"]);
export const binStatusEnum = pgEnum("bin_status", ["active", "full", "maintenance"]);
export const scheduleStatusEnum = pgEnum("schedule_status", ["pending", "in-progress", "completed"]);
export const notificationTypeEnum = pgEnum("notification_type", ["bin_full", "maintenance", "collection"]);
export const wasteCategoryEnum = pgEnum("waste_category", ["biodegradable", "non-biodegradable", "recyclable"]);

export const binsTable = pgTable("bins", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  type: wasteTypeEnum("type").notNull(),
  category: wasteCategoryEnum("category").notNull().default("recyclable"),
  status: binStatusEnum("status").notNull().default("active"),
  // Overall fill level (max of the three compartments)
  fillLevel: integer("fill_level").notNull().default(0),
  // Three separate compartment fill levels
  recyclableFill: integer("recyclable_fill").notNull().default(0),
  biodegradableFill: integer("biodegradable_fill").notNull().default(0),
  nonBiodegradableFill: integer("non_biodegradable_fill").notNull().default(0),
  address: text("address").notNull(),
  lat: real("lat").notNull(),
  lng: real("lng").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const classificationsTable = pgTable("classifications", {
  id: serial("id").primaryKey(),
  wasteType: text("waste_type").notNull(),
  description: text("description").notNull(),
  recyclable: boolean("recyclable").notNull().default(false),
  disposalMethod: text("disposal_method").notNull(),
  colorCode: text("color_code").notNull(),
});

export const schedulesTable = pgTable("schedules", {
  id: serial("id").primaryKey(),
  binId: integer("bin_id").references(() => binsTable.id, { onDelete: "cascade" }),
  scheduledDate: text("scheduled_date").notNull(),
  status: scheduleStatusEnum("status").notNull().default("pending"),
  collectorName: text("collector_name").notNull(),
  notes: text("notes"),
});

export const notificationsTable = pgTable("notifications", {
  id: serial("id").primaryKey(),
  binId: integer("bin_id").references(() => binsTable.id, { onDelete: "cascade" }),
  type: notificationTypeEnum("type").notNull(),
  message: text("message").notNull(),
  isRead: boolean("is_read").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertBinSchema = createInsertSchema(binsTable).omit({ id: true, createdAt: true });
export const insertClassificationSchema = createInsertSchema(classificationsTable).omit({ id: true });
export const insertScheduleSchema = createInsertSchema(schedulesTable).omit({ id: true });
export const insertNotificationSchema = createInsertSchema(notificationsTable).omit({ id: true, createdAt: true });

export type Bin = typeof binsTable.$inferSelect;
export type InsertBin = z.infer<typeof insertBinSchema>;
export type Classification = typeof classificationsTable.$inferSelect;
export type InsertClassification = z.infer<typeof insertClassificationSchema>;
export type Schedule = typeof schedulesTable.$inferSelect;
export type InsertSchedule = z.infer<typeof insertScheduleSchema>;
export type Notification = typeof notificationsTable.$inferSelect;
export type InsertNotification = z.infer<typeof insertNotificationSchema>;
