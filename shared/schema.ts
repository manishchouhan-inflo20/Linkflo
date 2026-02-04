import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer, boolean, timestamp, jsonb, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Re-export auth models
export * from "./models/auth";

// Symbol Sets - Collections of glyphs for encoding URLs
export const symbolSets = pgTable("symbol_sets", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: varchar("name", { length: 100 }).notNull(),
  description: text("description"),
  codeword: varchar("codeword", { length: 32 }).unique(), // Unique identifier for custom sets
  script: varchar("script", { length: 50 }).notNull(), // e.g., "latin", "han", "arabic", "devanagari"
  symbols: text("symbols").array().notNull(), // Array of symbols/characters
  symbolCount: integer("symbol_count").notNull(),
  isDefault: boolean("is_default").default(false),
  isPublic: boolean("is_public").default(true),
  createdBy: varchar("created_by").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Import users from auth for foreign key reference
import { users } from "./models/auth";

export const insertSymbolSetSchema = createInsertSchema(symbolSets).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertSymbolSet = z.infer<typeof insertSymbolSetSchema>;
export type SymbolSet = typeof symbolSets.$inferSelect;

// Inflotypes - Layout templates for glyph arrangements
export const inflotypes = pgTable("inflotypes", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: varchar("name", { length: 100 }).notNull(),
  description: text("description"),
  layout: jsonb("layout").notNull(), // JSON structure defining glyph positions
  minGlyphs: integer("min_glyphs").notNull().default(3),
  maxGlyphs: integer("max_glyphs").notNull().default(25),
  isDefault: boolean("is_default").default(false),
  isPublic: boolean("is_public").default(true),
  createdBy: varchar("created_by").references(() => users.id),
  ipfsCid: varchar("ipfs_cid", { length: 100 }), // IPFS content identifier
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertInflotypeSchema = createInsertSchema(inflotypes).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertInflotype = z.infer<typeof insertInflotypeSchema>;
export type Inflotype = typeof inflotypes.$inferSelect;

// Glyph Records - Stored URL encodings
export const glyphRecords = pgTable("glyph_records", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  originalUrl: text("original_url").notNull(),
  shortCode: varchar("short_code", { length: 50 }).notNull().unique(),
  glyphSequence: text("glyph_sequence").array().notNull(), // Array of glyphs
  symbolSetId: varchar("symbol_set_id").references(() => symbolSets.id, { onDelete: "set null" }),
  inflotypeId: varchar("inflotype_id").references(() => inflotypes.id),
  script: varchar("script", { length: 50 }).notNull(),
  createdBy: varchar("created_by").references(() => users.id),
  isVip: boolean("is_vip").default(false),
  isActive: boolean("is_active").default(true), // Can be deactivated when symbol set is deleted
  accessCount: integer("access_count").default(0),
  blockchainTxHash: varchar("blockchain_tx_hash", { length: 100 }),
  ipfsCid: varchar("ipfs_cid", { length: 100 }),
  expiresAt: timestamp("expires_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  index("idx_glyph_short_code").on(table.shortCode),
  index("idx_glyph_created_by").on(table.createdBy),
]);

export const insertGlyphRecordSchema = createInsertSchema(glyphRecords).omit({
  id: true,
  accessCount: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertGlyphRecord = z.infer<typeof insertGlyphRecordSchema>;
export type GlyphRecord = typeof glyphRecords.$inferSelect;

// Language Stats - Analytics for language usage
export const languageStats = pgTable("language_stats", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  script: varchar("script", { length: 50 }).notNull(),
  encodeCount: integer("encode_count").default(0),
  decodeCount: integer("decode_count").default(0),
  successRate: integer("success_rate").default(100), // Percentage
  avgConfidence: integer("avg_confidence").default(100), // Percentage
  date: timestamp("date").defaultNow(),
}, (table) => [
  index("idx_lang_stats_script").on(table.script),
  index("idx_lang_stats_date").on(table.date),
]);

export const insertLanguageStatSchema = createInsertSchema(languageStats).omit({
  id: true,
});

export type InsertLanguageStat = z.infer<typeof insertLanguageStatSchema>;
export type LanguageStat = typeof languageStats.$inferSelect;

// Blockchain Batches - For VIP batch anchoring to Base L2
export const blockchainBatches = pgTable("blockchain_batches", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  merkleRoot: varchar("merkle_root", { length: 100 }).notNull(),
  recordCount: integer("record_count").notNull(),
  txHash: varchar("tx_hash", { length: 100 }),
  status: varchar("status", { length: 20 }).notNull().default("pending"), // pending, submitted, confirmed
  submittedAt: timestamp("submitted_at"),
  confirmedAt: timestamp("confirmed_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertBlockchainBatchSchema = createInsertSchema(blockchainBatches).omit({
  id: true,
  createdAt: true,
});

export type InsertBlockchainBatch = z.infer<typeof insertBlockchainBatchSchema>;
export type BlockchainBatch = typeof blockchainBatches.$inferSelect;

// Validation schemas for API requests
export const encodeUrlSchema = z.object({
  url: z.string().url(),
  symbolSetId: z.string().optional(),
  inflotypeId: z.string().optional(),
  glyphCount: z.number().min(3).max(25).optional(),
  isVip: z.boolean().optional(),
});

export const decodeGlyphSchema = z.object({
  glyphs: z.array(z.string()),
  script: z.string().optional(),
});

export type EncodeUrlInput = z.infer<typeof encodeUrlSchema>;
export type DecodeGlyphInput = z.infer<typeof decodeGlyphSchema>;
