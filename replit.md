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
│   │   ├── scan.tsx             # Glyph decoder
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
- **language_stats**: Usage analytics per language
- **blockchain_batches**: VIP batch anchoring records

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
- **Auth**: Replit Auth (OpenID Connect)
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

## Recent Changes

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
