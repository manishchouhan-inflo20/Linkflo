import { db } from "../db";
import { symbolSets, inflotypes } from "@shared/schema";
import { DEFAULT_SYMBOL_SETS } from "./encoding";
import { eq } from "drizzle-orm";

export async function initializeDefaultData() {
  console.log("Checking for default data...");

  try {
    // Check existing default symbol sets
    const existingDefaults = await db.select().from(symbolSets).where(eq(symbolSets.isDefault, true));
    const existingNames = new Set(existingDefaults.map(s => s.name));
    
    console.log(`Found ${existingDefaults.length} existing default symbol sets`);
    console.log("Checking for missing default symbol sets...");

    // Create default symbol sets
    const symbolSetData = [
      {
        name: DEFAULT_SYMBOL_SETS.english.name,
        description: "Common English words for creating readable glyph sequences",
        script: DEFAULT_SYMBOL_SETS.english.script,
        symbols: DEFAULT_SYMBOL_SETS.english.symbols,
        symbolCount: DEFAULT_SYMBOL_SETS.english.symbols.length,
        isDefault: true,
        isPublic: true,
      },
      {
        name: DEFAULT_SYMBOL_SETS.chinese.name,
        description: "Beautiful Chinese characters representing nature, emotions, and culture",
        script: DEFAULT_SYMBOL_SETS.chinese.script,
        symbols: DEFAULT_SYMBOL_SETS.chinese.symbols,
        symbolCount: DEFAULT_SYMBOL_SETS.chinese.symbols.length,
        isDefault: true,
        isPublic: true,
      },
      {
        name: DEFAULT_SYMBOL_SETS.arabic.name,
        description: "Arabic words representing nature, virtues, and cultural concepts",
        script: DEFAULT_SYMBOL_SETS.arabic.script,
        symbols: DEFAULT_SYMBOL_SETS.arabic.symbols,
        symbolCount: DEFAULT_SYMBOL_SETS.arabic.symbols.length,
        isDefault: true,
        isPublic: true,
      },
      {
        name: DEFAULT_SYMBOL_SETS.emoji.name,
        description: "Colorful emoji symbols for fun and expressive glyph sequences",
        script: DEFAULT_SYMBOL_SETS.emoji.script,
        symbols: DEFAULT_SYMBOL_SETS.emoji.symbols,
        symbolCount: DEFAULT_SYMBOL_SETS.emoji.symbols.length,
        isDefault: true,
        isPublic: true,
      },
      {
        name: DEFAULT_SYMBOL_SETS.musicalNotes.name,
        description: "Musical notes, clefs, and instrument symbols",
        script: DEFAULT_SYMBOL_SETS.musicalNotes.script,
        symbols: DEFAULT_SYMBOL_SETS.musicalNotes.symbols,
        symbolCount: DEFAULT_SYMBOL_SETS.musicalNotes.symbols.length,
        isDefault: true,
        isPublic: true,
      },
      {
        name: DEFAULT_SYMBOL_SETS.playingCards.name,
        description: "Playing card suits and card symbols",
        script: DEFAULT_SYMBOL_SETS.playingCards.script,
        symbols: DEFAULT_SYMBOL_SETS.playingCards.symbols,
        symbolCount: DEFAULT_SYMBOL_SETS.playingCards.symbols.length,
        isDefault: true,
        isPublic: true,
      },
      {
        name: DEFAULT_SYMBOL_SETS.astrological.name,
        description: "Zodiac signs, planets, and celestial symbols",
        script: DEFAULT_SYMBOL_SETS.astrological.script,
        symbols: DEFAULT_SYMBOL_SETS.astrological.symbols,
        symbolCount: DEFAULT_SYMBOL_SETS.astrological.symbols.length,
        isDefault: true,
        isPublic: true,
      },
      {
        name: DEFAULT_SYMBOL_SETS.shapes.name,
        description: "Geometric shapes including circles, squares, and triangles",
        script: DEFAULT_SYMBOL_SETS.shapes.script,
        symbols: DEFAULT_SYMBOL_SETS.shapes.symbols,
        symbolCount: DEFAULT_SYMBOL_SETS.shapes.symbols.length,
        isDefault: true,
        isPublic: true,
      },
      {
        name: DEFAULT_SYMBOL_SETS.arrows.name,
        description: "Directional arrows and pointer symbols",
        script: DEFAULT_SYMBOL_SETS.arrows.script,
        symbols: DEFAULT_SYMBOL_SETS.arrows.symbols,
        symbolCount: DEFAULT_SYMBOL_SETS.arrows.symbols.length,
        isDefault: true,
        isPublic: true,
      },
      {
        name: DEFAULT_SYMBOL_SETS.xbox.name,
        description: "Xbox controller buttons including A, B, X, Y, bumpers, triggers, and d-pad",
        script: DEFAULT_SYMBOL_SETS.xbox.script,
        symbols: DEFAULT_SYMBOL_SETS.xbox.symbols,
        symbolCount: DEFAULT_SYMBOL_SETS.xbox.symbols.length,
        isDefault: true,
        isPublic: true,
      },
      {
        name: DEFAULT_SYMBOL_SETS.playstation.name,
        description: "PlayStation controller buttons including Cross, Circle, Square, Triangle, and shoulder buttons",
        script: DEFAULT_SYMBOL_SETS.playstation.script,
        symbols: DEFAULT_SYMBOL_SETS.playstation.symbols,
        symbolCount: DEFAULT_SYMBOL_SETS.playstation.symbols.length,
        isDefault: true,
        isPublic: true,
      },
    ];

    for (const setData of symbolSetData) {
      if (!existingNames.has(setData.name)) {
        await db.insert(symbolSets).values(setData);
        console.log(`Created symbol set: ${setData.name}`);
      }
    }

    // Create default inflotypes
    const inflotypeData = [
      {
        name: "Linear Horizontal",
        description: "Simple horizontal layout for glyph display",
        layout: {
          type: "linear",
          direction: "horizontal",
          spacing: 8,
        },
        minGlyphs: 3,
        maxGlyphs: 12,
        isDefault: true,
        isPublic: true,
      },
      {
        name: "Grid 2x3",
        description: "2x3 grid layout for compact glyph display",
        layout: {
          type: "grid",
          columns: 3,
          rows: 2,
          spacing: 4,
        },
        minGlyphs: 6,
        maxGlyphs: 6,
        isDefault: true,
        isPublic: true,
      },
      {
        name: "Circular",
        description: "Circular arrangement of glyphs",
        layout: {
          type: "circular",
          radius: 50,
        },
        minGlyphs: 4,
        maxGlyphs: 8,
        isDefault: true,
        isPublic: true,
      },
    ];

    // Check existing inflotypes
    const existingInflotypes = await db.select().from(inflotypes).where(eq(inflotypes.isDefault, true));
    const existingInflotypeNames = new Set(existingInflotypes.map(i => i.name));

    for (const typeData of inflotypeData) {
      if (!existingInflotypeNames.has(typeData.name)) {
        await db.insert(inflotypes).values(typeData);
        console.log(`Created inflotype: ${typeData.name}`);
      }
    }

    console.log("Default data initialization complete!");
  } catch (error) {
    console.error("Error initializing default data:", error);
  }
}
