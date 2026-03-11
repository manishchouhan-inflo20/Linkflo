import session from "express-session";
import type { Express, RequestHandler } from "express";
import connectPg from "connect-pg-simple";
import crypto from "crypto";
import { authStorage } from "./storage";
import { recordAuditTrail } from "../../lib/visitorTracking";

const INFLO_SSO_BASE = process.env.INFLO_SSO_BASE ?? "https://infloapp.com";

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
      uid?: string;
      email: string;
      email_verified?: boolean;
      name?: string;
      given_name?: string;
      family_name?: string;
      picture?: string;
    };
  };
}

export async function setupAuth(app: Express) {
  app.set("trust proxy", 1);
  app.use(getSession());

  app.get("/api/login", (req, res) => {
    const state = crypto.randomBytes(16).toString("hex");
    (req.session as any).oauthState = state;

    const redirectUri = `https://${req.hostname}/api/callback`;
    const authUrl = new URL(`${INFLO_SSO_BASE}/oauth/authorize`);
    authUrl.searchParams.set("client_id", process.env.INFLO_CLIENT_ID!);
    authUrl.searchParams.set("redirect_uri", redirectUri);
    authUrl.searchParams.set("response_type", "code");
    authUrl.searchParams.set("scope", "openid profile email");
    authUrl.searchParams.set("state", state);

    res.redirect(authUrl.toString());
  });

  app.get("/api/callback", async (req, res) => {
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

      const redirectUri = `https://${req.hostname}/api/callback`;
      const data = await quickAuth(code, redirectUri);
      const { user: inflUser } = data;

      console.log("Inflo SSO quick-auth user fields:", Object.keys(inflUser), JSON.stringify(inflUser));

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

  app.get("/callback", (req, res) => {
    res.redirect("/");
  });

  app.get("/api/logout", (req, res) => {
    const hostname = req.hostname;
    req.session.destroy((err) => {
      if (err) {
        console.error("Session destroy error:", err);
      }
      const logoutUrl = new URL(`${INFLO_SSO_BASE}/oauth/authorize`);
      logoutUrl.searchParams.set("client_id", process.env.INFLO_CLIENT_ID!);
      logoutUrl.searchParams.set("prompt", "logout");
      logoutUrl.searchParams.set("redirect_uri", `https://${hostname}/callback`);
      res.redirect(logoutUrl.toString());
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
