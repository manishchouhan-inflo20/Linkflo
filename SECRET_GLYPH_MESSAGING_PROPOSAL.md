# LinkFlo Secret Glyph Messaging
## Implementation Proposal

**Version:** 1.0  
**Date:** February 2026  
**Status:** Proposed  
**Timeline:** 4-6 Weeks (Q2 2026)

---

## Executive Summary

This proposal outlines the implementation of **Secret Glyph Messaging** - a privacy-first encrypted messaging system that transforms confidential messages into shareable glyph sequences. Building on LinkFlo's existing multilingual encoding engine, this feature enables end-to-end encrypted (E2EE) communication with self-destructing messages, multiple access control modes, and optional decentralized storage.

### Key Benefits

| Benefit | Description |
|---------|-------------|
| **Zero-Knowledge Privacy** | Server never sees plaintext; all encryption client-side |
| **Visual Security** | Messages hidden behind beautiful glyph sequences |
| **Flexible Access** | Public, designated group, or individual recipient modes |
| **Self-Destruct** | Time-based or view-based automatic deletion |
| **Decentralized Option** | IPFS storage with blockchain anchoring for enterprise |

---

## 1. Product Vision

### 1.1 The Problem

Traditional secure messaging apps require:
- Both parties to install the same app
- Account creation and identity verification
- Ongoing platform trust

**LinkFlo Secret Glyphs solves this by:**
- Enabling one-time secure shares via any channel (email, SMS, social)
- No recipient account required for public mode
- Optional self-destruct ensures messages don't persist
- Beautiful glyph sequences that are shareable as images

### 1.2 Target Use Cases

| Use Case | Access Mode | Self-Destruct |
|----------|-------------|---------------|
| Share password with colleague | Individual | One-view |
| Team API key distribution | Designated (10 keys) | 24-hour TTL |
| Anonymous tip submission | Public | 7-day TTL |
| Confidential document links | Individual | One-view |
| Event invitation with secret details | Designated | Event date |

---

## 2. User Interface Mockups

### 2.1 Secret Message Composer

The composer provides an intuitive interface for creating encrypted messages with full control over access and expiration.

![Secret Message Composer](attached_assets/mockup-secret-composer.png)

**Key Features:**
- Rich text message input with character count
- Access mode selector (Public / Designated / Individual)
- Recipient public key paste or import
- TTL slider with preset options (1hr, 6hr, 24hr, 7d, 30d)
- Self-destruct toggle (time-based vs view-based)
- Hosted/Serverless mode selector (Pro/Enterprise)
- Real-time glyph preview

### 2.2 Encrypted Message Viewer

Recipients view messages through a dramatic, secure-feeling interface that emphasizes the ephemeral nature of the content.

![Secret Message Viewer](attached_assets/mockup-secret-viewer.png)

**Key Features:**
- Large animated glyph sequence display
- Countdown timer for TTL-based messages
- Self-destruct warning badge
- One-click decrypt button
- Full-screen overlay for maximum privacy
- Copy protection (no text selection)
- Automatic wipe after viewing (one-view mode)

### 2.3 Cryptographic Key Manager

Users manage their encryption keys through a dedicated security dashboard.

![Key Manager Dashboard](attached_assets/mockup-key-manager.png)

**Key Features:**
- Generate new RSA/ECDH keypairs
- Import existing keys (JWK format)
- Export public key for sharing
- QR code generation for public keys
- Key labeling and organization
- Secure browser storage (non-extractable private keys)
- Backup/recovery options

### 2.4 End-to-End Encryption Flow

The architecture ensures complete privacy with client-side encryption and optional decentralized storage.

![E2E Encryption Architecture](attached_assets/mockup-architecture-flow.png)

**Flow Steps:**
1. **Sender** composes message and selects recipient(s)
2. **Client** generates ephemeral AES-256-GCM key
3. **Client** encrypts message with AES key
4. **Client** wraps AES key with recipient's RSA public key
5. **Payload** stored in PostgreSQL (hosted) or IPFS (serverless)
6. **Glyph** sequence encodes storage reference + metadata
7. **Recipient** decodes glyph to retrieve encrypted payload
8. **Client** decrypts with recipient's private key
9. **Self-destruct** triggered based on mode (view/TTL)

### 2.5 Mobile Experience

Full mobile support ensures secrets can be shared and viewed on any device.

![Mobile Glyph Sharing](attached_assets/mockup-mobile-share.png)

**Mobile Features:**
- Touch-optimized glyph display
- Native share sheet integration
- QR code for easy scanning
- Biometric unlock for key access
- Responsive countdown display

---

## 3. Technical Specification

### 3.1 Cryptographic Primitives

All encryption uses Web Crypto API for FIPS-compliant security:

```typescript
// Key Generation (Client-Side)
const keyPair = await crypto.subtle.generateKey(
  {
    name: 'RSA-OAEP',
    modulusLength: 4096,
    publicExponent: new Uint8Array([1, 0, 1]),
    hash: 'SHA-256'
  },
  true, // extractable for public key only
  ['encrypt', 'decrypt']
);

// Hybrid Encryption (AES-256-GCM + RSA-OAEP)
async function encryptMessage(message: string, recipientPubKey: CryptoKey) {
  // 1. Generate ephemeral AES key
  const aesKey = await crypto.subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt']
  );
  
  // 2. Encrypt message
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    aesKey,
    new TextEncoder().encode(message)
  );
  
  // 3. Wrap AES key with recipient's public key
  const wrappedKey = await crypto.subtle.wrapKey(
    'raw',
    aesKey,
    recipientPubKey,
    { name: 'RSA-OAEP' }
  );
  
  return { ciphertext, wrappedKey, iv };
}
```

### 3.2 Message Payload Structure

```typescript
interface SecretPayload {
  payload: string;           // Base64 ciphertext
  wrappedKey: string;        // Base64 wrapped AES key
  iv: string;                // Base64 initialization vector
  ephemeralPub?: JsonWebKey; // For ECDH key agreement
  accessMode: 'public' | 'designated' | 'individual';
  recipients?: JsonWebKey[]; // For designated mode (max 10)
  ttl: number;               // Seconds until expiry
  selfDestruct: 'view' | 'time';
  hash: string;              // SHA-256 for anchoring
  createdAt: number;         // Unix timestamp
}
```

### 3.3 Database Schema

```sql
-- Secret Glyphs Table
CREATE TABLE secret_glyphs (
  id SERIAL PRIMARY KEY,
  user_id VARCHAR REFERENCES users(id),
  glyphs TEXT[] NOT NULL,
  short_code VARCHAR(16) UNIQUE NOT NULL,
  encrypted_payload TEXT NOT NULL,
  access_mode VARCHAR(20) NOT NULL,
  recipients JSONB,
  ttl INTEGER DEFAULT 3600,
  destruct_mode VARCHAR(10) NOT NULL,
  view_count INTEGER DEFAULT 0,
  max_views INTEGER DEFAULT 1,
  is_destroyed BOOLEAN DEFAULT FALSE,
  ipfs_cid VARCHAR(64),
  blockchain_tx VARCHAR(66),
  created_at TIMESTAMP DEFAULT NOW(),
  expires_at TIMESTAMP GENERATED ALWAYS AS (created_at + interval '1 second' * ttl) STORED
);

-- View Analytics (privacy-preserving)
CREATE TABLE secret_views (
  id SERIAL PRIMARY KEY,
  glyph_id INTEGER REFERENCES secret_glyphs(id),
  viewer_fingerprint VARCHAR(64), -- Hashed, not IP
  viewed_at TIMESTAMP DEFAULT NOW(),
  decrypt_success BOOLEAN
);

-- Index for TTL cleanup
CREATE INDEX idx_secret_expires ON secret_glyphs(expires_at) WHERE NOT is_destroyed;
```

### 3.4 API Endpoints

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| `POST` | `/api/secrets/encode` | Create encrypted glyph | Required |
| `POST` | `/api/secrets/decode` | Retrieve & decrypt check | Optional |
| `GET` | `/api/secrets/mine` | List user's secrets | Required |
| `DELETE` | `/api/secrets/:id` | Delete secret | Required |
| `GET` | `/r/s/:shortCode` | View/redirect handler | Public |
| `POST` | `/api/keys/generate` | Generate keypair | Required |
| `GET` | `/api/keys/mine` | List user's public keys | Required |

### 3.5 Access Control Logic

```typescript
async function validateAccess(
  secret: SecretGlyph,
  requesterPubKey?: JsonWebKey
): Promise<AccessResult> {
  // Check TTL
  if (new Date() > secret.expiresAt) {
    await destroySecret(secret.id);
    return { allowed: false, reason: 'expired' };
  }
  
  // Check view count
  if (secret.destructMode === 'view' && secret.viewCount >= secret.maxViews) {
    await destroySecret(secret.id);
    return { allowed: false, reason: 'consumed' };
  }
  
  // Check access mode
  switch (secret.accessMode) {
    case 'public':
      return { allowed: true };
      
    case 'individual':
      if (!requesterPubKey) return { allowed: false, reason: 'key_required' };
      const match = await compareKeys(secret.recipients[0], requesterPubKey);
      return { allowed: match, reason: match ? undefined : 'wrong_key' };
      
    case 'designated':
      if (!requesterPubKey) return { allowed: false, reason: 'key_required' };
      const inList = await isKeyInList(secret.recipients, requesterPubKey);
      return { allowed: inList, reason: inList ? undefined : 'not_designated' };
  }
}
```

---

## 4. Serverless Mode (Enterprise)

### 4.1 IPFS Integration

```typescript
import { create } from 'ipfs-http-client';

const ipfs = create({ url: 'https://ipfs.infura.io:5001' });

async function storeOnIPFS(payload: SecretPayload): Promise<string> {
  const data = JSON.stringify(payload);
  const result = await ipfs.add(data, {
    pin: false, // Ephemeral - will be GC'd
    cidVersion: 1
  });
  return result.cid.toString();
}

async function retrieveFromIPFS(cid: string): Promise<SecretPayload> {
  const chunks = [];
  for await (const chunk of ipfs.cat(cid)) {
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString());
}
```

### 4.2 Base L2 Anchoring

```typescript
import { ethers } from 'ethers';

const BASE_RPC = 'https://mainnet.base.org';
const provider = new ethers.JsonRpcProvider(BASE_RPC);

async function anchorHash(payloadHash: string, wallet: ethers.Wallet): Promise<string> {
  const tx = await wallet.sendTransaction({
    to: ethers.ZeroAddress,
    data: ethers.hexlify(ethers.toUtf8Bytes(payloadHash)),
    value: 0
  });
  return tx.hash; // Proof of existence
}
```

### 4.3 Storage Comparison

| Aspect | Hosted (PostgreSQL) | Serverless (IPFS) |
|--------|---------------------|-------------------|
| **Storage** | Encrypted at rest | Public but encrypted |
| **Access Control** | Server-enforced | Client-enforced |
| **Self-Destruct** | DB deletion + cron | No pinning = GC |
| **Cost per Message** | ~$0.001 | Free (no pin) |
| **Blockchain Anchor** | Optional | Optional (~$0.01) |
| **Compliance** | Audit logs available | Fully decentralized |
| **Availability** | 99.9% SLA | IPFS gateway dependent |

---

## 5. Security Considerations

### 5.1 Threat Model

| Threat | Mitigation |
|--------|------------|
| Server compromise | Zero-knowledge: server never sees plaintext |
| Replay attacks | Unique nonce in every payload |
| Key exfiltration | Non-extractable private keys (Web Crypto) |
| Brute force | 4096-bit RSA / 256-bit AES |
| Man-in-the-middle | HTTPS + key fingerprint verification |
| Metadata leakage | Minimal logging, hashed fingerprints |

### 5.2 Compliance

- **GDPR**: TTL auto-deletion; serverless = no data held
- **HIPAA**: E2EE qualifies; BAA available for Enterprise
- **SOC 2**: Audit logs (hosted mode); encryption controls

### 5.3 Rate Limits

| Tier | Secrets/Hour | Max TTL | Max Recipients |
|------|--------------|---------|----------------|
| Free | 10 | 24 hours | 1 (individual only) |
| Pro | 100 | 30 days | 10 |
| Business | 1,000 | 1 year | 50 |
| Enterprise | Unlimited | Unlimited | Unlimited |

---

## 6. Implementation Timeline

### Phase 1: MVP (Weeks 1-2)
- [ ] Database schema for secret_glyphs
- [ ] Client-side Web Crypto encryption/decryption
- [ ] Basic composer UI (public + individual modes)
- [ ] Viewer page with countdown timer
- [ ] Self-destruct (view-based)

### Phase 2: Beta (Weeks 3-4)
- [ ] Designated mode (group recipients)
- [ ] Key manager UI
- [ ] Time-based self-destruct with cron
- [ ] Mobile-responsive viewer
- [ ] Share functionality (copy, QR)

### Phase 3: Enterprise (Weeks 5-6)
- [ ] IPFS integration
- [ ] Base L2 blockchain anchoring
- [ ] Serverless mode toggle
- [ ] Enterprise admin dashboard
- [ ] API documentation

### Testing Milestones
- 1,000 messages encrypted/decrypted
- Crypto test vectors (NIST validation)
- IPFS fetch latency < 2 seconds
- Load test: 100 concurrent decryptions

---

## 7. Success Metrics

| Metric | Target (Month 1) | Target (Month 6) |
|--------|------------------|------------------|
| Secrets Created | 5,000 | 100,000 |
| Unique Users | 1,000 | 25,000 |
| Avg. Encrypt Time | < 500ms | < 300ms |
| Avg. Decrypt Time | < 100ms | < 50ms |
| Self-Destruct Rate | 80% | 85% |
| Enterprise Adoption | 5 accounts | 50 accounts |

---

## 8. Resource Requirements

### 8.1 Engineering Team

| Role | Allocation | Weeks |
|------|------------|-------|
| Full-Stack Engineer | 1.0 FTE | 6 |
| Security Engineer | 0.5 FTE | 4 |
| UI/UX Designer | 0.25 FTE | 2 |
| QA Engineer | 0.25 FTE | 2 |

### 8.2 Dependencies

```json
{
  "new_packages": {
    "ipfs-http-client": "^60.0.0",
    "ethers": "^6.0.0",
    "@noble/hashes": "^1.3.0"
  },
  "infrastructure": {
    "ipfs_gateway": "Infura or self-hosted",
    "base_rpc": "Base mainnet",
    "cron_service": "pg_cron or external"
  }
}
```

### 8.3 Cost Estimate

| Item | Monthly Cost |
|------|--------------|
| Additional DB storage | $10 |
| IPFS pinning (optional) | $25 |
| Base L2 transactions | $50 |
| Monitoring/alerts | $15 |
| **Total** | **$100** |

---

## 9. Risk Assessment

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|------------|
| Crypto implementation bugs | Medium | Critical | Third-party audit |
| IPFS availability issues | Low | High | Fallback to hosted |
| User key loss | Medium | High | Recovery phrase option |
| Regulatory changes | Low | Medium | Flexible storage modes |
| Low adoption | Medium | Medium | Marketing push |

---

## 10. Approval & Next Steps

### Requested Approvals

- [ ] Product: Feature scope and timeline
- [ ] Engineering: Architecture and resource allocation
- [ ] Security: Crypto implementation approach
- [ ] Legal: Compliance requirements

### Immediate Next Steps

1. **Week 0**: Finalize scope and assign team
2. **Week 1**: Begin MVP development
3. **Week 2**: Internal alpha testing
4. **Week 3**: Beta launch to Pro users
5. **Week 6**: General availability

---

## Appendix A: Symbol Set for Secrets

A new "Security" symbol set for secret messages:

```typescript
const SECURITY_SYMBOLS = [
  // Locks & Keys
  '🔐', '🔒', '🔓', '🔑', '🗝️',
  // Shields
  '🛡️', '⚔️', '🏰',
  // Eyes (surveillance)
  '👁️', '🕵️', '🔍',
  // Chains
  '⛓️', '🔗',
  // Abstract security
  '✴️', '❇️', '✳️', '💠',
  // ... 64 total symbols
];
```

---

## Appendix B: Glyph Encoding Extension

Secret messages use extended metadata encoding:

```
Standard Glyph: [URL Hash → Symbol Indices]
Secret Glyph:   [Payload Reference + Mode + TTL → Symbol Indices]

Metadata Bits:
- Bits 0-1:  Access mode (00=public, 01=designated, 10=individual)
- Bits 2-5:  TTL preset (0-15 → 1hr to 1yr)
- Bits 6-7:  Destruct mode (00=time, 01=view, 10=manual)
- Bits 8+:   Payload reference (shortcode or CID)
```

---

*Document prepared for LinkFlo Secret Glyph Messaging feature implementation.*

*For questions, contact the Engineering team.*
