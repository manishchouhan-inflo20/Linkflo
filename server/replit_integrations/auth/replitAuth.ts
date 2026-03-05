import session from "express-session";
import type { Express, RequestHandler } from "express";
import connectPg from "connect-pg-simple";
import crypto from "crypto";
import { authStorage } from "./storage";
import { recordAuditTrail } from "../../lib/visitorTracking";

const INFLO_SSO_BASE = "https://sso.infloapp.com";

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

async function exchangeCodeForTokens(code: string, redirectUri: string) {
  const response = await fetch(`${INFLO_SSO_BASE}/oauth/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri,
      client_id: process.env.INFLO_CLIENT_ID!,
      client_secret: process.env.INFLO_CLIENT_SECRET!,
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Token exchange failed: ${error}`);
  }

  return response.json();
}

async function fetchUserInfo(accessToken: string) {
  const response = await fetch(`${INFLO_SSO_BASE}/oauth/userinfo`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!response.ok) {
    throw new Error("Failed to fetch user info from Inflo SSO");
  }

  return response.json();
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
        return res.redirect("/?auth_error=no_code");
      }

      const savedState = (req.session as any).oauthState;
      if (!state || state !== savedState) {
        return res.redirect("/?auth_error=invalid_state");
      }
      delete (req.session as any).oauthState;

      const redirectUri = `https://${req.hostname}/api/callback`;
      const tokens = await exchangeCodeForTokens(code, redirectUri);
      const userInfo = await fetchUserInfo(tokens.access_token);

      const userId = userInfo.sub;
      console.log("Inflo SSO userInfo fields:", Object.keys(userInfo), JSON.stringify(userInfo));
      await authStorage.upsertUser({
        id: userId,
        email: userInfo.email,
        firstName: userInfo.firstName || userInfo.first_name || userInfo.given_name,
        lastName: userInfo.lastName || userInfo.last_name || userInfo.family_name,
        profileImageUrl: userInfo.picture || userInfo.profileImageUrl || userInfo.avatar || userInfo.avatar_url || userInfo.photo || userInfo.image,
      });

      (req.session as any).userId = userId;
      (req.session as any).accessToken = tokens.access_token;
      (req.session as any).refreshToken = tokens.refresh_token;
      (req.session as any).expiresAt = tokens.expires_in
        ? Math.floor(Date.now() / 1000) + tokens.expires_in
        : undefined;

      (req as any).user = { claims: { sub: userId } };
      recordAuditTrail(req, "login", "user", userId, {
        email: userInfo.email,
        provider: "inflo_sso",
      }).catch(() => {});

      res.redirect("/");
    } catch (error) {
      console.error("Inflo SSO callback error:", error);
      res.redirect("/?auth_error=token_exchange_failed");
    }
  });

  app.get("/api/logout", (req, res) => {
    req.session.destroy((err) => {
      if (err) {
        console.error("Session destroy error:", err);
      }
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
