<img src="https://r2cdn.perplexity.ai/pplx-full-logo-primary-dark%402x.png" style="height:64px;margin-right:32px"/>

# This is beautiful, create a downloadable markdown document of all of this.

```markdown
# Inflo Glyph Storage API - Technical Specification

**Version**: 1.0  
**Date**: February 5, 2026  
**Purpose**: Decentralized glyph storage for LinkFlo platform to eliminate glyph data from the LinkFlo database while preserving user ownership via public infrastructure.[file:1][web:2]

---

## Table of Contents

- [High-Level Design](#high-level-design)
- [External Services Required](#external-services-required)
- [Data Model](#data-model)
  - [GlyphMetadata (IPFS JSON)](#glyphmetadata-ipfs-json)
  - [ERC-721 NFT](#erc-721-nft)
- [API Endpoints](#api-endpoints)
  - [POST /glyphs](#post-glyphs)
  - [GET /glyphs/{glyphId}](#get-glyphsglyphid)
  - [GET /glyphs/resolve](#get-glyphsresolve)
  - [POST /glyphs/verify-ownership](#post-glyphsverify-ownership)
  - [POST /glyphs/burn](#post-glyphsburn)
- [Smart Contract Specification](#smart-contract-specification)
- [IPFS Integration](#ipfs-integration)
- [LinkFlo Integration](#linkflo-integration)
- [Security & Limits](#security--limits)
- [Implementation Checklist](#implementation-checklist)
- [References](#references)

---

## High-Level Design

Inflo is a standalone service that accepts glyph payloads from LinkFlo, uploads them to IPFS, and optionally mints an ERC‑721 NFT whose `tokenURI` points to the IPFS metadata JSON.[web:2][web:26][web:29] LinkFlo stores only opaque identifiers (CID, tokenId, contract address) and never persists the underlying glyph content in its own PostgreSQL database.[file:1][web:21]

Core principles:

- Glyph content (URL, symbols, metadata) is stored as JSON in IPFS, using content addressing for integrity and portability.[web:2][web:24]  
- Ownership is represented on a low-cost L2 chain (e.g., Base) via ERC‑721 NFTs whose `tokenURI` references the IPFS metadata.[web:21][web:29]  
- LinkFlo uses Inflo as the source of truth, storing only references: `glyphId`, `ipfsCid`, `network`, `contractAddress`, `tokenId`.[file:1]  

---

## External Services Required

To implement Inflo Glyph Storage API in production, the following external services/resources are required:

| Service              | Purpose                                           | Recommended Provider(s)                 | Notes |
|----------------------|---------------------------------------------------|-----------------------------------------|-------|
| IPFS Pinning         | Persistent storage of glyph metadata JSON         | Pinata, nft.storage, web3.storage       | Free tiers plus paid pinning plans for reliability.[web:2][web:22][web:24] |
| Blockchain RPC       | Read/write access to Base L2 for ERC‑721 actions | Alchemy, Infura, QuickNode             | Base-specific RPC endpoints with free and paid tiers.[web:29] |
| Wallet / Tx Signing  | Server-side or delegated transaction signing      | ethers.js with managed key or Biconomy  | Can start with simple ethers.js using a backend-held key. |
| NFT Indexing (opt.)  | Fast ownership and metadata queries               | Alchemy NFT API, Moralis               | Optional; Inflo can query chain directly if preferred.[web:21] |
| Hosting              | Deploy the Inflo API service                      | Railway, Vercel, Replit Deployments    | LinkFlo currently uses Replit Deployments, so reuse is possible.[file:1] |
| Database             | Internal Inflo cache / mapping store              | Neon PostgreSQL                        | Aligns with LinkFlo’s Neon PostgreSQL usage.[file:1] |
| Smart Contract Tooling | Compile, test, and deploy ERC‑721 contracts    | Hardhat or Foundry + Base Sepolia/Mainnet | One-time deployment gas on Base is low.[web:29] |

Approximate costs for a moderate‑usage production environment:

- IPFS pinning: a few USD/month for several GB of pinned data.[web:22]  
- RPC and indexing: typically free tiers cover early traffic, with upgrades around $49/month when scaling.[web:29][web:21]  
- Hosting and DB: $5–20/month for hosting and similar for Neon’s starter tier.[file:1]  

---

## Data Model

### GlyphMetadata (IPFS JSON)

Inflo will store glyph definitions as a JSON document, following a structure compatible with NFT metadata best practices while embedding LinkFlo-specific fields.[web:2][web:28]

```json
{
  "version": "linkflo-glyph-1.0",
  "name": "spring-campaign-1",
  "description": "LinkFlo glyph for https://example.com/long-article",
  "external_url": "https://example.com/long-article",
  "glyph": {
    "symbolSetId": "emoji-basic",
    "symbols": ["☀️", "🌙", "⭐"],
    "codeword": "spring-campaign-1",
    "scriptDirection": "LTR"
  },
  "linkflo": {
    "shortCode": "ab12cd",
    "createdByUserId": "optional-pseudonymous-id"
  },
  "properties": {
    "campaign": "spring-2026",
    "tags": ["marketing", "emoji"],
    "custom": {}
  }
}
```

Fields:

- `version`: Schema version for forward compatibility.
- `name`: Human-readable glyph name or codeword.
- `description`: Short description.
- `external_url`: Destination URL the glyph ultimately resolves to (short or long form).[file:1]
- `glyph.symbolSetId`: Symbol set identifier from LinkFlo (e.g., `emoji-basic`, `chinese-characters`).[file:1]
- `glyph.symbols`: Ordered list of glyph characters the user selected/generated.
- `glyph.codeword`: Optional codeword (user or system generated).
- `glyph.scriptDirection`: One of `"LTR"`, `"RTL"`, `"VERTICAL"` to support LinkFlo’s script-aware rendering.[file:1]
- `linkflo.shortCode`: Optional short code to tie back into LinkFlo’s redirection logic.
- `linkflo.createdByUserId`: Optional hashed user ID for analytics without storing PII.


### ERC-721 NFT

Each glyph can be represented as an ERC‑721 NFT in a single InfloGlyphs contract per network.[web:26][web:29]

- `contract`: `InfloGlyphs` (deployed on Base)
- `tokenId`: `uint256`, unique per glyph
- `tokenURI`: `ipfs://<CID>/metadata.json` (points to the above JSON)[web:2][web:21]

On‑chain mappings:

- `ownerOf(tokenId)`: Wallet address owning the glyph.
- `tokenURI(tokenId)`: IPFS URI of glyph metadata JSON.

---

## API Endpoints

Base URL example: `https://api.inflo.xyz/v1`

All endpoints use JSON over HTTPS and are authenticated via `Authorization: Bearer <API_KEY>` for server‑side calls.

### POST /glyphs

Create a new decentralized glyph.

**URL**

- `POST /glyphs`

**Auth**

- Required (server‑to‑server, LinkFlo backend only).

**Request Body**

```json
{
  "destinationUrl": "https://example.com/long-article",
  "symbolSetId": "emoji-basic",
  "symbols": ["☀️", "🌙", "⭐"],
  "codeword": "spring-campaign-1",
  "scriptDirection": "LTR",
  "linkfloShortCode": "ab12cd",
  "ownerWalletAddress": "0x1234...abcd",
  "network": "base-mainnet",
  "mintNft": true,
  "storeMode": "ipfs"
}
```

Field descriptions:

- `destinationUrl` (required): Target URL.
- `symbolSetId` (required): ID of symbol set used by LinkFlo.[file:1]
- `symbols` (required): Ordered glyphs forming the visual code.
- `codeword` (optional): User-friendly identifier.
- `scriptDirection` (optional): Rendering direction; default `"LTR"`.[file:1]
- `linkfloShortCode` (optional): LinkFlo’s short code reference.
- `ownerWalletAddress` (optional but recommended): User’s EVM address; if omitted, Inflo can use a custodial address.
- `network` (optional): Target chain key, default `"base-mainnet"`.
- `mintNft` (optional): Whether to mint an NFT; default `true`.
- `storeMode` (optional): `"ipfs"` (default), future `"arweave"` support.[web:8][web:27]

**Server-side Processing (Inflo)**

1. Validate URL, symbol set, and symbols.
2. Build `GlyphMetadata` JSON.
3. Upload metadata JSON to IPFS pinning provider and obtain CID.[web:2][web:24]
4. Construct canonical `ipfsUri = "ipfs://" + CID + "/metadata.json"`.
5. If `mintNft` is `true`, call `InfloGlyphs.mint(ownerWalletAddress, ipfsUri)` via RPC and await transaction confirmation.[web:26][web:29]
6. Store mapping `glyphId ↔ { cid, tokenId, contractAddress, network }` in Inflo’s internal DB.

**Response (Success)**

```json
{
  "glyphId": "gly_01hv5d8k4qzv3d9g2p7j0zqx9x",
  "ipfsCid": "bafybeibnsoufr2renqzsh347nrx54wcubt5lgkeivez63xvivplfwhtpym",
  "ipfsUri": "ipfs://bafybeibnsoufr2renqzsh347nrx54wcubt5lgkeivez63xvivplfwhtpym/metadata.json",
  "network": "base-mainnet",
  "nft": {
    "contractAddress": "0xInfloGlyphsContract",
    "tokenId": "1234",
    "tokenUri": "ipfs://bafybeibnsoufr2renqzsh347nrx54wcubt5lgkeivez63xvivplfwhtpym/metadata.json",
    "transactionHash": "0xabc..."
  },
  "createdAt": "2026-02-05T20:15:32Z"
}
```

LinkFlo should store only the above identifiers in its `glyphrecords` table, not the original URL or glyph symbols.[file:1][web:21]

---

### GET /glyphs/{glyphId}

Resolve a glyph by Inflo’s opaque ID.

**URL**

- `GET /glyphs/{glyphId}`

**Auth**

- API key or restricted client token if calling from frontend.

**Response (Success)**

```json
{
  "glyphId": "gly_01hv5d8k4qzv3d9g2p7j0zqx9x",
  "ipfsCid": "bafybeibn...",
  "ipfsUri": "ipfs://bafybeibn.../metadata.json",
  "metadata": {
    "version": "linkflo-glyph-1.0",
    "name": "spring-campaign-1",
    "description": "LinkFlo glyph for https://example.com/long-article",
    "external_url": "https://example.com/long-article",
    "glyph": {
      "symbolSetId": "emoji-basic",
      "symbols": ["☀️", "🌙", "⭐"],
      "codeword": "spring-campaign-1",
      "scriptDirection": "LTR"
    },
    "linkflo": {
      "shortCode": "ab12cd"
    },
    "properties": {}
  },
  "network": "base-mainnet",
  "nft": {
    "contractAddress": "0xInfloGlyphsContract",
    "tokenId": "1234",
    "tokenUri": "ipfs://bafybeibn.../metadata.json",
    "owner": "0x1234...abcd"
  }
}
```

LinkFlo’s `scan` and `generate` flows can use `metadata.external_url` for redirect and `metadata.glyph.symbols` plus `scriptDirection` for rendering.[file:1]

---

### GET /glyphs/resolve

Resolve glyphs by IPFS CID or NFT coordinates.

**URL**

- `GET /glyphs/resolve`

**Query Parameters** (one of):

- `cid=<ipfsCid>`
- `contractAddress=<addr>&tokenId=<id>&network=<network>`

**Response**

Same schema as `GET /glyphs/{glyphId}`.

---

### POST /glyphs/verify-ownership

Verify if a wallet currently owns the NFT associated with a glyph.

**URL**

- `POST /glyphs/verify-ownership`

**Request Body**

```json
{
  "glyphId": "gly_01hv5d8k4qzv3d9g2p7j0zqx9x",
  "walletAddress": "0x1234...abcd"
}
```

**Response**

```json
{
  "glyphId": "gly_01hv5d8k4qzv3d9g2p7j0zqx9x",
  "walletAddress": "0x1234...abcd",
  "isOwner": true,
  "network": "base-mainnet",
  "nft": {
    "contractAddress": "0xInfloGlyphsContract",
    "tokenId": "1234"
  }
}
```

Ownership is determined by reading `ownerOf(tokenId)` via RPC or an NFT indexing API.[web:26][web:20]

---

### POST /glyphs/burn

Burn the NFT backing a glyph and optionally mark it as tombstoned.

**URL**

- `POST /glyphs/burn`

**Request Body**

```json
{
  "glyphId": "gly_01hv5d8k4qzv3d9g2p7j0zqx9x",
  "walletAddress": "0x1234...abcd",
  "signature": "0xsignedMessage",
  "tombstone": true
}
```

Fields:

- `walletAddress`: Address attempting to burn.
- `signature`: Signature over a standardized message (e.g., EIP‑191) to prove control of the wallet.
- `tombstone`: If `true`, Inflo will mark glyph as inactive in its registry.

**Behavior**

- Inflo verifies signature and ownership via `ownerOf`.
- If valid, Inflo triggers `burn(tokenId)` via an operator pattern or requires user to send the burn transaction.
- If tombstoned, Inflo ensures `GET /glyphs/{glyphId}` includes a status flag so LinkFlo can treat it as inactive.

**Response**

```json
{
  "glyphId": "gly_01hv5d8k4qzv3d9g2p7j0zqx9x",
  "status": "burned",
  "transactionHash": "0xdeadbeef..."
}
```


---

## Smart Contract Specification

InfloGlyphs is an ERC‑721 contract deployed on Base networks.[web:26][web:29]

- Name: `InfloGlyphs`
- Symbol: `INFLO`
- Standard: ERC‑721 with metadata extension.

Example interface:

```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

contract InfloGlyphs is ERC721URIStorage, Ownable {
    uint256 private _nextTokenId;
    address public minter;

    constructor() ERC721("InfloGlyphs", "INFLO") {
        minter = msg.sender;
    }

    function setMinter(address _minter) external onlyOwner {
        minter = _minter;
    }

    function mint(address to, string memory uri) external returns (uint256) {
        require(msg.sender == minter, "Not authorized");
        uint256 tokenId = ++_nextTokenId;
        _safeMint(to, tokenId);
        _setTokenURI(tokenId, uri);
        return tokenId;
    }

    function burn(uint256 tokenId) external {
        require(
            _isApprovedOrOwner(msg.sender, tokenId),
            "Not owner nor approved"
        );
        _burn(tokenId);
    }
}
```

- `mint` is restricted to Inflo’s backend address.
- `burn` can be called by owner or approved account.

---

## IPFS Integration

Inflo integrates with IPFS via a pinning service or self-hosted node:

1. Build `GlyphMetadata` JSON.
2. `POST` JSON to pinning provider (e.g., Pinata) → receive CID.[web:2][web:24][web:22]
3. `tokenURI` and `ipfsUri` use `ipfs://<CID>/metadata.json`.
4. Provide HTTP gateway URLs for clients like `https://ipfs.inflo.xyz/ipfs/<CID>/metadata.json` while keeping native IPFS URIs canonical.[web:2][web:21]

Best practices:

- Store only non-sensitive glyph data; no secrets or PII.
- Use stable JSON fields and content-addressed URIs for verifiable data integrity.[web:2]

---

## LinkFlo Integration

LinkFlo’s existing architecture (React frontend + Express backend + Neon PostgreSQL) integrates with Inflo as follows:[file:1]

### 1. Glyph Creation (generate.tsx / POST /api/encode)

- When the user creates a glyph, LinkFlo’s backend constructs a payload and calls `POST https://api.inflo.xyz/v1/glyphs`.
- On success, LinkFlo stores only `glyphId`, `ipfsCid`, `network`, `contractAddress`, and `tokenId` in the `glyphrecords` table.[file:1]


### 2. Glyph Resolution (scan.tsx / POST /api/decode)

- When decoding a glyph, LinkFlo maps its internal short code or glyph record to `glyphId`.
- It calls `GET /glyphs/{glyphId}`, reads `metadata.external_url` for redirect and `metadata.glyph.symbols` for display.
- No glyph content is persisted in LinkFlo’s DB beyond these references.[file:1]


### 3. Ownership Actions (my-glyphs.tsx)

- For operations like “burn glyph” or “verify control”, LinkFlo calls `POST /glyphs/verify-ownership` and `POST /glyphs/burn`.
- UI uses responses to enable/disable actions and show current owner wallet.

---

## Security \& Limits

- **Auth \& Scopes**: API keys with scopes like `glyphs:write`, `glyphs:read`, `glyphs:admin`.
- **Rate Limiting**: Per-key rate limiting to prevent abuse and DoS.
- **Input Validation**: URL validation (scheme whitelist, domain checks) aligned with LinkFlo’s existing validation logic.[file:1]
- **Network Allowlist**: Only allow recognized networks (e.g., `base-mainnet`, `base-sepolia`).
- **Quotas**: Optional per-wallet or per-key quotas enforced on Inflo side (not in LinkFlo DB).

---

## Implementation Checklist

1. **Set up infrastructure**
    - Create Neon PostgreSQL DB for Inflo.
    - Choose hosting (Railway/Vercel/Replit).
    - Set up environment secrets (RPC URLs, IPFS keys, API keys).
2. **Deploy contracts**
    - Implement `InfloGlyphs` ERC‑721 using OpenZeppelin.
    - Deploy to Base testnet (Base Sepolia), then Base mainnet.[web:26][web:29]
3. **Build Inflo API**
    - Implement endpoints described above.
    - Integrate with IPFS pinning provider and RPC provider.
4. **Integrate LinkFlo**
    - Update `/api/encode` to call `POST /glyphs`.
    - Update `/api/decode` to call `GET /glyphs/{glyphId}`.
    - Extend `my-glyphs` to surface ownership actions.
5. **Testing**
    - Unit tests for API and IPFS integration.
    - End-to-end tests from LinkFlo UI through Inflo to Base testnet.
6. **Launch**
    - Monitor IPFS pinning dashboard and RPC usage.
    - Introduce per-key quotas and logging for auditability.

---

## References

- IPFS NFT Data Best Practices[web:2]
- IPFS + NFTs overview (Pinata docs)[web:24][web:22]
- ERC‑721 Standard (OpenZeppelin)[web:26]
- Base ERC‑721 Development Docs[web:29]
- Token URI and metadata concepts[web:20][web:21][web:28]
- LinkFlo Platform Overview and architecture[file:1]

---

*Document Version 1.0 | February 2026*

```
<span style="display:none">[^1]</span>

<div align="center">⁂</div>

[^1]: PLATFORM_OVERVIEW.md```

