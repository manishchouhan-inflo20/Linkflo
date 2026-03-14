import type { Express } from "express";
import { type Server } from "http";
import { setupAuth, registerAuthRoutes, isAuthenticated, optionalAuth } from "./replit_integrations/auth";
import { storage } from "./storage";
import { encodeUrlSchema, decodeGlyphSchema, insertSymbolSetSchema, insertInflotypeSchema, encodeSecretSchema, decodeSecretSchema, insertUserKeySchema } from "@shared/schema";
import { ZodError } from "zod";
import { checkUrlSecurity } from "./lib/urlSecurity";
import { recordGlyphVisit, recordSecretVisit, recordAuditTrail } from "./lib/visitorTracking";
import multer from "multer";
import sharp from "sharp";
import path from "path";
import fs from "fs";
import crypto from "crypto";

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
      if (
        !req.path.startsWith('/scanner') &&
        !req.path.startsWith('/api') &&
        !req.path.startsWith('/assets') &&
        !req.path.startsWith('/@') &&
        !req.path.startsWith('/node_modules') &&
        !req.path.startsWith('/src') &&
        !req.path.includes('.')
      ) {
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
  
  app.get("/api/symbol-sets/top-usage", async (req, res) => {
    try {
      const top = await storage.getTopSymbolSetUsage(10);
      res.json(top);
    } catch (error) {
      handleError(res, error);
    }
  });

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

  const uploadsDir = path.resolve(process.cwd(), "uploads/symbols");
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
      const allowed = ["image/png", "image/jpeg", "image/jpg", "image/webp", "image/gif", "image/svg+xml"];
      if (allowed.includes(file.mimetype)) {
        cb(null, true);
      } else {
        cb(new Error("Invalid file type. Allowed: PNG, JPG, WebP, GIF, SVG"));
      }
    },
  });

  app.post("/api/upload-symbol-image", isAuthenticated, upload.array("images", 50), async (req: any, res) => {
    try {
      const files = req.files as Express.Multer.File[];
      if (!files || files.length === 0) {
        return res.status(400).json({ message: "No images provided" });
      }

      const urls: string[] = [];
      for (const file of files) {
        const filename = `${crypto.randomUUID()}.png`;
        const outputPath = path.join(uploadsDir, filename);

        await sharp(file.buffer)
          .resize(64, 64, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
          .png()
          .toFile(outputPath);

        urls.push(`/uploads/symbols/${filename}`);
      }

      res.json({ urls });
    } catch (error) {
      console.error("Image upload error:", error);
      res.status(500).json({ message: "Failed to process images" });
    }
  });

  // Create symbol set (authenticated)
  app.post("/api/symbol-sets", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const validatedData = insertSymbolSetSchema.parse({ ...req.body, createdBy: userId });
      const set = await storage.createSymbolSet(validatedData);
      recordAuditTrail(req, "create", "symbol_set", set.id, {
        name: set.name,
        script: set.script,
        symbolCount: set.symbolCount,
      }).catch(() => {});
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

      recordAuditTrail(req, "delete", "symbol_set", id, {
        name: symbolSet.name,
        affectedGlyphs: affectedCount,
        action: action || "none",
      }).catch(() => {});
      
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
      recordAuditTrail(req, "create", "inflotype", inflotype.id, {
        name: inflotype.name,
      }).catch(() => {});
      res.status(201).json(inflotype);
    } catch (error) {
      handleError(res, error);
    }
  });

  // ===== Glyph Encoding/Decoding API =====
  
  // Encode URL to glyphs
  app.post("/api/encode", optionalAuth, async (req: any, res) => {
    try {
      const input = encodeUrlSchema.parse(req.body);
      const userId = req.user?.claims?.sub;
      
      // Check if user is SuperAdmin for glyphCount < 3
      const glyphCount = input.glyphCount || 6;
      if (glyphCount < 3) {
        if (!userId) {
          return res.status(403).json({ message: "Only SuperAdmins can use fewer than 3 glyphs" });
        }
        const user = await storage.getUser(userId);
        if (!user?.isSuperAdmin) {
          return res.status(403).json({ message: "Only SuperAdmins can use fewer than 3 glyphs" });
        }
      }
      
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

      recordAuditTrail(req, "create", "glyph", result.id, {
        shortCode: result.shortCode,
        originalUrl: input.url,
        symbolSetId: input.symbolSetId,
        glyphCount: result.glyphSequence.length,
        script: result.script,
        isVip: input.isVip,
      }).catch(() => {});
      
      res.json(result);
    } catch (error) {
      handleError(res, error);
    }
  });

  // Decode glyphs to URL
  app.post("/api/decode", optionalAuth, async (req: any, res) => {
    try {
      const input = decodeGlyphSchema.parse(req.body);
      const result = await storage.decodeGlyphs(input);
      
      if (!result) {
        return res.status(404).json({ message: "No matching URL found" });
      }

      recordAuditTrail(req, "decode", "glyph", result.id, {
        shortCode: result.shortCode,
        glyphCount: input.glyphs.length,
        script: input.script,
      }).catch(() => {});
      
      res.json(result);
    } catch (error) {
      handleError(res, error);
    }
  });

  // Resolve short code to URL (for redirect)
  app.get("/api/r/:shortCode", async (req: any, res) => {
    try {
      const record = await storage.getGlyphRecordByShortCode(req.params.shortCode);
      if (!record) {
        return res.status(404).json({ message: "URL not found" });
      }
      
      // Increment access count
      await storage.incrementAccessCount(record.id);
      
      // Record visit for analytics
      const userId = req.user?.claims?.sub;
      recordGlyphVisit(req, record.id, userId).catch(err => 
        console.error("Failed to record visit:", err)
      );

      recordAuditTrail(req, "resolve", "glyph", record.id, {
        shortCode: req.params.shortCode,
        originalUrl: record.originalUrl,
        revealed: true,
      }).catch(() => {});
      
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
      recordAuditTrail(req, "delete", "glyph", req.params.id).catch(() => {});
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

  // ===== Secret Glyphs API =====

  // Create a secret glyph (authenticated)
  app.post("/api/secrets/encode", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const input = encodeSecretSchema.parse(req.body);
      const secret = await storage.createSecretGlyph({ ...input, userId });
      recordAuditTrail(req, "create", "secret", secret.id, {
        shortCode: secret.shortCode,
        accessMode: input.accessMode,
        destructMode: input.destructMode,
        maxViews: input.maxViews,
        ttl: input.ttl,
        glyphCount: secret.glyphSequence.length,
      }).catch(() => {});
      res.status(201).json(secret);
    } catch (error) {
      handleError(res, error);
    }
  });

  // Get user's secrets (authenticated)
  app.get("/api/secrets/mine", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const secrets = await storage.getUserSecrets(userId);
      res.json(secrets);
    } catch (error) {
      handleError(res, error);
    }
  });

  // View/decode a secret by short code (public)
  app.get("/api/secrets/:shortCode", async (req: any, res) => {
    try {
      const secret = await storage.getSecretByShortCode(req.params.shortCode);
      
      if (!secret) {
        return res.status(404).json({ message: "Secret not found" });
      }
      
      // Check if destroyed
      if (secret.isDestroyed) {
        return res.status(410).json({ message: "This secret has been destroyed" });
      }
      
      // Check if expired
      if (secret.expiresAt && new Date() > new Date(secret.expiresAt)) {
        await storage.destroySecret(secret.id);
        return res.status(410).json({ message: "This secret has expired" });
      }
      
      // For view-based destruction, check max views
      if (secret.destructMode === "view") {
        const currentViews = secret.viewCount || 0;
        const maxViews = secret.maxViews || 1;
        
        if (currentViews >= maxViews) {
          await storage.destroySecret(secret.id);
          return res.status(410).json({ message: "This secret has been viewed the maximum number of times" });
        }
        
        // Increment view count
        await storage.incrementSecretViewCount(secret.id);
        
        // If this is the last view, destroy after returning
        if (currentViews + 1 >= maxViews) {
          setTimeout(async () => {
            await storage.destroySecret(secret.id);
          }, 100);
        }
      }
      
      // Record visit for analytics
      const userId = req.user?.claims?.sub;
      recordSecretVisit(req, secret.id, userId).catch(err => 
        console.error("Failed to record secret visit:", err)
      );

      recordAuditTrail(req, "view", "secret", secret.id, {
        shortCode: req.params.shortCode,
        accessMode: secret.accessMode,
        viewCount: (secret.viewCount || 0) + 1,
        maxViews: secret.maxViews,
      }).catch(() => {});
      
      // Return the secret payload
      res.json({
        encryptedPayload: secret.encryptedPayload,
        accessMode: secret.accessMode,
        recipients: secret.recipients,
        glyphSequence: secret.glyphSequence,
        viewCount: (secret.viewCount || 0) + 1,
        maxViews: secret.maxViews,
        destructMode: secret.destructMode,
        expiresAt: secret.expiresAt,
        createdAt: secret.createdAt,
      });
    } catch (error) {
      handleError(res, error);
    }
  });

  // Record that a secret was successfully revealed (decrypted client-side)
  app.post("/api/secrets/:shortCode/revealed", async (req: any, res) => {
    try {
      const secret = await storage.getSecretByShortCode(req.params.shortCode);
      if (!secret) {
        return res.status(404).json({ message: "Secret not found" });
      }
      recordAuditTrail(req, "reveal", "secret", secret.id, {
        shortCode: req.params.shortCode,
        revealed: true,
      }).catch(() => {});
      res.json({ ok: true });
    } catch (error) {
      handleError(res, error);
    }
  });

  // Delete a secret (authenticated, owner only)
  app.post("/api/secrets/:id/renew", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const ttl = req.body.ttl || 3600;
      const renewed = await storage.renewSecret(req.params.id, userId, ttl);
      if (!renewed) {
        return res.status(404).json({ message: "Secret not found or not authorized" });
      }
      recordAuditTrail(req, "renew", "secret", req.params.id, {
        shortCode: renewed.shortCode,
        ttl,
        newExpiresAt: renewed.expiresAt,
      }).catch(() => {});
      res.json(renewed);
    } catch (error) {
      handleError(res, error);
    }
  });

  app.delete("/api/secrets/:id", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const deleted = await storage.deleteSecret(req.params.id, userId);
      if (!deleted) {
        return res.status(404).json({ message: "Secret not found or not authorized" });
      }
      recordAuditTrail(req, "delete", "secret", req.params.id).catch(() => {});
      res.json({ success: true });
    } catch (error) {
      handleError(res, error);
    }
  });

  // ===== User Keys API =====

  // Get user's public keys (authenticated)
  app.get("/api/keys/mine", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const keys = await storage.getUserKeys(userId);
      res.json(keys);
    } catch (error) {
      handleError(res, error);
    }
  });

  // Save a public key (authenticated)
  app.post("/api/keys", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const validatedData = insertUserKeySchema.parse({ ...req.body, userId });
      const key = await storage.createUserKey(validatedData);
      recordAuditTrail(req, "create", "user_key", key.id, {
        label: key.label,
        keyType: key.keyType,
      }).catch(() => {});
      res.status(201).json(key);
    } catch (error) {
      handleError(res, error);
    }
  });

  // Delete a key (authenticated, owner only)
  app.delete("/api/keys/:id", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const deleted = await storage.deleteUserKey(req.params.id, userId);
      if (!deleted) {
        return res.status(404).json({ message: "Key not found or not authorized" });
      }
      recordAuditTrail(req, "delete", "user_key", req.params.id).catch(() => {});
      res.json({ success: true });
    } catch (error) {
      handleError(res, error);
    }
  });

  // ===== User Consent API =====

  // Get user consent status (authenticated)
  app.get("/api/consent", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const consent = await storage.getUserConsent(userId);
      res.json(consent || { hasConsented: false });
    } catch (error) {
      handleError(res, error);
    }
  });

  // Save user consent (authenticated)
  app.post("/api/consent", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { disclaimerVersion, privacyVersion } = req.body;
      
      if (!disclaimerVersion || !privacyVersion) {
        return res.status(400).json({ message: "Missing version information" });
      }
      
      const consent = await storage.upsertUserConsent({
        userId,
        disclaimerVersion,
        privacyVersion,
      });
      res.status(201).json(consent);
    } catch (error) {
      handleError(res, error);
    }
  });

  // ===== Admin API (SuperAdmin only) =====
  
  // Middleware to check if user is SuperAdmin
  const isSuperAdmin = async (req: any, res: any, next: any) => {
    if (!req.user?.claims?.sub) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    const user = await storage.getUser(req.user.claims.sub);
    if (!user?.isSuperAdmin) {
      return res.status(403).json({ message: "SuperAdmin access required" });
    }
    next();
  };
  
  // Check if current user is SuperAdmin
  app.get("/api/admin/check", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      res.json({ isSuperAdmin: user?.isSuperAdmin || false });
    } catch (error) {
      handleError(res, error);
    }
  });
  
  // Get analytics dashboard data
  app.get("/api/admin/analytics", isAuthenticated, isSuperAdmin, async (req: any, res) => {
    try {
      const stats = await storage.getVisitStats();
      const glyphRecords = await storage.getUserGlyphRecords(req.user.claims.sub);
      const languageStats = await storage.getLanguageStats();
      
      // Get all glyphs and secrets counts
      const allGlyphs = await storage.getPublicSymbolSets();
      
      res.json({
        visits: stats,
        totalGlyphs: glyphRecords.length,
        totalSymbolSets: allGlyphs.length,
        languageStats,
      });
    } catch (error) {
      handleError(res, error);
    }
  });
  
  // Get all visits with pagination
  app.get("/api/admin/visits", isAuthenticated, isSuperAdmin, async (req: any, res) => {
    try {
      const limit = parseInt(req.query.limit as string) || 100;
      const offset = parseInt(req.query.offset as string) || 0;
      const visits = await storage.getAllVisits({ limit, offset });
      res.json(visits);
    } catch (error) {
      handleError(res, error);
    }
  });
  
  // Export visits as CSV
  app.get("/api/admin/visits/export", isAuthenticated, isSuperAdmin, async (req: any, res) => {
    try {
      const visits = await storage.getAllVisits({ limit: 10000 });
      
      // Create CSV header
      const headers = [
        'ID', 'Visited At', 'Type', 'Country', 'Region', 'City',
        'Device', 'Browser', 'OS', 'Referrer Domain'
      ];
      
      // Create CSV rows
      const rows = visits.map(v => [
        v.id,
        v.visitedAt?.toISOString() || '',
        v.glyphRecordId ? 'glyph' : (v.secretGlyphId ? 'secret' : 'unknown'),
        v.country || '',
        v.region || '',
        v.city || '',
        v.deviceType || '',
        v.browser || '',
        v.os || '',
        v.referrerDomain || ''
      ]);
      
      // Build CSV content
      const csv = [
        headers.join(','),
        ...rows.map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      ].join('\n');
      
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename=visits-export.csv');
      res.send(csv);
    } catch (error) {
      handleError(res, error);
    }
  });
  
  // Get visits for a specific glyph
  app.get("/api/admin/glyphs/:id/visits", isAuthenticated, isSuperAdmin, async (req: any, res) => {
    try {
      const visits = await storage.getGlyphVisits(req.params.id);
      res.json(visits);
    } catch (error) {
      handleError(res, error);
    }
  });
  
  // Get visits for a specific secret
  app.get("/api/admin/secrets/:id/visits", isAuthenticated, isSuperAdmin, async (req: any, res) => {
    try {
      const visits = await storage.getSecretVisits(req.params.id);
      res.json(visits);
    } catch (error) {
      handleError(res, error);
    }
  });
  
  // Admin settings
  app.get("/api/admin/settings", isAuthenticated, isSuperAdmin, async (req: any, res) => {
    try {
      const settings = await storage.getAllAdminSettings();
      res.json(settings);
    } catch (error) {
      handleError(res, error);
    }
  });
  
  app.post("/api/admin/settings", isAuthenticated, isSuperAdmin, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { key, value, description } = req.body;
      
      if (!key || value === undefined) {
        return res.status(400).json({ message: "Key and value are required" });
      }
      
      const setting = await storage.setAdminSetting(key, value, description, userId);
      res.json(setting);
    } catch (error) {
      handleError(res, error);
    }
  });

  // Get audit logs with filtering
  app.get("/api/admin/audit-logs", isAuthenticated, isSuperAdmin, async (req: any, res) => {
    try {
      const limit = parseInt(req.query.limit as string) || 100;
      const offset = parseInt(req.query.offset as string) || 0;
      const action = req.query.action as string | undefined;
      const entityType = req.query.entityType as string | undefined;
      const userId = req.query.userId as string | undefined;
      
      const [logs, total] = await Promise.all([
        storage.getAuditLogs({ limit, offset, action, entityType, userId }),
        storage.getAuditLogCount({ action, entityType, userId }),
      ]);
      
      res.json({ logs, total });
    } catch (error) {
      handleError(res, error);
    }
  });

  // Get all users (for admin user list)
  app.get("/api/admin/users", isAuthenticated, isSuperAdmin, async (req: any, res) => {
    try {
      const users = await storage.getAllUsers();
      res.json(users);
    } catch (error) {
      handleError(res, error);
    }
  });

  return httpServer;
}
