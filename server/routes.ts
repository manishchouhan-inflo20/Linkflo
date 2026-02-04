import type { Express } from "express";
import { type Server } from "http";
import { setupAuth, registerAuthRoutes, isAuthenticated } from "./replit_integrations/auth";
import { storage } from "./storage";
import { encodeUrlSchema, decodeGlyphSchema, insertSymbolSetSchema, insertInflotypeSchema } from "@shared/schema";
import { ZodError } from "zod";
import { checkUrlSecurity } from "./lib/urlSecurity";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  // Setup Replit authentication
  await setupAuth(app);
  registerAuthRoutes(app);

  // Subdomain redirect: scan.link-flo.com -> /scanner
  app.use((req, res, next) => {
    const host = req.hostname || req.headers.host || '';
    if (host.startsWith('scan.')) {
      // If accessing from scan subdomain and not already on /scanner, redirect
      if (!req.path.startsWith('/scanner') && !req.path.startsWith('/api')) {
        return res.redirect('/scanner');
      }
    }
    next();
  });

  // Error handling helper
  const handleError = (res: any, error: any) => {
    if (error instanceof ZodError) {
      return res.status(400).json({ message: "Validation error", errors: error.errors });
    }
    console.error(error);
    return res.status(500).json({ message: "Internal server error" });
  };

  // ===== Symbol Sets API =====
  
  // Get all public symbol sets
  app.get("/api/symbol-sets", async (req, res) => {
    try {
      const sets = await storage.getPublicSymbolSets();
      res.json(sets);
    } catch (error) {
      handleError(res, error);
    }
  });

  // Get symbol set by ID
  app.get("/api/symbol-sets/:id", async (req, res) => {
    try {
      const set = await storage.getSymbolSet(req.params.id);
      if (!set) {
        return res.status(404).json({ message: "Symbol set not found" });
      }
      res.json(set);
    } catch (error) {
      handleError(res, error);
    }
  });

  // Get user's symbol sets (authenticated)
  app.get("/api/my-symbol-sets", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const sets = await storage.getUserSymbolSets(userId);
      res.json(sets);
    } catch (error) {
      handleError(res, error);
    }
  });

  // Create symbol set (authenticated)
  app.post("/api/symbol-sets", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const validatedData = insertSymbolSetSchema.parse({ ...req.body, createdBy: userId });
      const set = await storage.createSymbolSet(validatedData);
      res.status(201).json(set);
    } catch (error: any) {
      if (error?.code === '23505' && error?.constraint === 'symbol_sets_codeword_key') {
        return res.status(400).json({ message: "This codeword is already in use. Please choose a different one." });
      }
      handleError(res, error);
    }
  });

  // Check affected glyphs before deleting symbol set
  app.get("/api/symbol-sets/:id/affected-glyphs", isAuthenticated, async (req: any, res) => {
    try {
      const glyphs = await storage.getGlyphsBySymbolSet(req.params.id);
      res.json({ count: glyphs.length, glyphs });
    } catch (error) {
      handleError(res, error);
    }
  });

  // Delete symbol set with action for affected glyphs
  app.delete("/api/symbol-sets/:id", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { id } = req.params;
      const { action, replaceWithId } = req.query;
      
      // Check if this symbol set exists and belongs to user
      const symbolSet = await storage.getSymbolSet(id);
      if (!symbolSet) {
        return res.status(404).json({ message: "Symbol set not found" });
      }
      if (symbolSet.isDefault) {
        return res.status(403).json({ message: "Cannot delete default symbol sets" });
      }
      if (symbolSet.createdBy !== userId) {
        return res.status(403).json({ message: "Not authorized to delete this symbol set" });
      }
      
      // Get affected glyphs
      const affectedGlyphs = await storage.getGlyphsBySymbolSet(id);
      let affectedCount = affectedGlyphs.length;
      
      // Handle affected glyphs based on action
      if (affectedCount > 0) {
        switch (action) {
          case 'delete':
            await storage.deleteGlyphsBySymbolSet(id);
            break;
          case 'deactivate':
            await storage.deactivateGlyphsBySymbolSet(id);
            break;
          case 'replace':
            if (!replaceWithId) {
              return res.status(400).json({ message: "Replacement symbol set ID required" });
            }
            const replacementSet = await storage.getSymbolSet(replaceWithId as string);
            if (!replacementSet) {
              return res.status(400).json({ message: "Replacement symbol set not found" });
            }
            // Only allow replacement with public/default sets or sets owned by the same user
            if (!replacementSet.isPublic && !replacementSet.isDefault && replacementSet.createdBy !== userId) {
              return res.status(403).json({ message: "Cannot replace with a private symbol set you don't own" });
            }
            await storage.replaceGlyphsSymbolSet(id, replaceWithId as string);
            break;
          default:
            // If no action specified but there are affected glyphs, return warning
            return res.status(409).json({ 
              message: "Symbol set has affected glyphs",
              affectedCount,
              options: ['delete', 'deactivate', 'replace']
            });
        }
      }
      
      // Now delete the symbol set
      const deleted = await storage.deleteSymbolSet(id, userId);
      if (!deleted) {
        return res.status(404).json({ message: "Symbol set not found or not authorized" });
      }
      
      res.json({ success: true, affectedGlyphs: affectedCount });
    } catch (error) {
      handleError(res, error);
    }
  });

  // ===== Inflotypes API =====
  
  // Get all public inflotypes
  app.get("/api/inflotypes", async (req, res) => {
    try {
      const inflotypes = await storage.getPublicInflotypes();
      res.json(inflotypes);
    } catch (error) {
      handleError(res, error);
    }
  });

  // Get inflotype by ID
  app.get("/api/inflotypes/:id", async (req, res) => {
    try {
      const inflotype = await storage.getInflotype(req.params.id);
      if (!inflotype) {
        return res.status(404).json({ message: "Inflotype not found" });
      }
      res.json(inflotype);
    } catch (error) {
      handleError(res, error);
    }
  });

  // Create inflotype (authenticated)
  app.post("/api/inflotypes", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const validatedData = insertInflotypeSchema.parse({ ...req.body, createdBy: userId });
      const inflotype = await storage.createInflotype(validatedData);
      res.status(201).json(inflotype);
    } catch (error) {
      handleError(res, error);
    }
  });

  // ===== Glyph Encoding/Decoding API =====
  
  // Encode URL to glyphs
  app.post("/api/encode", async (req: any, res) => {
    try {
      const input = encodeUrlSchema.parse(req.body);
      const userId = req.user?.claims?.sub;
      
      // Check URL security before encoding
      const securityCheck = await checkUrlSecurity(input.url);
      if (!securityCheck.safe) {
        return res.status(400).json({ 
          message: "URL blocked for security reasons",
          threats: securityCheck.threats,
          securityError: true
        });
      }
      
      const result = await storage.encodeUrl({
        ...input,
        createdBy: userId,
      });
      
      res.json(result);
    } catch (error) {
      handleError(res, error);
    }
  });

  // Decode glyphs to URL
  app.post("/api/decode", async (req, res) => {
    try {
      const input = decodeGlyphSchema.parse(req.body);
      const result = await storage.decodeGlyphs(input);
      
      if (!result) {
        return res.status(404).json({ message: "No matching URL found" });
      }
      
      res.json(result);
    } catch (error) {
      handleError(res, error);
    }
  });

  // Resolve short code to URL (for redirect)
  app.get("/api/r/:shortCode", async (req, res) => {
    try {
      const record = await storage.getGlyphRecordByShortCode(req.params.shortCode);
      if (!record) {
        return res.status(404).json({ message: "URL not found" });
      }
      
      // Increment access count
      await storage.incrementAccessCount(record.id);
      
      res.json({ url: record.originalUrl });
    } catch (error) {
      handleError(res, error);
    }
  });

  // ===== User's Glyph Records =====
  
  // Get user's glyph records
  app.get("/api/my-glyphs", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const records = await storage.getUserGlyphRecords(userId);
      res.json(records);
    } catch (error) {
      handleError(res, error);
    }
  });

  // Delete a glyph record (authenticated, owner only)
  app.delete("/api/glyphs/:id", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const deleted = await storage.deleteGlyphRecord(req.params.id, userId);
      if (!deleted) {
        return res.status(404).json({ message: "Glyph not found or not authorized" });
      }
      res.json({ success: true });
    } catch (error) {
      handleError(res, error);
    }
  });

  // ===== Language Stats API =====
  
  // Get language statistics
  app.get("/api/stats/languages", async (req, res) => {
    try {
      const stats = await storage.getLanguageStats();
      res.json(stats);
    } catch (error) {
      handleError(res, error);
    }
  });

  // ===== Default Symbol Sets (for initialization) =====
  
  // Get default symbol sets
  app.get("/api/defaults/symbol-sets", async (req, res) => {
    try {
      const sets = await storage.getDefaultSymbolSets();
      res.json(sets);
    } catch (error) {
      handleError(res, error);
    }
  });

  return httpServer;
}
