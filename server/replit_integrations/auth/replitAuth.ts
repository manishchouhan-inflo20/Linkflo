import session from "express-session";
import type { Express, RequestHandler } from "express";
import connectPg from "connect-pg-simple";
import crypto from "crypto";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { authStorage } from "./storage";
import { recordAuditTrail } from "../../lib/visitorTracking";

const INFLO_SSO_BASE = process.env.INFLO_SSO_BASE ?? "https://sso.infloapp.com";

function getRedirectUri(hostname: string): string {
  return `https://${hostname}/callback`;
}

let jwks: ReturnType<typeof createRemoteJWKSet> | null = null;
let jwksFetchedAt = 0;
const JWKS_TTL_MS = 60 * 60 * 1000;

function getJwks() {
  const now = Date.now();
  if (!jwks || now - jwksFetchedAt > JWKS_TTL_MS) {
    jwks = createRemoteJWKSet(new URL(`${INFLO_SSO_BASE}/.well-known/jwks.json`));
    jwksFetchedAt = now;
  }
  return jwks;
}

export function getSession() {
  const sessionTtl = 7 * 24 * 60 * 60 * 1000;
  const pgStore = connectPg(session);
  const sessionStore = new pgStore({
    conString: process.env.DATABASE_URL,
    createTableIfMissing: false,
    ttl: sessionTtl,
    tableName: "sessions",
  });
  return session({
    secret: process.env.SESSION_SECRET!,
    store: sessionStore,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      secure: true,
      maxAge: sessionTtl,
    },
  });
}

async function quickAuth(code: string, redirectUri: string) {
  const response = await fetch(`${INFLO_SSO_BASE}/oauth/quick-auth`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      code,
      client_id: process.env.INFLO_CLIENT_ID!,
      client_secret: process.env.INFLO_CLIENT_SECRET!,
      redirect_uri: redirectUri,
    }),
  });

  const data = await response.json();

  if (data.error) {
    throw new Error(`Quick Auth failed: ${data.error} — ${data.error_description ?? ""}`);
  }

  if (!response.ok) {
    throw new Error(`Quick Auth HTTP ${response.status}`);
  }

  return data as {
    access_token: string;
    id_token?: string;
    refresh_token?: string;
    expires_in?: number;
    user: {
      sub: string;
      email: string;
      email_verified?: boolean;
      name?: string;
      given_name?: string;
      family_name?: string;
      picture?: string;
    };
  };
}

async function verifyIdToken(idToken: string): Promise<boolean> {
  try {
    await jwtVerify(idToken, getJwks(), {
      issuer: INFLO_SSO_BASE,
      audience: process.env.INFLO_CLIENT_ID!,
    });
    return true;
  } catch (err) {
    console.error("id_token verification failed:", err);
    return false;
  }
}

export async function setupAuth(app: Express) {
  app.set("trust proxy", 1);
  app.use(getSession());

  app.get("/api/login", (req, res) => {
    const state = crypto.randomBytes(16).toString("hex");
    (req.session as any).oauthState = state;

    const redirectUri = getRedirectUri(req.hostname);
    const authUrl = new URL(`${INFLO_SSO_BASE}/oauth/authorize`);
    authUrl.searchParams.set("client_id", process.env.INFLO_CLIENT_ID!);
    authUrl.searchParams.set("redirect_uri", redirectUri);
    authUrl.searchParams.set("response_type", "code");
    authUrl.searchParams.set("scope", "openid profile email");
    authUrl.searchParams.set("state", state);

    res.redirect(authUrl.toString());
  });

  app.get("/api/callback", (req, res) => {
    const qs = new URLSearchParams(req.query as Record<string, string>).toString();
    res.redirect(`/callback${qs ? "?" + qs : ""}`);
  });

  app.get("/callback", async (req, res) => {
    try {
      const { code, state, error } = req.query;

      if (error) {
        console.error("Inflo SSO error:", error);
        return res.redirect("/?auth_error=inflo_callback_failed");
      }

      if (!code || typeof code !== "string") {
        return res.redirect("/");
      }

      const savedState = (req.session as any).oauthState;
      if (!state || state !== savedState) {
        return res.redirect("/?auth_error=invalid_state");
      }
      delete (req.session as any).oauthState;

      const redirectUri = getRedirectUri(req.hostname);
      const data = await quickAuth(code, redirectUri);
      const { user: inflUser } = data;

      console.log("Inflo SSO quick-auth user fields:", Object.keys(inflUser), JSON.stringify(inflUser));

      if (data.id_token) {
        const valid = await verifyIdToken(data.id_token);
        if (!valid) {
          return res.redirect("/?auth_error=token_verification_failed");
        }
      }

      const savedUser = await authStorage.upsertUser({
        infloUserKey: inflUser.sub,
        email: inflUser.email,
        firstName: inflUser.given_name ?? inflUser.name?.split(" ")[0],
        lastName: inflUser.family_name ?? inflUser.name?.split(" ").slice(1).join(" "),
        profileImageUrl: inflUser.picture ?? undefined,
      });

      (req.session as any).userId = savedUser.id;
      (req.session as any).accessToken = data.access_token;
      (req.session as any).refreshToken = data.refresh_token;
      (req.session as any).expiresAt = data.expires_in
        ? Math.floor(Date.now() / 1000) + data.expires_in
        : undefined;

      (req as any).user = { claims: { sub: savedUser.id } };
      recordAuditTrail(req, "login", "user", savedUser.id, {
        email: inflUser.email,
        provider: "inflo_sso",
      }).catch(() => {});

      res.redirect("/");
    } catch (err) {
      console.error("Inflo SSO callback error:", err);
      res.redirect("/?auth_error=token_exchange_failed");
    }
  });

  app.get("/api/logout", async (req, res) => {
    const accessToken = (req.session as any).accessToken as string | undefined;

    if (accessToken) {
      try {
        const params = new URLSearchParams({
          client_id: process.env.INFLO_CLIENT_ID!,
          access_token: accessToken,
        });
        const ssoRes = await fetch(`${INFLO_SSO_BASE}/oauth/logout?${params}`);
        const result = await ssoRes.json();
        console.log("Inflo SSO logout:", result);
      } catch (err) {
        console.error("Inflo SSO logout call failed:", err);
      }
    }

    req.session.destroy((err) => {
      if (err) {
        console.error("Session destroy error:", err);
      }
      res.clearCookie("connect.sid");
      res.redirect("/");
    });
  });
}

export const optionalAuth: RequestHandler = async (req, res, next) => {
  const userId = (req.session as any)?.userId;
  if (userId) {
    (req as any).user = {
      claims: { sub: userId },
    };
  }
  return next();
};

export const isAuthenticated: RequestHandler = async (req, res, next) => {
  const userId = (req.session as any)?.userId;

  if (!userId) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  (req as any).user = {
    claims: { sub: userId },
  };

  return next();
};
