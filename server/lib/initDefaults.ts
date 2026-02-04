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
      // Cultural & Historical
      {
        name: DEFAULT_SYMBOL_SETS.egyptian.name,
        description: "Ancient Egyptian hieroglyphs representing deities, animals, and sacred symbols",
        script: DEFAULT_SYMBOL_SETS.egyptian.script,
        symbols: DEFAULT_SYMBOL_SETS.egyptian.symbols,
        symbolCount: DEFAULT_SYMBOL_SETS.egyptian.symbols.length,
        isDefault: true,
        isPublic: true,
      },
      {
        name: DEFAULT_SYMBOL_SETS.norseRunes.name,
        description: "Elder Futhark Norse runes used in ancient Germanic writing",
        script: DEFAULT_SYMBOL_SETS.norseRunes.script,
        symbols: DEFAULT_SYMBOL_SETS.norseRunes.symbols,
        symbolCount: DEFAULT_SYMBOL_SETS.norseRunes.symbols.length,
        isDefault: true,
        isPublic: true,
      },
      {
        name: DEFAULT_SYMBOL_SETS.greekLetters.name,
        description: "Greek alphabet letters used in mathematics, science, and classical texts",
        script: DEFAULT_SYMBOL_SETS.greekLetters.script,
        symbols: DEFAULT_SYMBOL_SETS.greekLetters.symbols,
        symbolCount: DEFAULT_SYMBOL_SETS.greekLetters.symbols.length,
        isDefault: true,
        isPublic: true,
      },
      {
        name: DEFAULT_SYMBOL_SETS.alchemical.name,
        description: "Medieval alchemical symbols for elements, compounds, and processes",
        script: DEFAULT_SYMBOL_SETS.alchemical.script,
        symbols: DEFAULT_SYMBOL_SETS.alchemical.symbols,
        symbolCount: DEFAULT_SYMBOL_SETS.alchemical.symbols.length,
        isDefault: true,
        isPublic: true,
      },
      // Nature & Science
      {
        name: DEFAULT_SYMBOL_SETS.weather.name,
        description: "Weather and meteorological symbols including sun, clouds, rain, and storms",
        script: DEFAULT_SYMBOL_SETS.weather.script,
        symbols: DEFAULT_SYMBOL_SETS.weather.symbols,
        symbolCount: DEFAULT_SYMBOL_SETS.weather.symbols.length,
        isDefault: true,
        isPublic: true,
      },
      {
        name: DEFAULT_SYMBOL_SETS.chemistry.name,
        description: "Chemical element symbols from the periodic table",
        script: DEFAULT_SYMBOL_SETS.chemistry.script,
        symbols: DEFAULT_SYMBOL_SETS.chemistry.symbols,
        symbolCount: DEFAULT_SYMBOL_SETS.chemistry.symbols.length,
        isDefault: true,
        isPublic: true,
      },
      {
        name: DEFAULT_SYMBOL_SETS.biology.name,
        description: "Biology symbols including DNA, cells, organs, and organisms",
        script: DEFAULT_SYMBOL_SETS.biology.script,
        symbols: DEFAULT_SYMBOL_SETS.biology.symbols,
        symbolCount: DEFAULT_SYMBOL_SETS.biology.symbols.length,
        isDefault: true,
        isPublic: true,
      },
      // Games & Entertainment
      {
        name: DEFAULT_SYMBOL_SETS.chess.name,
        description: "Chess pieces, notation, and game symbols",
        script: DEFAULT_SYMBOL_SETS.chess.script,
        symbols: DEFAULT_SYMBOL_SETS.chess.symbols,
        symbolCount: DEFAULT_SYMBOL_SETS.chess.symbols.length,
        isDefault: true,
        isPublic: true,
      },
      {
        name: DEFAULT_SYMBOL_SETS.dice.name,
        description: "Dice faces, D&D dice types, and tabletop gaming symbols",
        script: DEFAULT_SYMBOL_SETS.dice.script,
        symbols: DEFAULT_SYMBOL_SETS.dice.symbols,
        symbolCount: DEFAULT_SYMBOL_SETS.dice.symbols.length,
        isDefault: true,
        isPublic: true,
      },
      {
        name: DEFAULT_SYMBOL_SETS.mahjong.name,
        description: "Mahjong tiles including winds, dragons, and suits",
        script: DEFAULT_SYMBOL_SETS.mahjong.script,
        symbols: DEFAULT_SYMBOL_SETS.mahjong.symbols,
        symbolCount: DEFAULT_SYMBOL_SETS.mahjong.symbols.length,
        isDefault: true,
        isPublic: true,
      },
      {
        name: DEFAULT_SYMBOL_SETS.dominoes.name,
        description: "Domino tile patterns and combinations",
        script: DEFAULT_SYMBOL_SETS.dominoes.script,
        symbols: DEFAULT_SYMBOL_SETS.dominoes.symbols,
        symbolCount: DEFAULT_SYMBOL_SETS.dominoes.symbols.length,
        isDefault: true,
        isPublic: true,
      },
      // Modern & Tech
      {
        name: DEFAULT_SYMBOL_SETS.programming.name,
        description: "Programming syntax symbols, operators, and keywords",
        script: DEFAULT_SYMBOL_SETS.programming.script,
        symbols: DEFAULT_SYMBOL_SETS.programming.symbols,
        symbolCount: DEFAULT_SYMBOL_SETS.programming.symbols.length,
        isDefault: true,
        isPublic: true,
      },
      {
        name: DEFAULT_SYMBOL_SETS.currency.name,
        description: "World currency symbols and monetary denominations",
        script: DEFAULT_SYMBOL_SETS.currency.script,
        symbols: DEFAULT_SYMBOL_SETS.currency.symbols,
        symbolCount: DEFAULT_SYMBOL_SETS.currency.symbols.length,
        isDefault: true,
        isPublic: true,
      },
      {
        name: DEFAULT_SYMBOL_SETS.mathOperators.name,
        description: "Mathematical operators, symbols, and notation",
        script: DEFAULT_SYMBOL_SETS.mathOperators.script,
        symbols: DEFAULT_SYMBOL_SETS.mathOperators.symbols,
        symbolCount: DEFAULT_SYMBOL_SETS.mathOperators.symbols.length,
        isDefault: true,
        isPublic: true,
      },
      {
        name: DEFAULT_SYMBOL_SETS.techIcons.name,
        description: "Technology icons including devices, connectivity, and UI symbols",
        script: DEFAULT_SYMBOL_SETS.techIcons.script,
        symbols: DEFAULT_SYMBOL_SETS.techIcons.symbols,
        symbolCount: DEFAULT_SYMBOL_SETS.techIcons.symbols.length,
        isDefault: true,
        isPublic: true,
      },
      // Food & Lifestyle
      {
        name: DEFAULT_SYMBOL_SETS.food.name,
        description: "Food and drink emoji including meals, snacks, and beverages",
        script: DEFAULT_SYMBOL_SETS.food.script,
        symbols: DEFAULT_SYMBOL_SETS.food.symbols,
        symbolCount: DEFAULT_SYMBOL_SETS.food.symbols.length,
        isDefault: true,
        isPublic: true,
      },
      {
        name: DEFAULT_SYMBOL_SETS.sports.name,
        description: "Sports equipment, activities, and achievement symbols",
        script: DEFAULT_SYMBOL_SETS.sports.script,
        symbols: DEFAULT_SYMBOL_SETS.sports.symbols,
        symbolCount: DEFAULT_SYMBOL_SETS.sports.symbols.length,
        isDefault: true,
        isPublic: true,
      },
      // Decorative
      {
        name: DEFAULT_SYMBOL_SETS.flowers.name,
        description: "Flowers, plants, and botanical decorative symbols",
        script: DEFAULT_SYMBOL_SETS.flowers.script,
        symbols: DEFAULT_SYMBOL_SETS.flowers.symbols,
        symbolCount: DEFAULT_SYMBOL_SETS.flowers.symbols.length,
        isDefault: true,
        isPublic: true,
      },
      {
        name: DEFAULT_SYMBOL_SETS.hearts.name,
        description: "Hearts, love symbols, and romantic decorations",
        script: DEFAULT_SYMBOL_SETS.hearts.script,
        symbols: DEFAULT_SYMBOL_SETS.hearts.symbols,
        symbolCount: DEFAULT_SYMBOL_SETS.hearts.symbols.length,
        isDefault: true,
        isPublic: true,
      },
      {
        name: DEFAULT_SYMBOL_SETS.stars.name,
        description: "Stars, sparkles, and celestial decorative symbols",
        script: DEFAULT_SYMBOL_SETS.stars.script,
        symbols: DEFAULT_SYMBOL_SETS.stars.symbols,
        symbolCount: DEFAULT_SYMBOL_SETS.stars.symbols.length,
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
