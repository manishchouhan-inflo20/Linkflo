# LinkFlo Platform Overview

## Executive Summary

LinkFlo is a next-generation multilingual visual URL shortening platform that transforms traditional links into beautiful, scannable glyph sequences using symbols from 33+ language and symbol sets. Beyond URL shortening, LinkFlo offers end-to-end encrypted secret messaging with self-destruct capabilities, making it a unique blend of utility and security.

---

## Table of Contents

1. [Business Value Proposition](#business-value-proposition)
2. [Core Features](#core-features)
3. [Technical Architecture](#technical-architecture)
4. [Security Model](#security-model)
5. [Symbol Sets & Languages](#symbol-sets--languages)
6. [User Flows](#user-flows)
7. [Admin Dashboard & Analytics](#admin-dashboard--analytics)
8. [API Reference](#api-reference)
9. [Legal Compliance](#legal-compliance)

---

## Business Value Proposition

### The Problem
Traditional URL shorteners produce forgettable, generic links like `bit.ly/abc123`. These links:
- Lack brand identity
- Are indistinguishable from spam
- Offer no visual appeal
- Don't support multilingual audiences

### The Solution
LinkFlo creates memorable, visually distinctive shortened URLs using:
- **Multilingual symbols**: Chinese characters, Arabic words, Japanese, Korean, Hebrew, and more
- **Thematic symbol sets**: Emoji, musical notes, playing cards, zodiac signs, gaming controllers
- **Custom glyph sequences**: Users choose exactly which symbols represent their link
- **Encrypted messaging**: Share secrets that self-destruct after viewing

### Target Markets
1. **Content Creators**: Memorable links for social media, video descriptions
2. **Multilingual Businesses**: Culturally relevant URLs for global audiences
3. **Gaming Communities**: Controller symbol sets (Xbox, PlayStation) for gaming content
4. **Privacy-Conscious Users**: E2E encrypted secret sharing
5. **Marketing Teams**: Distinctive, branded short links

---

## Core Features

### 1. URL Shortening with Visual Glyphs

Transform any URL into a sequence of beautiful symbols:

**Example Transformations:**
- `https://example.com/long-url` → `sun moon star` (English words)
- `https://example.com/article` → `山 水 云` (Chinese characters)
- `https://example.com/video` → `🌟 🎭 🎪` (Emoji)
- `https://example.com/game` → `Ⓐ Ⓑ Ⓧ` (Xbox controller)

**Features:**
- **Flexible glyph count**: 3-12 symbols per link (SuperAdmins can use fewer)
- **Auto-generate or custom select**: Random assignment or hand-pick each symbol
- **Codeword support**: Optional identifier for easy reference
- **Symbol set display**: Shows which set was used for encoding

### 2. Secret Glyph Messaging

End-to-end encrypted messages with beautiful glyph representations:

**Security Features:**
- **Passphrase-based encryption**: AES-256-GCM with PBKDF2 key derivation (100,000 iterations)
- **Zero-knowledge design**: Server never sees the decryption key
- **URL fragment storage**: Passphrase stored after `#`, never sent to server

**Self-Destruct Options:**
- **Time-based**: 1 hour, 24 hours, 7 days, 30 days, 1 year
- **View-based**: Self-destruct after 1-10 views

**Access Modes:**
- Public: Anyone with the link
- Designated: Labeled for specific groups
- Individual: Labeled for specific recipients

### 3. Custom Symbol Sets

Users can create their own symbol collections:

- Define unique symbols (characters, words, emoji)
- Choose script direction (LTR/RTL)
- Set as public or private
- Manage existing sets with deletion options

### 4. Glyph Scanner

Decode glyphs back to their original URLs:

- **Manual input**: Click symbols to reconstruct sequences
- **Camera capture**: Scan printed glyph codes
- **Symbol picker**: Visual grid of all available symbols
- **Show names option**: Display symbol labels for identification

---

## Technical Architecture

### Stack Overview

```
┌─────────────────────────────────────────────────────────────┐
│                        Frontend                              │
│  React + Vite + TanStack Query + Wouter + Tailwind CSS      │
│  shadcn/ui components + Framer Motion                        │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                        Backend                               │
│  Express.js + Drizzle ORM + Zod Validation                  │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                       Database                               │
│  PostgreSQL (Neon) with connection pooling                  │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                   Authentication                             │
│  Replit Auth (OpenID Connect)                               │
└─────────────────────────────────────────────────────────────┘
```

### Project Structure

```
linkflo/
├── client/                    # React frontend
│   ├── src/
│   │   ├── components/       # Reusable UI components
│   │   │   ├── glyph-display.tsx    # Animated glyph renderer
│   │   │   ├── header.tsx           # Navigation + admin access
│   │   │   ├── consent-banner.tsx   # Legal consent management
│   │   │   └── theme-provider.tsx   # Dark/light theme
│   │   ├── pages/            # Route components
│   │   │   ├── landing.tsx          # Home page
│   │   │   ├── generate.tsx         # URL encoder
│   │   │   ├── scan.tsx             # Glyph decoder
│   │   │   ├── secret-compose.tsx   # Secret message creator
│   │   │   ├── secret-view.tsx      # Secret message viewer
│   │   │   ├── my-glyphs.tsx        # User dashboard
│   │   │   └── admin-dashboard.tsx  # Analytics (SuperAdmin)
│   │   ├── hooks/            # Custom React hooks
│   │   └── lib/              # Utilities
├── server/                    # Express backend
│   ├── routes.ts             # API endpoints
│   ├── storage.ts            # Database operations
│   └── lib/
│       ├── encoding.ts       # Glyph encoding logic
│       ├── crypto.ts         # E2E encryption helpers
│       ├── urlSecurity.ts    # URL validation
│       └── visitorTracking.ts # Analytics collection
└── shared/
    └── schema.ts             # Drizzle ORM schema
```

### Database Schema

**Core Tables:**
- `users`: User accounts with SuperAdmin flag
- `sessions`: Session management
- `symbol_sets`: Symbol collections (33+ default sets)
- `glyph_records`: Encoded URL mappings
- `secret_glyphs`: Encrypted message storage
- `glyph_visits`: Visit analytics
- `user_consents`: Legal consent tracking
- `admin_settings`: System configuration

---

## Security Model

### URL Shortening Security

1. **URL Validation**: All submitted URLs are validated against:
   - Protocol whitelist (http, https only)
   - Domain reputation checks
   - Malicious pattern detection

2. **Short Code Generation**: Cryptographically random codes prevent enumeration

### Secret Message Security

```
┌──────────────┐     ┌──────────────┐     ┌──────────────┐
│   Client     │     │   Server     │     │   Recipient  │
│              │     │              │     │              │
│ Generate     │     │              │     │              │
│ passphrase   │     │              │     │              │
│      │       │     │              │     │              │
│      ▼       │     │              │     │              │
│ PBKDF2 ──────┼──►  │              │     │              │
│ (100k iter)  │     │              │     │              │
│      │       │     │              │     │              │
│      ▼       │     │              │     │              │
│ AES-256-GCM  │     │              │     │              │
│ encrypt      │     │              │     │              │
│      │       │     │              │     │              │
│      ▼       │     │              │     │              │
│ Send {       │────►│ Store only:  │     │              │
│   ciphertext,│     │  ciphertext  │     │              │
│   iv, salt   │     │  iv, salt    │     │              │
│ }            │     │  (NO KEY!)   │     │              │
│              │     │              │     │              │
│ Create URL:  │     │              │     │              │
│ /secret/abc  │     │              │     │              │
│ #passphrase  │     │              │     │              │
│      │       │     │              │     │              │
│      ▼       │     │              │     │              │
│ Share URL ───┼─────┼──────────────┼────►│ Extract #    │
│              │     │              │     │ passphrase   │
│              │     │              │     │      │       │
│              │     │              │     │      ▼       │
│              │     │ Fetch ◄──────┼─────┤ Request data │
│              │     │ ciphertext   │     │      │       │
│              │     │      │       │     │      ▼       │
│              │     │      ▼       │────►│ PBKDF2 +     │
│              │     │              │     │ AES decrypt  │
│              │     │              │     │      │       │
│              │     │              │     │      ▼       │
│              │     │              │     │ Read message │
└──────────────┘     └──────────────┘     └──────────────┘
```

**Key Security Properties:**
- Server never receives or stores the passphrase
- URL fragment (#) is not sent in HTTP requests
- Each message uses unique salt and IV
- Self-destruct enforced server-side

---

## Symbol Sets & Languages

### Default Symbol Sets (33 Total)

| Category | Symbol Sets |
|----------|-------------|
| **Languages** | English Words, Chinese Characters, Arabic Words, Hindi, Hebrew, Japanese Hiragana, Korean Hangul, Russian Cyrillic, Thai, Spanish |
| **Nature & Science** | Weather Symbols, Chemistry Elements, Biology Symbols, Flowers & Plants |
| **Games & Entertainment** | Xbox Controller, PlayStation Controller, Chess Pieces, Dice & Gaming, Mahjong Tiles, Dominoes, Playing Cards |
| **Cultural & Historical** | Egyptian Hieroglyphs, Norse Runes, Greek Letters, Alchemical Symbols |
| **Modern & Tech** | Emoji, Programming Symbols, Currency Symbols, Math Operators, Tech Icons |
| **Decorative** | Musical Notes, Arrows, Shapes, Hearts & Love, Stars & Sparkles |

### Script-Aware Rendering

- **RTL Support**: Arabic, Hebrew automatically render right-to-left
- **Vertical Support**: CJK characters can display vertically
- **Adaptive Sizing**: Text scales based on character complexity

---

## User Flows

### Flow 1: Create Shortened URL

```
1. Navigate to /generate
2. Enter destination URL
3. Select symbol set (or use default)
4. Choose glyph count (3-12)
5. Either:
   a. Click "Autogenerate" for random sequence
   b. Click individual symbols to build custom sequence
6. Optionally add codeword
7. Click "Create Glyph"
8. Copy shareable link
```

### Flow 2: Create Secret Message

```
1. Navigate to /secret/compose
2. Enter secret message text
3. Configure options:
   - Access mode (public/designated/individual)
   - Destruction mode (time-based or view-based)
   - Expiration time or max views
4. Optionally customize glyph sequence
5. Click "Create Secret"
6. Share generated URL (includes passphrase in fragment)
```

### Flow 3: Decode Glyph

```
1. Navigate to /scan
2. Either:
   a. Click symbols from picker to reconstruct sequence
   b. Use camera to scan printed glyphs
3. System matches sequence to stored record
4. Redirects to original URL or shows secret message
```

---

## Admin Dashboard & Analytics

### SuperAdmin Features

Accessible via:
- F10 hotkey (when logged in as SuperAdmin)
- Avatar menu → "Admin Dashboard"

### Dashboard Sections

**1. Overview Stats**
- Total visits (all-time)
- Unique visitors (by hash)
- Symbol sets count
- User's glyph count

**2. Geographic Analytics**
- Top countries with flag emoji
- Regional distribution
- City-level data

**3. Browser & Device Analytics**
- Browser usage breakdown
- Device type distribution (desktop/mobile/tablet)
- Operating system stats

**4. Visit Log**
- Timestamp
- Visit type (Glyph/Secret)
- Location (country/city)
- Browser and device
- Referrer domain

**5. Language Statistics**
- Encoding usage by script type
- Success rates per language

### Data Export

- CSV export of all visit data
- Includes all tracked fields
- Up to 10,000 records

---

## API Reference

### Public Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/symbol-sets` | List public symbol sets |
| GET | `/api/inflotypes` | List display templates |
| POST | `/api/encode` | Encode URL to glyphs |
| POST | `/api/decode` | Decode glyphs to URL |
| GET | `/api/r/:shortCode` | Redirect short code |

### Authenticated Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/my-glyphs` | User's glyph records |
| POST | `/api/symbol-sets` | Create custom set |
| DELETE | `/api/symbol-sets/:id` | Delete custom set |
| GET | `/api/secrets/mine` | User's secrets |
| POST | `/api/secrets/encode` | Create encrypted secret |
| GET | `/api/secrets/:shortCode` | View secret |
| DELETE | `/api/secrets/:shortCode` | Delete secret |

### SuperAdmin Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/admin/check` | Check admin status |
| GET | `/api/admin/analytics` | Dashboard data |
| GET | `/api/admin/visits` | Paginated visits |
| GET | `/api/admin/visits/export` | CSV export |
| GET | `/api/admin/settings` | System settings |
| POST | `/api/admin/settings` | Update settings |

---

## Legal Compliance

### Consent Management

- **ConsentBanner**: First-visit consent collection
- **ConsentGate**: Blocks feature access until consent given
- **Version Tracking**: Re-prompt when policies update

### Legal Documents

- **Disclaimer**: Entertainment purposes, no warranties
- **Privacy Policy**: Data collection practices, E2E encryption details

### Data Handling

- Minimal data collection
- IP addresses hashed (not stored raw)
- E2E encrypted messages are unreadable by server
- Self-destruct capabilities for temporary data

---

## Deployment

### Requirements
- Node.js 18+
- PostgreSQL database
- Environment variables:
  - `DATABASE_URL`: PostgreSQL connection string
  - `SESSION_SECRET`: Session encryption key

### Commands
```bash
npm install          # Install dependencies
npm run db:push      # Sync database schema
npm run dev          # Start development server
```

### Production
- Deploy via Replit's built-in deployment
- Automatic HTTPS/TLS
- Custom domain support
- Subdomain routing (e.g., `scan.link-flo.com`)

---

## Future Roadmap

1. **IPFS Storage**: Decentralized glyph storage for VIP users
2. **Blockchain Anchoring**: Base L2 timestamps for proof of existence
3. **QR Code Generation**: Combined glyph + QR hybrid codes
4. **API Keys**: Developer access for programmatic URL shortening
5. **Team Workspaces**: Shared symbol sets and analytics
6. **Custom Domains**: Branded short links (e.g., `your-brand.link`)

---

## Screenshots

*Note: Screenshots can be captured from the live application at the following routes:*

1. **Landing Page** (`/`) - Hero section with feature overview
2. **Generate Page** (`/generate`) - URL shortening interface with symbol picker
3. **Scan Page** (`/scan`) - Glyph decoder with camera support
4. **Secret Compose** (`/secret/compose`) - Encrypted message creation
5. **Secret View** (`/secret/:code#passphrase`) - Decrypted message display
6. **My Glyphs** (`/my-glyphs`) - User dashboard with tabs
7. **Admin Dashboard** (`/admin`) - Analytics overview (SuperAdmin only)

---

## Contact & Support

LinkFlo is built on Replit's platform with integrated:
- Authentication (Replit Auth)
- Database (Neon PostgreSQL)
- Deployment (Replit Deployments)
- SSL/TLS (Automatic)

For support, contact the platform administrator.

---

*Document Version: 1.0*
*Last Updated: February 2026*
