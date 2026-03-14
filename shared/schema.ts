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
  codeword: varchar("codeword", { length: 50 }), // Optional codeword for custom glyphs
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

// Secret Glyphs - Encrypted message storage
export const secretGlyphs = pgTable("secret_glyphs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").references(() => users.id),
  glyphSequence: text("glyph_sequence").array().notNull(),
  shortCode: varchar("short_code", { length: 50 }).notNull().unique(),
  encryptedPayload: text("encrypted_payload").notNull(),
  accessMode: varchar("access_mode", { length: 20 }).notNull().default("public"),
  recipients: jsonb("recipients"),
  ttl: integer("ttl").default(3600),
  destructMode: varchar("destruct_mode", { length: 20 }).notNull().default("time"),
  viewCount: integer("view_count").default(0),
  maxViews: integer("max_views").default(1),
  isDestroyed: boolean("is_destroyed").default(false),
  symbolSetId: varchar("symbol_set_id").references(() => symbolSets.id),
  createdAt: timestamp("created_at").defaultNow(),
  expiresAt: timestamp("expires_at"),
}, (table) => [
  index("idx_secret_short_code").on(table.shortCode),
  index("idx_secret_user_id").on(table.userId),
  index("idx_secret_expires").on(table.expiresAt),
]);

export const insertSecretGlyphSchema = createInsertSchema(secretGlyphs).omit({
  id: true,
  viewCount: true,
  isDestroyed: true,
  createdAt: true,
});

export type InsertSecretGlyph = z.infer<typeof insertSecretGlyphSchema>;
export type SecretGlyph = typeof secretGlyphs.$inferSelect;

// User Keys - Store public keys for encryption
export const userKeys = pgTable("user_keys", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").references(() => users.id).notNull(),
  label: varchar("label", { length: 100 }).notNull(),
  publicKeyJwk: jsonb("public_key_jwk").notNull(),
  keyType: varchar("key_type", { length: 20 }).notNull().default("RSA-OAEP"),
  isDefault: boolean("is_default").default(false),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("idx_user_keys_user_id").on(table.userId),
]);

export const insertUserKeySchema = createInsertSchema(userKeys).omit({
  id: true,
  createdAt: true,
});

export type InsertUserKey = z.infer<typeof insertUserKeySchema>;
export type UserKey = typeof userKeys.$inferSelect;

// User Consents - Track legal acknowledgments
export const userConsents = pgTable("user_consents", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").references(() => users.id).notNull().unique(),
  disclaimerVersion: varchar("disclaimer_version", { length: 20 }).notNull(),
  privacyVersion: varchar("privacy_version", { length: 20 }).notNull(),
  consentedAt: timestamp("consented_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  index("idx_user_consents_user_id").on(table.userId),
]);

export const insertUserConsentSchema = createInsertSchema(userConsents).omit({
  id: true,
  consentedAt: true,
  updatedAt: true,
});

export type InsertUserConsent = z.infer<typeof insertUserConsentSchema>;
export type UserConsent = typeof userConsents.$inferSelect;

// Validation schemas for API requests
export const encodeUrlSchema = z.object({
  url: z.string().url(),
  symbolSetId: z.string().optional(),
  inflotypeId: z.string().optional(),
  glyphCount: z.number().min(1).max(25).optional(),
  isVip: z.boolean().optional(),
  codeword: z.string().max(50).optional(),
});

export const decodeGlyphSchema = z.object({
  glyphs: z.array(z.string()),
  script: z.string().optional(),
  codeword: z.string().optional(),
});

export const encodeSecretSchema = z.object({
  encryptedPayload: z.string(),
  accessMode: z.enum(["public", "designated", "individual"]),
  recipients: z.array(z.any()).optional(),
  ttl: z.number().min(60).max(31536000).optional(),
  destructMode: z.enum(["view", "time"]).optional(),
  maxViews: z.number().min(1).max(100).optional(),
  symbolSetId: z.string().optional(),
  glyphCount: z.number().min(1).max(12).optional(),
  customGlyphSequence: z.array(z.string()).min(1).max(12).optional(),
});

export const decodeSecretSchema = z.object({
  shortCode: z.string(),
  publicKey: z.any().optional(),
});

export type EncodeUrlInput = z.infer<typeof encodeUrlSchema>;
export type DecodeGlyphInput = z.infer<typeof decodeGlyphSchema>;
export type EncodeSecretInput = z.infer<typeof encodeSecretSchema>;
export type DecodeSecretInput = z.infer<typeof decodeSecretSchema>;

// Glyph Visits - Track individual visits to glyphs and secrets
export const glyphVisits = pgTable("glyph_visits", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  glyphRecordId: varchar("glyph_record_id").references(() => glyphRecords.id, { onDelete: "cascade" }),
  secretGlyphId: varchar("secret_glyph_id").references(() => secretGlyphs.id, { onDelete: "cascade" }),
  
  visitorHash: varchar("visitor_hash", { length: 64 }),
  userId: varchar("user_id").references(() => users.id),
  ipHash: varchar("ip_hash", { length: 64 }),
  
  country: varchar("country", { length: 2 }),
  region: varchar("region", { length: 100 }),
  city: varchar("city", { length: 100 }),
  
  deviceType: varchar("device_type", { length: 20 }),
  browser: varchar("browser", { length: 50 }),
  os: varchar("os", { length: 50 }),
  
  referrer: text("referrer"),
  referrerDomain: varchar("referrer_domain", { length: 255 }),
  
  visitedAt: timestamp("visited_at").defaultNow(),
}, (table) => [
  index("idx_glyph_visits_glyph_record").on(table.glyphRecordId),
  index("idx_glyph_visits_secret").on(table.secretGlyphId),
  index("idx_glyph_visits_date").on(table.visitedAt),
]);

export const insertGlyphVisitSchema = createInsertSchema(glyphVisits).omit({
  id: true,
  visitedAt: true,
});

export type InsertGlyphVisit = z.infer<typeof insertGlyphVisitSchema>;
export type GlyphVisit = typeof glyphVisits.$inferSelect;

// Audit Log - Comprehensive activity tracking
export const auditLog = pgTable("audit_log", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),

  action: varchar("action", { length: 50 }).notNull(),
  entityType: varchar("entity_type", { length: 30 }).notNull(),
  entityId: varchar("entity_id", { length: 255 }),

  userId: varchar("user_id").references(() => users.id),
  sessionHash: varchar("session_hash", { length: 64 }),

  ipHash: varchar("ip_hash", { length: 64 }),
  ipAddress: varchar("ip_address", { length: 45 }),
  country: varchar("country", { length: 2 }),
  region: varchar("region", { length: 100 }),
  city: varchar("city", { length: 100 }),

  deviceType: varchar("device_type", { length: 20 }),
  browser: varchar("browser", { length: 50 }),
  os: varchar("os", { length: 50 }),
  userAgent: text("user_agent"),

  referrer: text("referrer"),
  referrerDomain: varchar("referrer_domain", { length: 255 }),

  metadata: jsonb("metadata"),

  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("idx_audit_log_action").on(table.action),
  index("idx_audit_log_entity").on(table.entityType, table.entityId),
  index("idx_audit_log_user").on(table.userId),
  index("idx_audit_log_date").on(table.createdAt),
]);

export const insertAuditLogSchema = createInsertSchema(auditLog).omit({
  id: true,
  createdAt: true,
});

export type InsertAuditLog = z.infer<typeof insertAuditLogSchema>;
export type AuditLog = typeof auditLog.$inferSelect;

// Admin Settings - System configuration
export const adminSettings = pgTable("admin_settings", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  key: varchar("key", { length: 100 }).notNull().unique(),
  value: jsonb("value").notNull(),
  description: text("description"),
  updatedBy: varchar("updated_by").references(() => users.id),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertAdminSettingSchema = createInsertSchema(adminSettings).omit({
  id: true,
  updatedAt: true,
});

export type InsertAdminSetting = z.infer<typeof insertAdminSettingSchema>;
export type AdminSetting = typeof adminSettings.$inferSelect;
