# LinkFlo

A multilingual visual URL shortening system that transforms links into scannable, customizable glyphs using text in any language.

## Overview

LinkFlo is a next-generation URL shortening system that offers:
- **10+ Language Support**: English, Chinese, Arabic, Hindi, Hebrew, Japanese, Korean, Russian, Thai, Spanish, and Emoji
- **Full Customization**: Choose from words, characters, or emojis to create unique glyph sequences
- **Script-Aware Rendering**: Proper RTL/LTR support for all languages
- **Decentralized Storage**: Optional IPFS storage and Base L2 blockchain anchoring for VIP users

## Project Architecture

```
client/                    # React frontend with Vite
├── src/
│   ├── components/       # Reusable UI components
│   │   ├── glyph-display.tsx    # Animated glyph sequence renderer
│   │   ├── header.tsx           # Navigation header
│   │   ├── theme-provider.tsx   # Dark/light theme support
│   │   └── theme-toggle.tsx     # Theme toggle button
│   ├── pages/            # Page components
│   │   ├── landing.tsx          # Home page with features
│   │   ├── generate.tsx         # URL to glyph converter
│   │   ├── scan.tsx             # Glyph decoder (original two-column layout)
│   │   ├── decode.tsx           # Glyph decoder (redesigned single-column layout)
│   │   ├── glyph-viewer.tsx     # Browse all standard symbol sets
│   │   ├── superadmin-monitor.tsx  # SuperAdmin activity monitor (F6)
│   │   └── my-glyphs.tsx        # User's saved glyphs
│   ├── hooks/            # Custom React hooks
│   │   └── use-auth.ts          # Authentication hook
│   └── lib/              # Utility functions
│       └── auth-utils.ts        # Auth helper functions
server/                    # Express backend
├── routes.ts             # API endpoints
├── storage.ts            # Database operations
├── lib/
│   ├── encoding.ts       # Glyph encoding/decoding logic
│   └── initDefaults.ts   # Default data initialization
└── replit_integrations/
    └── auth/             # Replit Auth integration
shared/
├── schema.ts             # Drizzle ORM schema
└── models/
    └── auth.ts           # Auth-related types
```

## Database Schema

- **users**: User accounts (Replit Auth)
- **sessions**: Session storage
- **symbol_sets**: Collections of symbols for encoding
- **inflotypes**: Layout templates for glyph display
- **glyph_records**: Stored URL encodings
- **secret_glyphs**: Encrypted secret messages with self-destruct capabilities
- **language_stats**: Usage analytics per language
- **blockchain_batches**: VIP batch anchoring records
- **audit_log**: Comprehensive activity audit trail (actions, user, device, location, metadata)

## API Endpoints

### Public
- `GET /api/symbol-sets` - List public symbol sets
- `GET /api/inflotypes` - List public inflotypes
- `POST /api/encode` - Encode URL to glyphs
- `POST /api/decode` - Decode glyphs to URL
- `GET /api/r/:shortCode` - Resolve short code

### Authenticated
- `GET /api/my-glyphs` - User's glyph records
- `POST /api/symbol-sets` - Create custom symbol set
- `POST /api/inflotypes` - Create custom inflotype
- `GET /api/secrets/mine` - User's secret glyph records
- `POST /api/secrets/encode` - Create encrypted secret message
- `GET /api/secrets/:shortCode` - View encrypted secret
- `POST /api/secrets/:id/renew` - Renew expired secret
- `DELETE /api/secrets/:shortCode` - Delete secret (owner only)

## Default Symbol Sets

1. **English Words** (128 symbols) - Common English words
2. **Chinese Characters** (128 symbols) - Nature, emotions, culture
3. **Arabic Words** (64 symbols) - Nature, virtues, culture
4. **Emoji** (128 symbols) - Colorful emoji symbols
5. **Musical Notes** (48 symbols) - Musical notes, clefs, and instruments
6. **Playing Cards** (64 symbols) - Card suits and symbols
7. **Astrological** (64 symbols) - Zodiac signs and celestial symbols
8. **Shapes** (64 symbols) - Geometric shapes
9. **Arrows** (64 symbols) - Directional arrows and pointers
10. **Xbox Controller** (64 symbols) - Xbox buttons (A, B, X, Y, bumpers, triggers, d-pad)
11. **PlayStation Controller** (64 symbols) - PlayStation buttons (Cross, Circle, Square, Triangle, L1/R1, etc.)

## Tech Stack

- **Frontend**: React, TanStack Query, Wouter, Framer Motion, Tailwind CSS
- **Backend**: Express.js, Drizzle ORM
- **Database**: PostgreSQL (Neon)
- **Auth**: Inflo SSO (OAuth 2.0 Authorization Code)
- **Styling**: shadcn/ui components

## Development

The application runs via the "Start application" workflow which executes `npm run dev`.

### Key Commands
- `npm run dev` - Start development server
- `npm run db:push` - Push schema changes to database

## Custom Domain Support

The app supports subdomain-based routing:
- `scan.link-flo.com` → Redirects to `/scanner` (fullscreen scanner page)

To set this up:
1. Publish the app on Replit
2. Link your domain `link-flo.com` in Deployment settings
3. Add an A record for `scan` subdomain pointing to the same IP

## Secret Glyph Messaging

End-to-end encrypted messaging that transforms confidential messages into beautiful glyph sequences.

### Security Model
- **Passphrase-based encryption**: Uses PBKDF2 (100,000 iterations) to derive AES-256-GCM keys
- **True E2E encryption**: Passphrase is stored only in URL fragment (after #), never sent to server
- **Zero-knowledge**: Server only stores ciphertext, IV, and salt - cannot decrypt messages

### URL Format
`/secret/{shortCode}#{passphrase}`
- shortCode: Used to retrieve encrypted payload from server
- passphrase: Decryption key, kept in URL fragment (not sent to server)

### Self-Destruct Modes
- **Time-based**: Secret expires after configurable TTL (1 hour, 24 hours, 7 days)
- **View-based**: Secret self-destructs after N views (1-10)

### Access Modes (UI labels)
- **Public**: Anyone with the link can decrypt
- **Designated**: Labeled for specific groups (UI hint only)
- **Individual**: Labeled for specific individuals (UI hint only)

### Crypto Flow
1. Client generates random passphrase
2. PBKDF2 derives AES-256 key from passphrase + random salt
3. Message encrypted with AES-256-GCM
4. Encrypted payload (ciphertext, iv, salt) sent to server
5. Passphrase appended to URL as fragment
6. Recipient's browser extracts passphrase from fragment, derives key, decrypts

## Legal Compliance

### Consent Management
- **ConsentBanner**: Appears on first visit, requires user to accept disclaimer and privacy policy
- **ConsentGate**: Blocks access to Generate and Secret compose pages until consent given
- **Storage**: localStorage + cookie (anonymous-friendly), syncs to database for authenticated users
- **Version tracking**: LEGAL_VERSIONS constant enables re-prompting when policies update

### Legal Pages
- `/legal` - Legal index page
- `/legal/disclaimer` - Comprehensive disclaimer (entertainment purposes, no warranties)
- `/legal/privacy` - Privacy policy (minimal data collection, E2E encryption details)

### Database Tables
- **user_consents**: Tracks consent versions and timestamps for authenticated users

### Footer
- Persistent footer on all pages with "For entertainment purposes only" text
- Links to Disclaimer, Privacy Policy, and Legal index

## Recent Changes

- Mar 2026: Image symbol support
  - Users can upload images (PNG, JPG, WebP, GIF, SVG) as symbol set symbols
  - Backend: `POST /api/upload-symbol-image` endpoint uses `multer` + `sharp` to resize to 64×64 PNG thumbnails
  - Uploaded images stored in `uploads/symbols/` directory, served via express.static
  - `isImageSymbol(sym)` helper: returns true if symbol starts with `/uploads/`
  - `GlyphDisplay` renders `<img>` tags for image symbols with size-aware dimensions
  - Image upload UI on create-symbol-set page with drag-and-drop, preview thumbnails, remove buttons
  - Image symbols render correctly across: decode picker, glyph-viewer, my-glyphs, share image canvas
  - Text and image symbols can be freely mixed in the same symbol set

- Mar 2026: Inflo SSO duplicate email fix
  - `upsertUser` in auth storage now handles different `sub` IDs for the same email
  - Migrates all foreign key references (glyph_records, secret_glyphs, symbol_sets, audit_log, user_consents) to new ID
  - Deletes old user record before inserting new one

- Mar 2026: Colorful authentic symbol set rendering
  - `getSymbolSetColor()` in `symbol-names.ts` maps all 31 standard symbol sets to authentic colors
  - Per-symbol colors: PlayStation (blue/red/pink/green), Xbox (green/red/blue/yellow), Playing Cards (red/black), Chess (gold/dark), Hearts (multi-color), Currency (per-currency), Chemistry (per-element group)
  - Theme colors: English (indigo), Chinese (red), Arabic (emerald), Emoji (amber), Musical Notes (purple), Egyptian Hieroglyphs (amber), Norse Runes (gray), Greek Letters (blue), etc.
  - `GlyphDisplay` component accepts `symbolSetName` prop for color-aware rendering
  - Colors applied in: symbol picker, glyph entry containers, glyph display, landing page samples
  - Glyph share image generation improved: dynamic text measurement, auto-scaling font, individual rounded boxes

- Mar 2026: Inflo SSO integration fully aligned with quick-start spec
  - Added `inflo_user_key` column to `users` table — stores Inflo `sub`; `users.id` stays as internal UUID
  - Switched from two-call flow (`/oauth/token` + `/oauth/userinfo`) to single `POST /oauth/quick-auth`
  - `upsertUser` now looks up by `inflo_user_key` first, then email fallback — eliminates FK crash on duplicate email
  - Consolidated login and post-logout to single `/callback` route; `/api/callback` kept as redirect alias
  - Logout uses dedicated `/oauth/logout?post_logout_redirect_uri=...` endpoint (not `prompt=logout`)
  - id_token verified with ES256 via JWKS (`/.well-known/jwks.json`) using `jose`; JWKS cached 1 hour
  - `INFLO_SSO_BASE` env var controls the SSO base URL (set to `https://sso.infloapp.com`)

- Mar 2026: Comprehensive audit trail system
  - New `audit_log` table tracking all user actions with full context
  - Tracks: glyph create/decode/resolve/delete, secret create/view/renew/delete, symbol set create/delete, login
  - Records: user ID, session hash, IP hash, geolocation (country/region/city), device type, browser, OS, user agent, referrer
  - Action-specific metadata stored as JSONB (short codes, URLs, settings used)
  - Added `optionalAuth` middleware for public routes to associate logged-in users
  - Added secret renewal feature (POST `/api/secrets/:id/renew`)

- Feb 2026: Legal compliance with disclaimer, privacy policy, and consent management
  - Added user_consents table for audit trail
  - Created comprehensive disclaimer and privacy policy pages
  - Built ConsentBanner with localStorage/cookie tracking
  - Added ConsentGate to protect Generate and Secret pages
  - Footer with legal links and entertainment disclaimer
  - Anonymous users can accept consent without login

- Feb 2026: Secret Glyph Messaging with E2E encryption
  - Passphrase-based AES-256-GCM encryption (PBKDF2 100k iterations)
  - URL fragment key storage (server never sees decryption key)
  - Self-destruct modes: time-based (TTL) or view-based (max views)
  - "Need-key" fallback for manual passphrase entry
  - My Secrets dashboard for managing sent messages

- Feb 2026: Added 22 new symbol sets across 6 categories
  - Cultural & Historical: Egyptian Hieroglyphs, Norse Runes, Greek Letters, Alchemical Symbols
  - Nature & Science: Weather Symbols, Chemistry Elements, Biology Symbols
  - Games & Entertainment: Chess Pieces, Dice & Gaming, Mahjong Tiles, Dominoes
  - Modern & Tech: Programming Symbols, Currency Symbols, Math Operators, Tech Icons
  - Food & Lifestyle: Food & Drinks, Sports
  - Decorative: Flowers & Plants, Hearts & Love, Stars & Sparkles

- Feb 2026: Gaming controller symbol sets and URL security
  - Added Xbox Controller symbol set (64 symbols) - A, B, X, Y, bumpers, triggers, d-pad, combos
  - Added PlayStation Controller symbol set (64 symbols) - Cross, Circle, Square, Triangle, shoulder buttons, combos
  - Improved URL security validation with proper brand domain whitelisting
  - Security error UI shows detailed threat information when URLs are blocked

- Feb 2026: Symbol set deletion with glyph management
  - Delete custom symbol sets from `/create-symbol-set` page
  - Three options for handling affected glyphs: deactivate, replace, or delete
  - Backend validation ensures replacement sets are public/default or user-owned
  - Added `isActive` field to glyphRecords for deactivation support

- Feb 2026: Scanner page and camera capture
  - Added `/scanner` fullscreen scanner page with larger UI
  - Camera capture support on both scan pages
  - Subdomain redirect for `scan.link-flo.com`
  - Symbol picker with "Show Names" option

- Feb 2026: Initial MVP implementation
  - Multilingual encoder/decoder
  - Auto script detection using Unicode ranges
  - 4 default symbol sets (English, Chinese, Arabic, Emoji)
  - Replit Auth integration
  - Responsive landing page with dark/light theme
