import { db } from "./db";
import { eq, desc, and } from "drizzle-orm";
import {
  symbolSets,
  inflotypes,
  glyphRecords,
  languageStats,
  blockchainBatches,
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
      createdBy: input.createdBy,
      isVip: input.isVip || false,
    }).returning();

    // Update language stats
    await this.updateLanguageStat(script, true, 100);

    return record;
  }

  async decodeGlyphs(input: DecodeGlyphInput): Promise<GlyphRecord | null> {
    // Find matching glyph record
    const allRecords = await db.select().from(glyphRecords);
    const match = findGlyphMatch(input.glyphs, allRecords);
    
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
}

export const storage = new DatabaseStorage();
