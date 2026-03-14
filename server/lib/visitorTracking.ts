import crypto from "crypto";
import { storage } from "../storage";
import type { InsertGlyphVisit, InsertAuditLog } from "@shared/schema";

interface VisitorInfo {
  ip: string;
  ipHash: string;
  visitorHash: string;
  country?: string;
  region?: string;
  city?: string;
  deviceType?: string;
  browser?: string;
  os?: string;
  referrer?: string;
  referrerDomain?: string;
  userAgent?: string;
  sessionHash?: string;
}

function hashIp(ip: string): string {
  return crypto.createHash("sha256").update(ip + "linkflo-salt").digest("hex").substring(0, 32);
}

function parseUserAgent(ua: string): { deviceType: string; browser: string; os: string } {
  let deviceType = "desktop";
  let browser = "Unknown";
  let os = "Unknown";
  
  if (/mobile/i.test(ua)) {
    deviceType = "mobile";
  } else if (/tablet|ipad/i.test(ua)) {
    deviceType = "tablet";
  }
  
  if (/chrome/i.test(ua) && !/edge|edg/i.test(ua)) {
    browser = "Chrome";
  } else if (/firefox/i.test(ua)) {
    browser = "Firefox";
  } else if (/safari/i.test(ua) && !/chrome/i.test(ua)) {
    browser = "Safari";
  } else if (/edge|edg/i.test(ua)) {
    browser = "Edge";
  } else if (/msie|trident/i.test(ua)) {
    browser = "IE";
  } else if (/opera/i.test(ua)) {
    browser = "Opera";
  }
  
  if (/windows/i.test(ua)) {
    os = "Windows";
  } else if (/macintosh|mac os x/i.test(ua)) {
    os = "macOS";
  } else if (/linux/i.test(ua)) {
    os = "Linux";
  } else if (/android/i.test(ua)) {
    os = "Android";
  } else if (/iphone|ipad|ipod/i.test(ua)) {
    os = "iOS";
  }
  
  return { deviceType, browser, os };
}

function extractReferrerDomain(referrer: string | undefined): string | undefined {
  if (!referrer) return undefined;
  try {
    const url = new URL(referrer);
    return url.hostname;
  } catch {
    return undefined;
  }
}

export function extractVisitorInfo(req: any): VisitorInfo {
  const ip = req.headers["x-forwarded-for"]?.split(",")[0]?.trim() 
    || req.headers["x-real-ip"]
    || req.socket?.remoteAddress 
    || "unknown";
  
  const userAgent = req.headers["user-agent"] || "";
  const { deviceType, browser, os } = parseUserAgent(userAgent);
  
  const referrer = req.headers["referer"] || req.headers["referrer"];
  const referrerDomain = extractReferrerDomain(referrer);
  
  const cfCountry = req.headers["cf-ipcountry"];
  const cfRegion = req.headers["cf-region"];
  const cfCity = req.headers["cf-ipcity"];
  
  const ipHash = hashIp(ip);
  const visitorHash = crypto.createHash("sha256")
    .update(ipHash + userAgent)
    .digest("hex")
    .substring(0, 32);

  const sessionId = req.sessionID || req.session?.id;
  const sessionHash = sessionId
    ? crypto.createHash("sha256").update(sessionId).digest("hex").substring(0, 32)
    : undefined;
  
  return {
    ip,
    ipHash,
    visitorHash,
    country: cfCountry,
    region: cfRegion,
    city: cfCity,
    deviceType,
    browser,
    os,
    referrer,
    referrerDomain,
    userAgent: userAgent || undefined,
    sessionHash,
  };
}

export async function recordGlyphVisit(
  req: any,
  glyphRecordId: string,
  userId?: string
): Promise<void> {
  const info = extractVisitorInfo(req);
  
  const visitData: InsertGlyphVisit = {
    glyphRecordId,
    visitorHash: info.visitorHash,
    userId,
    ipHash: info.ipHash,
    country: info.country,
    region: info.region,
    city: info.city,
    deviceType: info.deviceType,
    browser: info.browser,
    os: info.os,
    referrer: info.referrer,
    referrerDomain: info.referrerDomain,
  };
  
  await storage.recordVisit(visitData);
}

export async function recordSecretVisit(
  req: any,
  secretGlyphId: string,
  userId?: string
): Promise<void> {
  const info = extractVisitorInfo(req);
  
  const visitData: InsertGlyphVisit = {
    secretGlyphId,
    visitorHash: info.visitorHash,
    userId,
    ipHash: info.ipHash,
    country: info.country,
    region: info.region,
    city: info.city,
    deviceType: info.deviceType,
    browser: info.browser,
    os: info.os,
    referrer: info.referrer,
    referrerDomain: info.referrerDomain,
  };
  
  await storage.recordVisit(visitData);
}

export async function recordAuditTrail(
  req: any,
  action: string,
  entityType: string,
  entityId?: string,
  metadata?: Record<string, unknown>
): Promise<void> {
  try {
    const info = extractVisitorInfo(req);
    const userId = req.user?.claims?.sub || undefined;

    const auditData: InsertAuditLog = {
      action,
      entityType,
      entityId,
      userId,
      sessionHash: info.sessionHash,
      ipHash: info.ipHash,
      ipAddress: info.ip !== "unknown" ? info.ip : undefined,
      country: info.country,
      region: info.region,
      city: info.city,
      deviceType: info.deviceType,
      browser: info.browser,
      os: info.os,
      userAgent: info.userAgent,
      referrer: info.referrer,
      referrerDomain: info.referrerDomain,
      metadata: metadata || null,
    };

    await storage.recordAuditEvent(auditData);
  } catch (error) {
    console.error("Audit trail recording failed:", error);
  }
}
