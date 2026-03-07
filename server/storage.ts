import { db } from "./db";
import { eq, desc, and, lt, count, sql } from "drizzle-orm";
import {
  symbolSets,
  inflotypes,
  glyphRecords,
  languageStats,
  blockchainBatches,
  secretGlyphs,
  userKeys,
  userConsents,
  glyphVisits,
  adminSettings,
  auditLog,
  type InsertSymbolSet,
  type SymbolSet,
  type InsertInflotype,
  type Inflotype,
  type InsertGlyphRecord,
  type GlyphRecord,
  type InsertLanguageStat,
  type LanguageStat,
  type EncodeUrlInput,
  type DecodeGlyphInput,
  type InsertSecretGlyph,
  type SecretGlyph,
  type InsertUserKey,
  type UserKey,
  type EncodeSecretInput,
  type InsertUserConsent,
  type UserConsent,
  type InsertGlyphVisit,
  type GlyphVisit,
  type InsertAdminSetting,
  type AdminSetting,
  type InsertAuditLog,
  type AuditLog,
} from "@shared/schema";
import { detectScript, generateShortCode, encodeUrlToGlyphs, findGlyphMatch } from "./lib/encoding";

export interface IStorage {
  // Symbol Sets
  getPublicSymbolSets(): Promise<SymbolSet[]>;
  getDefaultSymbolSets(): Promise<SymbolSet[]>;
  getSymbolSet(id: string): Promise<SymbolSet | undefined>;
  getUserSymbolSets(userId: string): Promise<SymbolSet[]>;
  createSymbolSet(data: InsertSymbolSet): Promise<SymbolSet>;
  deleteSymbolSet(id: string, userId: string): Promise<boolean>;
  getGlyphsBySymbolSet(symbolSetId: string): Promise<GlyphRecord[]>;
  getTopSymbolSetUsage(limit?: number): Promise<{ symbolSetId: string; usageCount: number }[]>;
  deactivateGlyphsBySymbolSet(symbolSetId: string): Promise<number>;
  replaceGlyphsSymbolSet(oldSymbolSetId: string, newSymbolSetId: string): Promise<number>;
  deleteGlyphsBySymbolSet(symbolSetId: string): Promise<number>;
  
  // Inflotypes
  getPublicInflotypes(): Promise<Inflotype[]>;
  getInflotype(id: string): Promise<Inflotype | undefined>;
  createInflotype(data: InsertInflotype): Promise<Inflotype>;
  
  // Glyph Records
  encodeUrl(input: EncodeUrlInput & { createdBy?: string }): Promise<GlyphRecord>;
  decodeGlyphs(input: DecodeGlyphInput): Promise<GlyphRecord | null>;
  getGlyphRecordByShortCode(shortCode: string): Promise<GlyphRecord | undefined>;
  getUserGlyphRecords(userId: string): Promise<GlyphRecord[]>;
  incrementAccessCount(id: string): Promise<void>;
  deleteGlyphRecord(id: string, userId: string): Promise<boolean>;
  
  // Language Stats
  getLanguageStats(): Promise<LanguageStat[]>;
  updateLanguageStat(script: string, success: boolean, confidence: number): Promise<void>;
  
  // Secret Glyphs
  createSecretGlyph(input: EncodeSecretInput & { userId?: string }): Promise<SecretGlyph>;
  getSecretByShortCode(shortCode: string): Promise<SecretGlyph | undefined>;
  getUserSecrets(userId: string): Promise<SecretGlyph[]>;
  incrementSecretViewCount(id: string): Promise<SecretGlyph | undefined>;
  destroySecret(id: string): Promise<boolean>;
  deleteSecret(id: string, userId: string): Promise<boolean>;
  renewSecret(id: string, userId: string, ttl: number): Promise<SecretGlyph | undefined>;
  cleanupExpiredSecrets(): Promise<number>;
  
  // User Keys
  getUserKeys(userId: string): Promise<UserKey[]>;
  createUserKey(data: InsertUserKey): Promise<UserKey>;
  deleteUserKey(id: string, userId: string): Promise<boolean>;
  
  // User Consents
  getUserConsent(userId: string): Promise<UserConsent | undefined>;
  upsertUserConsent(data: InsertUserConsent): Promise<UserConsent>;
  
  // Users
  getUser(userId: string): Promise<{ id: string; isSuperAdmin: boolean | null } | undefined>;
  getAllUsers(): Promise<{ id: string; email: string | null; firstName: string | null; lastName: string | null; isSuperAdmin: boolean | null; createdAt: Date | null }[]>;
  
  // Glyph Visits (Analytics)
  recordVisit(data: InsertGlyphVisit): Promise<GlyphVisit>;
  getGlyphVisits(glyphRecordId: string): Promise<GlyphVisit[]>;
  getSecretVisits(secretGlyphId: string): Promise<GlyphVisit[]>;
  getAllVisits(options?: { limit?: number; offset?: number }): Promise<GlyphVisit[]>;
  getVisitStats(): Promise<{
    totalVisits: number;
    uniqueVisitors: number;
    topCountries: { country: string; count: number }[];
    topBrowsers: { browser: string; count: number }[];
    recentVisits: GlyphVisit[];
  }>;
  
  // Audit Log
  recordAuditEvent(data: InsertAuditLog): Promise<AuditLog>;
  getAuditLogs(options?: { limit?: number; offset?: number; action?: string; entityType?: string; userId?: string }): Promise<AuditLog[]>;
  getAuditLogCount(options?: { action?: string; entityType?: string; userId?: string }): Promise<number>;

  // Admin Settings
  getAdminSetting(key: string): Promise<AdminSetting | undefined>;
  setAdminSetting(key: string, value: unknown, description?: string, updatedBy?: string): Promise<AdminSetting>;
  getAllAdminSettings(): Promise<AdminSetting[]>;
}

class DatabaseStorage implements IStorage {
  // Symbol Sets
  async getPublicSymbolSets(): Promise<SymbolSet[]> {
    return db.select().from(symbolSets).where(eq(symbolSets.isPublic, true));
  }

  async getDefaultSymbolSets(): Promise<SymbolSet[]> {
    return db.select().from(symbolSets).where(eq(symbolSets.isDefault, true));
  }

  async getSymbolSet(id: string): Promise<SymbolSet | undefined> {
    const [set] = await db.select().from(symbolSets).where(eq(symbolSets.id, id));
    return set;
  }

  async getUserSymbolSets(userId: string): Promise<SymbolSet[]> {
    return db.select().from(symbolSets)
      .where(and(eq(symbolSets.createdBy, userId), eq(symbolSets.isDefault, false)))
      .orderBy(desc(symbolSets.createdAt));
  }

  async createSymbolSet(data: InsertSymbolSet): Promise<SymbolSet> {
    const [set] = await db.insert(symbolSets).values({
      ...data,
      symbolCount: data.symbols.length,
    }).returning();
    return set;
  }

  async deleteSymbolSet(id: string, userId: string): Promise<boolean> {
    // Only allow deleting non-default sets owned by the user
    const result = await db.delete(symbolSets)
      .where(and(
        eq(symbolSets.id, id),
        eq(symbolSets.createdBy, userId),
        eq(symbolSets.isDefault, false)
      ))
      .returning();
    return result.length > 0;
  }

  async getGlyphsBySymbolSet(symbolSetId: string): Promise<GlyphRecord[]> {
    return db.select().from(glyphRecords).where(eq(glyphRecords.symbolSetId, symbolSetId));
  }

  async getTopSymbolSetUsage(limit: number = 10): Promise<{ symbolSetId: string; usageCount: number }[]> {
    const results = await db
      .select({
        symbolSetId: glyphRecords.symbolSetId,
        usageCount: count(glyphRecords.id),
      })
      .from(glyphRecords)
      .where(sql`${glyphRecords.symbolSetId} IS NOT NULL`)
      .groupBy(glyphRecords.symbolSetId)
      .orderBy(desc(count(glyphRecords.id)))
      .limit(limit);
    return results.map(r => ({ symbolSetId: r.symbolSetId!, usageCount: Number(r.usageCount) }));
  }

  async deactivateGlyphsBySymbolSet(symbolSetId: string): Promise<number> {
    const result = await db.update(glyphRecords)
      .set({ isActive: false })
      .where(eq(glyphRecords.symbolSetId, symbolSetId))
      .returning();
    return result.length;
  }

  async replaceGlyphsSymbolSet(oldSymbolSetId: string, newSymbolSetId: string): Promise<number> {
    const result = await db.update(glyphRecords)
      .set({ symbolSetId: newSymbolSetId })
      .where(eq(glyphRecords.symbolSetId, oldSymbolSetId))
      .returning();
    return result.length;
  }

  async deleteGlyphsBySymbolSet(symbolSetId: string): Promise<number> {
    const result = await db.delete(glyphRecords)
      .where(eq(glyphRecords.symbolSetId, symbolSetId))
      .returning();
    return result.length;
  }

  // Inflotypes
  async getPublicInflotypes(): Promise<Inflotype[]> {
    return db.select().from(inflotypes).where(eq(inflotypes.isPublic, true));
  }

  async getInflotype(id: string): Promise<Inflotype | undefined> {
    const [inflotype] = await db.select().from(inflotypes).where(eq(inflotypes.id, id));
    return inflotype;
  }

  async createInflotype(data: InsertInflotype): Promise<Inflotype> {
    const [inflotype] = await db.insert(inflotypes).values(data).returning();
    return inflotype;
  }

  // Glyph Records
  async encodeUrl(input: EncodeUrlInput & { createdBy?: string }): Promise<GlyphRecord> {
    // Get symbol set (use default if not specified)
    let symbolSet: SymbolSet | undefined;
    if (input.symbolSetId) {
      symbolSet = await this.getSymbolSet(input.symbolSetId);
    } else {
      const defaults = await this.getDefaultSymbolSets();
      symbolSet = defaults[0];
    }

    if (!symbolSet) {
      throw new Error("No symbol set available");
    }

    // Generate glyph sequence
    const glyphCount = input.glyphCount || 6;
    const glyphSequence = encodeUrlToGlyphs(input.url, symbolSet.symbols, glyphCount);
    const shortCode = generateShortCode();
    const script = symbolSet.script;

    // Store the record
    const [record] = await db.insert(glyphRecords).values({
      originalUrl: input.url,
      shortCode,
      glyphSequence,
      symbolSetId: symbolSet.id,
      inflotypeId: input.inflotypeId,
      script,
      codeword: input.codeword,
      createdBy: input.createdBy,
      isVip: input.isVip || false,
    }).returning();

    // Update language stats
    await this.updateLanguageStat(script, true, 100);

    return record;
  }

  async decodeGlyphs(input: DecodeGlyphInput): Promise<GlyphRecord | null> {
    // Find matching glyph record
    let records: GlyphRecord[];
    
    // If codeword provided, filter by it first
    if (input.codeword) {
      records = await db.select().from(glyphRecords)
        .where(eq(glyphRecords.codeword, input.codeword));
    } else {
      records = await db.select().from(glyphRecords);
    }
    
    const match = findGlyphMatch(input.glyphs, records);
    
    if (match) {
      const script = input.script || match.script;
      await this.updateLanguageStat(script, true, 95);
    }
    
    return match;
  }

  async getGlyphRecordByShortCode(shortCode: string): Promise<GlyphRecord | undefined> {
    const [record] = await db.select().from(glyphRecords).where(eq(glyphRecords.shortCode, shortCode));
    return record;
  }

  async getUserGlyphRecords(userId: string): Promise<GlyphRecord[]> {
    return db.select().from(glyphRecords)
      .where(eq(glyphRecords.createdBy, userId))
      .orderBy(desc(glyphRecords.createdAt));
  }

  async incrementAccessCount(id: string): Promise<void> {
    const [record] = await db.select().from(glyphRecords).where(eq(glyphRecords.id, id));
    if (record) {
      await db.update(glyphRecords)
        .set({ accessCount: (record.accessCount || 0) + 1 })
        .where(eq(glyphRecords.id, id));
    }
  }

  async deleteGlyphRecord(id: string, userId: string): Promise<boolean> {
    const result = await db.delete(glyphRecords)
      .where(and(eq(glyphRecords.id, id), eq(glyphRecords.createdBy, userId)))
      .returning();
    return result.length > 0;
  }

  // Language Stats
  async getLanguageStats(): Promise<LanguageStat[]> {
    return db.select().from(languageStats).orderBy(desc(languageStats.encodeCount));
  }

  async updateLanguageStat(script: string, success: boolean, confidence: number): Promise<void> {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const [existing] = await db.select().from(languageStats)
      .where(and(
        eq(languageStats.script, script),
      ));

    if (existing) {
      const newEncodeCount = (existing.encodeCount || 0) + 1;
      const newSuccessRate = success 
        ? Math.round(((existing.successRate || 100) * (existing.encodeCount || 0) + 100) / newEncodeCount)
        : Math.round(((existing.successRate || 100) * (existing.encodeCount || 0)) / newEncodeCount);
      const newAvgConfidence = Math.round(((existing.avgConfidence || 100) * (existing.encodeCount || 0) + confidence) / newEncodeCount);

      await db.update(languageStats)
        .set({
          encodeCount: newEncodeCount,
          successRate: newSuccessRate,
          avgConfidence: newAvgConfidence,
        })
        .where(eq(languageStats.id, existing.id));
    } else {
      await db.insert(languageStats).values({
        script,
        encodeCount: 1,
        successRate: success ? 100 : 0,
        avgConfidence: confidence,
        date: today,
      });
    }
  }

  // Secret Glyphs
  async createSecretGlyph(input: EncodeSecretInput & { userId?: string }): Promise<SecretGlyph> {
    let symbolSet: SymbolSet | undefined;
    if (input.symbolSetId) {
      symbolSet = await this.getSymbolSet(input.symbolSetId);
    } else {
      const defaults = await this.getDefaultSymbolSets();
      symbolSet = defaults[0];
    }

    if (!symbolSet) {
      throw new Error("No symbol set available");
    }

    const glyphCount = input.glyphCount || 6;
    const glyphSequence = input.customGlyphSequence || encodeUrlToGlyphs(input.encryptedPayload, symbolSet.symbols, glyphCount);
    const shortCode = generateShortCode();
    
    const ttl = input.ttl || 3600;
    const expiresAt = new Date(Date.now() + ttl * 1000);

    const [secret] = await db.insert(secretGlyphs).values({
      userId: input.userId,
      glyphSequence,
      shortCode,
      encryptedPayload: input.encryptedPayload,
      accessMode: input.accessMode,
      recipients: input.recipients,
      ttl,
      destructMode: input.destructMode || "time",
      maxViews: input.maxViews || 1,
      symbolSetId: symbolSet.id,
      expiresAt,
    }).returning();

    return secret;
  }

  async getSecretByShortCode(shortCode: string): Promise<SecretGlyph | undefined> {
    const [secret] = await db.select().from(secretGlyphs)
      .where(eq(secretGlyphs.shortCode, shortCode));
    return secret;
  }

  async getUserSecrets(userId: string): Promise<SecretGlyph[]> {
    return db.select().from(secretGlyphs)
      .where(and(
        eq(secretGlyphs.userId, userId),
        eq(secretGlyphs.isDestroyed, false)
      ))
      .orderBy(desc(secretGlyphs.createdAt));
  }

  async incrementSecretViewCount(id: string): Promise<SecretGlyph | undefined> {
    const [secret] = await db.select().from(secretGlyphs).where(eq(secretGlyphs.id, id));
    if (!secret) return undefined;

    const newViewCount = (secret.viewCount || 0) + 1;
    const [updated] = await db.update(secretGlyphs)
      .set({ viewCount: newViewCount })
      .where(eq(secretGlyphs.id, id))
      .returning();
    
    return updated;
  }

  async destroySecret(id: string): Promise<boolean> {
    const result = await db.update(secretGlyphs)
      .set({ isDestroyed: true })
      .where(eq(secretGlyphs.id, id))
      .returning();
    return result.length > 0;
  }

  async renewSecret(id: string, userId: string, ttl: number): Promise<SecretGlyph | undefined> {
    const now = new Date();
    const expiresAt = new Date(now.getTime() + ttl * 1000);
    const result = await db.update(secretGlyphs)
      .set({ 
        isDestroyed: false, 
        viewCount: 0, 
        expiresAt,
        createdAt: now,
      })
      .where(and(eq(secretGlyphs.id, id), eq(secretGlyphs.userId, userId)))
      .returning();
    return result[0];
  }

  async deleteSecret(id: string, userId: string): Promise<boolean> {
    const result = await db.delete(secretGlyphs)
      .where(and(eq(secretGlyphs.id, id), eq(secretGlyphs.userId, userId)))
      .returning();
    return result.length > 0;
  }

  async cleanupExpiredSecrets(): Promise<number> {
    const now = new Date();
    const result = await db.update(secretGlyphs)
      .set({ isDestroyed: true })
      .where(and(
        lt(secretGlyphs.expiresAt, now),
        eq(secretGlyphs.isDestroyed, false)
      ))
      .returning();
    return result.length;
  }

  // User Keys
  async getUserKeys(userId: string): Promise<UserKey[]> {
    return db.select().from(userKeys)
      .where(eq(userKeys.userId, userId))
      .orderBy(desc(userKeys.createdAt));
  }

  async createUserKey(data: InsertUserKey): Promise<UserKey> {
    const [key] = await db.insert(userKeys).values(data).returning();
    return key;
  }

  async deleteUserKey(id: string, userId: string): Promise<boolean> {
    const result = await db.delete(userKeys)
      .where(and(eq(userKeys.id, id), eq(userKeys.userId, userId)))
      .returning();
    return result.length > 0;
  }

  // User Consents
  async getUserConsent(userId: string): Promise<UserConsent | undefined> {
    const [consent] = await db.select().from(userConsents)
      .where(eq(userConsents.userId, userId));
    return consent;
  }

  async upsertUserConsent(data: InsertUserConsent): Promise<UserConsent> {
    const existing = await this.getUserConsent(data.userId);
    if (existing) {
      const [updated] = await db.update(userConsents)
        .set({
          disclaimerVersion: data.disclaimerVersion,
          privacyVersion: data.privacyVersion,
          updatedAt: new Date(),
        })
        .where(eq(userConsents.userId, data.userId))
        .returning();
      return updated;
    }
    const [consent] = await db.insert(userConsents).values(data).returning();
    return consent;
  }
  
  async getUser(userId: string): Promise<{ id: string; isSuperAdmin: boolean | null } | undefined> {
    const { users } = await import("@shared/models/auth");
    const [user] = await db.select({ id: users.id, isSuperAdmin: users.isSuperAdmin })
      .from(users)
      .where(eq(users.id, userId));
    return user;
  }

  async getAllUsers(): Promise<{ id: string; email: string | null; firstName: string | null; lastName: string | null; isSuperAdmin: boolean | null; createdAt: Date | null }[]> {
    const { users } = await import("@shared/models/auth");
    return db.select({
      id: users.id,
      email: users.email,
      firstName: users.firstName,
      lastName: users.lastName,
      isSuperAdmin: users.isSuperAdmin,
      createdAt: users.createdAt,
    }).from(users).orderBy(desc(users.createdAt));
  }
  
  // Glyph Visits (Analytics)
  async recordVisit(data: InsertGlyphVisit): Promise<GlyphVisit> {
    const [visit] = await db.insert(glyphVisits).values(data).returning();
    return visit;
  }
  
  async getGlyphVisits(glyphRecordId: string): Promise<GlyphVisit[]> {
    return db.select().from(glyphVisits)
      .where(eq(glyphVisits.glyphRecordId, glyphRecordId))
      .orderBy(desc(glyphVisits.visitedAt));
  }
  
  async getSecretVisits(secretGlyphId: string): Promise<GlyphVisit[]> {
    return db.select().from(glyphVisits)
      .where(eq(glyphVisits.secretGlyphId, secretGlyphId))
      .orderBy(desc(glyphVisits.visitedAt));
  }
  
  async getAllVisits(options?: { limit?: number; offset?: number }): Promise<GlyphVisit[]> {
    const limit = options?.limit || 100;
    const offset = options?.offset || 0;
    return db.select().from(glyphVisits)
      .orderBy(desc(glyphVisits.visitedAt))
      .limit(limit)
      .offset(offset);
  }
  
  async getVisitStats(): Promise<{
    totalVisits: number;
    uniqueVisitors: number;
    topCountries: { country: string; count: number }[];
    topBrowsers: { browser: string; count: number }[];
    recentVisits: GlyphVisit[];
  }> {
    const allVisits = await db.select().from(glyphVisits);
    
    const uniqueVisitorHashes = new Set(allVisits.map(v => v.visitorHash).filter(Boolean));
    
    const countryCounts: Record<string, number> = {};
    const browserCounts: Record<string, number> = {};
    
    for (const visit of allVisits) {
      if (visit.country) {
        countryCounts[visit.country] = (countryCounts[visit.country] || 0) + 1;
      }
      if (visit.browser) {
        browserCounts[visit.browser] = (browserCounts[visit.browser] || 0) + 1;
      }
    }
    
    const topCountries = Object.entries(countryCounts)
      .map(([country, count]) => ({ country, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);
    
    const topBrowsers = Object.entries(browserCounts)
      .map(([browser, count]) => ({ browser, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);
    
    const recentVisits = allVisits
      .sort((a, b) => new Date(b.visitedAt || 0).getTime() - new Date(a.visitedAt || 0).getTime())
      .slice(0, 20);
    
    return {
      totalVisits: allVisits.length,
      uniqueVisitors: uniqueVisitorHashes.size,
      topCountries,
      topBrowsers,
      recentVisits,
    };
  }
  
  // Admin Settings
  async getAdminSetting(key: string): Promise<AdminSetting | undefined> {
    const [setting] = await db.select().from(adminSettings)
      .where(eq(adminSettings.key, key));
    return setting;
  }
  
  async setAdminSetting(key: string, value: unknown, description?: string, updatedBy?: string): Promise<AdminSetting> {
    const existing = await this.getAdminSetting(key);
    if (existing) {
      const [updated] = await db.update(adminSettings)
        .set({ value, description, updatedBy, updatedAt: new Date() })
        .where(eq(adminSettings.key, key))
        .returning();
      return updated;
    }
    const [setting] = await db.insert(adminSettings)
      .values({ key, value, description, updatedBy })
      .returning();
    return setting;
  }
  
  async getAllAdminSettings(): Promise<AdminSetting[]> {
    return db.select().from(adminSettings);
  }

  // Audit Log
  async recordAuditEvent(data: InsertAuditLog): Promise<AuditLog> {
    const [entry] = await db.insert(auditLog).values(data).returning();
    return entry;
  }

  async getAuditLogs(options?: { limit?: number; offset?: number; action?: string; entityType?: string; userId?: string }): Promise<AuditLog[]> {
    const conditions = [];
    if (options?.action) conditions.push(eq(auditLog.action, options.action));
    if (options?.entityType) conditions.push(eq(auditLog.entityType, options.entityType));
    if (options?.userId) conditions.push(eq(auditLog.userId, options.userId));

    const query = db.select().from(auditLog)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(auditLog.createdAt))
      .limit(options?.limit || 100)
      .offset(options?.offset || 0);

    return query;
  }

  async getAuditLogCount(options?: { action?: string; entityType?: string; userId?: string }): Promise<number> {
    const conditions = [];
    if (options?.action) conditions.push(eq(auditLog.action, options.action));
    if (options?.entityType) conditions.push(eq(auditLog.entityType, options.entityType));
    if (options?.userId) conditions.push(eq(auditLog.userId, options.userId));

    const [result] = await db.select({ total: count() }).from(auditLog)
      .where(conditions.length > 0 ? and(...conditions) : undefined);
    return result?.total || 0;
  }
}

export const storage = new DatabaseStorage();
