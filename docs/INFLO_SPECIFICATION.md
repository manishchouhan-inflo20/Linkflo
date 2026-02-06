# Inflo Glyph Storage API - Technical Specification

**Version**: 2.0 (User-Paid Fees Model)
**Date**: February 6, 2026
**Purpose**: Decentralized glyph storage for the LinkFlo platform. Glyph metadata is stored on IPFS and optionally anchored as ERC-721 NFTs on Base L2, with all blockchain transaction fees paid directly by users through their own wallets.

---

## Table of Contents

- [Executive Summary](#executive-summary)
- [Architecture Overview](#architecture-overview)
- [User-Paid Fees Model](#user-paid-fees-model)
- [Product Tiers](#product-tiers)
- [External Services Required](#external-services-required)
- [Data Model](#data-model)
- [API Endpoints](#api-endpoints)
- [Smart Contract Specification](#smart-contract-specification)
- [IPFS Integration](#ipfs-integration)
- [Wallet Integration (Frontend)](#wallet-integration-frontend)
- [LinkFlo Integration](#linkflo-integration)
- [Security & Limits](#security--limits)
- [Cost Analysis](#cost-analysis)
- [Implementation Checklist](#implementation-checklist)
- [References](#references)

---

## Executive Summary

Inflo is a standalone microservice that accepts glyph payloads from LinkFlo, uploads them to IPFS as content-addressed JSON, and facilitates ERC-721 NFT minting on Base L2 for users who want on-chain ownership of their glyphs.

**Critical design principle**: Inflo never submits blockchain transactions on behalf of users. Instead, it prepares unsigned transaction data that users sign and submit through their own wallets, paying their own gas fees. This eliminates:

- Server-side private key management risk
- Operational gas cost liability
- Hot wallet top-up maintenance
- Custodial regulatory concerns

---

## Architecture Overview

```
┌──────────────────────────────────────────────────────────────────────┐
│                        LinkFlo Frontend                              │
│  React + Vite + TanStack Query + Wallet Connection (wagmi/viem)     │
│                                                                      │
│  ┌─────────────┐  ┌─────────────┐  ┌──────────────────────────┐    │
│  │  Generate    │  │  My Glyphs  │  │  Wallet Connect Modal    │    │
│  │  Page        │  │  Page       │  │  (MetaMask, Coinbase,    │    │
│  │             │  │             │  │   WalletConnect)         │    │
│  └──────┬──────┘  └──────┬──────┘  └────────────┬─────────────┘    │
│         │                │                       │                   │
└─────────┼────────────────┼───────────────────────┼───────────────────┘
          │                │                       │
          ▼                ▼                       ▼
┌──────────────────────────────────────────────────────────────────────┐
│                        LinkFlo Backend                                │
│  Express.js + Drizzle ORM + Neon PostgreSQL                         │
│                                                                      │
│  Stores only: glyphId, ipfsCid, network, contractAddress, tokenId   │
│  (NO glyph content for IPFS-backed records)                         │
└──────────────────────────┬───────────────────────────────────────────┘
                           │
                           ▼
┌──────────────────────────────────────────────────────────────────────┐
│                        Inflo API Service                             │
│  Express.js + Neon PostgreSQL                                       │
│                                                                      │
│  ┌─────────────────┐  ┌──────────────────┐  ┌───────────────────┐  │
│  │ IPFS Pinning    │  │ Transaction      │  │ Chain Monitoring  │  │
│  │ (Upload JSON,   │  │ Preparation      │  │ (Confirm mints,   │  │
│  │  manage CIDs)   │  │ (Build unsigned  │  │  burns, record    │  │
│  │                 │  │  tx for user)    │  │  tokenIds)        │  │
│  └────────┬────────┘  └────────┬─────────┘  └────────┬──────────┘  │
│           │                    │                      │             │
└───────────┼────────────────────┼──────────────────────┼─────────────┘
            │                    │                      │
            ▼                    ▼                      ▼
┌────────────────┐    ┌──────────────────┐    ┌──────────────────┐
│  IPFS Network  │    │  Base L2 Chain   │    │  Base L2 Chain   │
│  (via Pinata)  │    │  (Contract)      │    │  (Event Logs)    │
└────────────────┘    └──────────────────┘    └──────────────────┘
```

### Request Flow: Glyph Creation with NFT

```
User clicks "Create Glyph"
        │
        ▼
LinkFlo Frontend ──POST /api/encode──► LinkFlo Backend
        │                                    │
        │                          POST /v1/glyphs ──► Inflo API
        │                                    │              │
        │                                    │         Upload JSON to IPFS
        │                                    │         Build unsigned mint tx
        │                                    │              │
        │                                    │◄─── Return { ipfsCid, mintTx }
        │                                    │
        │◄─── Return { glyphId, ipfsCid, mintTransaction }
        │
        ▼
LinkFlo Frontend shows "Mint as NFT?" prompt
        │
    User clicks "Mint"
        │
        ▼
Wallet popup opens (MetaMask / Coinbase / WalletConnect)
        │
    User reviews gas fee (~$0.01-0.05)
    User clicks "Confirm"
        │
        ▼
Transaction submitted to Base L2 by user's wallet
        │
        ▼
LinkFlo Frontend ──POST /api/confirm-mint──► LinkFlo Backend
        │                                         │
        │                              POST /v1/glyphs/confirm-mint ──► Inflo API
        │                                         │                        │
        │                                         │                   Wait for tx receipt
        │                                         │                   Extract tokenId
        │                                         │                   Record in DB
        │                                         │                        │
        │                                         │◄──── Return { tokenId, confirmed }
        │                                         │
        │                              Store tokenId in glyphRecords
        │                                         │
        │◄──── Return success
        │
        ▼
UI shows "Glyph minted as NFT #1234 on Base"
```

---

## User-Paid Fees Model

### Design Principles

1. **Inflo never holds private keys**: No server-side wallet, no custodial risk
2. **Users sign their own transactions**: Full transparency of gas costs
3. **IPFS storage is platform-paid**: Small cost absorbed by Inflo (pennies per glyph)
4. **NFT minting is optional**: Users choose whether to anchor on-chain
5. **Prepared transactions**: Inflo builds the transaction data; user's wallet submits it

### Transaction Lifecycle

```
┌─────────────────────────────────────────────────────────┐
│                    INFLO's Responsibility                │
│                                                         │
│  1. Validate glyph data                                │
│  2. Upload metadata JSON to IPFS                       │
│  3. Build unsigned transaction calldata                 │
│     - Encode mint(to, tokenURI) or burn(tokenId)       │
│     - Include contract address, chain ID, gas estimate  │
│  4. Return prepared transaction to LinkFlo              │
│  5. Monitor chain for confirmation after user submits   │
│  6. Record tokenId and ownership in internal DB         │
│                                                         │
└─────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────┐
│                    USER's Responsibility                  │
│                                                         │
│  1. Connect wallet (MetaMask, Coinbase, WalletConnect)  │
│  2. Review the prepared transaction in their wallet     │
│  3. Approve and pay gas fee (shown in wallet UI)        │
│  4. Wait for confirmation                               │
│                                                         │
└─────────────────────────────────────────────────────────┘
```

### What the User Sees

```
┌──────────────────────────────────────────┐
│  Your glyph has been created!            │
│                                          │
│  ☀️ 🌙 ⭐                                │
│  Stored on IPFS: bafybei...              │
│                                          │
│  ┌────────────────────────────────────┐  │
│  │  Mint as NFT on Base              │  │
│  │                                    │  │
│  │  Estimated gas: ~$0.02            │  │
│  │  Network: Base (Ethereum L2)      │  │
│  │                                    │  │
│  │  [ Connect Wallet ]               │  │
│  │  [ Skip - Keep IPFS Only ]        │  │
│  └────────────────────────────────────┘  │
│                                          │
└──────────────────────────────────────────┘
```

---

## Product Tiers

### Free Tier (No Wallet Required)

| Feature | Details |
|---------|---------|
| URL shortening | Stored in LinkFlo's PostgreSQL database |
| Glyph generation | All 33+ symbol sets available |
| Secret messaging | Full E2E encryption support |
| Scanner | Full glyph decode support |
| Storage | LinkFlo database only |

### VIP Tier (Wallet Required)

| Feature | Details |
|---------|---------|
| Everything in Free | All standard features |
| IPFS storage | Glyph metadata pinned to IPFS (platform-paid) |
| NFT minting | ERC-721 on Base L2 (user pays ~$0.01-0.05 gas) |
| On-chain ownership | Verifiable via ownerOf() |
| NFT transfer | Send glyph ownership to another wallet |
| NFT burning | Permanently destroy glyph on-chain (user pays gas) |
| Ownership proof | Cryptographic verification of glyph ownership |
| Portability | Glyph data lives on IPFS, independent of LinkFlo |

### Why This Split Works

- **Free users** get the full LinkFlo experience with zero friction
- **VIP users** opt into decentralized storage and on-chain ownership
- **No cost to platform** for blockchain operations since users pay their own gas
- **IPFS pinning cost** is minimal (~$5-10/month for thousands of glyphs) and is the only infrastructure cost Inflo absorbs

---

## External Services Required

| Service | Purpose | Provider | Who Pays | Cost |
|---------|---------|----------|----------|------|
| IPFS Pinning | Store glyph metadata JSON | Pinata | Platform | ~$5-20/month |
| Blockchain RPC | Read chain state, estimate gas | Alchemy or Infura | Platform | Free tier covers early usage |
| NFT Minting Gas | Submit mint transactions | Base L2 | User | ~$0.01-0.05 per mint |
| NFT Burning Gas | Submit burn transactions | Base L2 | User | ~$0.01-0.03 per burn |
| Hosting | Inflo API server | Replit Deployments | Platform | ~$5-20/month |
| Database | Inflo internal mapping store | Neon PostgreSQL | Platform | Free tier / ~$5/month |
| Contract Deploy | One-time deployment | Base L2 | Platform (one-time) | ~$0.50-2.00 |

### Platform Monthly Cost Estimate

| Scale | IPFS | RPC | Hosting | DB | Total |
|-------|------|-----|---------|-----|-------|
| Early (< 1k glyphs/mo) | $5 | Free | $7 | Free | ~$12/month |
| Growth (1k-10k glyphs/mo) | $15 | Free | $15 | $5 | ~$35/month |
| Scale (10k+ glyphs/mo) | $40 | $49 | $25 | $19 | ~$133/month |

All blockchain gas costs are borne by users. Platform costs are purely infrastructure.

---

## Data Model

### GlyphMetadata (IPFS JSON)

Stored as content-addressed JSON on IPFS. This is the canonical representation of a glyph.

```json
{
  "version": "linkflo-glyph-1.0",
  "name": "spring-campaign-1",
  "description": "LinkFlo glyph for https://example.com/long-article",
  "external_url": "https://example.com/long-article",
  "image": "https://api.inflo.xyz/v1/glyphs/gly_01hv.../render.svg",
  "glyph": {
    "symbolSetId": "emoji-basic",
    "symbols": ["☀️", "🌙", "⭐"],
    "codeword": "spring-campaign-1",
    "scriptDirection": "LTR"
  },
  "linkflo": {
    "shortCode": "ab12cd",
    "createdByUserId": "hashed-user-id"
  },
  "properties": {
    "campaign": "spring-2026",
    "tags": ["marketing", "emoji"],
    "custom": {}
  }
}
```

Field descriptions:

| Field | Type | Description |
|-------|------|-------------|
| `version` | string | Schema version for forward compatibility |
| `name` | string | Human-readable glyph name or codeword |
| `description` | string | Short description |
| `external_url` | string | Destination URL the glyph resolves to |
| `image` | string | Optional rendered SVG URL for NFT marketplace display |
| `glyph.symbolSetId` | string | Symbol set identifier from LinkFlo |
| `glyph.symbols` | string[] | Ordered list of glyph characters |
| `glyph.codeword` | string | Optional codeword |
| `glyph.scriptDirection` | string | `"LTR"`, `"RTL"`, or `"VERTICAL"` |
| `linkflo.shortCode` | string | LinkFlo's short code for redirection |
| `linkflo.createdByUserId` | string | Hashed user ID (no PII) |
| `properties` | object | Extensible custom metadata |

### ERC-721 NFT

Single `InfloGlyphs` contract deployed per network.

| Property | Value |
|----------|-------|
| Name | `InfloGlyphs` |
| Symbol | `INFLO` |
| Standard | ERC-721 with URI Storage |
| Chain | Base L2 (mainnet and sepolia testnet) |
| `tokenURI` | `ipfs://<CID>/metadata.json` |

### Inflo Internal Database

Inflo maintains a lightweight mapping database (Neon PostgreSQL):

**glyphs table:**

| Column | Type | Description |
|--------|------|-------------|
| `glyph_id` | varchar PK | Opaque ID (e.g., `gly_01hv...`) |
| `ipfs_cid` | varchar | Content identifier from IPFS |
| `network` | varchar | Chain key (e.g., `base-mainnet`) |
| `contract_address` | varchar | InfloGlyphs contract address |
| `token_id` | integer | NFT token ID (null if not minted) |
| `owner_wallet` | varchar | Current owner wallet address |
| `status` | varchar | `active`, `pending_mint`, `burned` |
| `linkflo_short_code` | varchar | LinkFlo short code reference |
| `created_at` | timestamp | Creation timestamp |
| `minted_at` | timestamp | Mint confirmation timestamp |

**pending_transactions table:**

| Column | Type | Description |
|--------|------|-------------|
| `id` | serial PK | Auto-increment ID |
| `glyph_id` | varchar FK | Reference to glyphs table |
| `tx_hash` | varchar | Transaction hash submitted by user |
| `tx_type` | varchar | `mint` or `burn` |
| `status` | varchar | `pending`, `confirmed`, `failed` |
| `submitted_at` | timestamp | When user submitted tx |
| `confirmed_at` | timestamp | When chain confirmed tx |

---

## API Endpoints

Base URL: `https://api.inflo.xyz/v1`

All endpoints use JSON over HTTPS. Server-to-server calls authenticated via `Authorization: Bearer <API_KEY>`.

---

### POST /glyphs

Create a new decentralized glyph. Uploads metadata to IPFS and optionally prepares an unsigned mint transaction.

**Request Body:**

```json
{
  "destinationUrl": "https://example.com/long-article",
  "symbolSetId": "emoji-basic",
  "symbols": ["☀️", "🌙", "⭐"],
  "codeword": "spring-campaign-1",
  "scriptDirection": "LTR",
  "linkfloShortCode": "ab12cd",
  "createdByUserId": "hashed-user-id",
  "ownerWalletAddress": "0x1234...abcd",
  "network": "base-mainnet",
  "prepareMint": true
}
```

| Field | Required | Description |
|-------|----------|-------------|
| `destinationUrl` | Yes | Target URL |
| `symbolSetId` | Yes | Symbol set ID from LinkFlo |
| `symbols` | Yes | Ordered glyph characters |
| `codeword` | No | User-friendly identifier |
| `scriptDirection` | No | Default `"LTR"` |
| `linkfloShortCode` | No | LinkFlo's short code |
| `createdByUserId` | No | Hashed user ID |
| `ownerWalletAddress` | No | User's EVM wallet address (required if `prepareMint: true`) |
| `network` | No | Target chain, default `"base-mainnet"` |
| `prepareMint` | No | Whether to prepare unsigned mint tx, default `false` |

**Server-side Processing:**

1. Validate URL, symbol set, and symbols
2. Build `GlyphMetadata` JSON
3. Upload to IPFS pinning provider, obtain CID
4. Generate `glyphId`
5. If `prepareMint: true`:
   - Encode `mint(ownerWalletAddress, ipfsUri)` calldata
   - Estimate gas on target network
   - Return unsigned transaction data
6. Store mapping in Inflo's internal DB with status `pending_mint` or `active`

**Response (with mint preparation):**

```json
{
  "glyphId": "gly_01hv5d8k4qzv3d9g2p7j0zqx9x",
  "ipfsCid": "bafybeibnsoufr2renqzsh347nrx54wcubt5lgkeivez63xvivplfwhtpym",
  "ipfsUri": "ipfs://bafybeibn.../metadata.json",
  "ipfsGatewayUrl": "https://gateway.pinata.cloud/ipfs/bafybeibn.../metadata.json",
  "status": "pending_mint",
  "mintTransaction": {
    "to": "0xInfloGlyphsContractAddress",
    "data": "0x40c10f19000000000000000000...",
    "chainId": 8453,
    "gasEstimate": "85000",
    "network": "base-mainnet",
    "description": "Mint InfloGlyphs NFT"
  },
  "createdAt": "2026-02-06T15:30:00Z"
}
```

**Response (IPFS only, no mint):**

```json
{
  "glyphId": "gly_01hv5d8k4qzv3d9g2p7j0zqx9x",
  "ipfsCid": "bafybeibnsoufr2renqzsh347nrx54wcubt5lgkeivez63xvivplfwhtpym",
  "ipfsUri": "ipfs://bafybeibn.../metadata.json",
  "ipfsGatewayUrl": "https://gateway.pinata.cloud/ipfs/bafybeibn.../metadata.json",
  "status": "active",
  "mintTransaction": null,
  "createdAt": "2026-02-06T15:30:00Z"
}
```

---

### POST /glyphs/confirm-mint

Called after the user submits the mint transaction through their wallet. Inflo monitors the chain for confirmation and records the resulting tokenId.

**Request Body:**

```json
{
  "glyphId": "gly_01hv5d8k4qzv3d9g2p7j0zqx9x",
  "transactionHash": "0xabc123...",
  "network": "base-mainnet"
}
```

**Server-side Processing:**

1. Look up glyph by `glyphId`, verify status is `pending_mint`
2. Query RPC for transaction receipt using `transactionHash`
3. If not yet mined, poll or return `pending` status
4. Once confirmed:
   - Parse `Transfer` event log to extract `tokenId`
   - Update glyph record: set `tokenId`, `status: active`, `minted_at`
   - Record in `pending_transactions` as `confirmed`
5. If transaction failed/reverted:
   - Update status to `active` (IPFS-only, no NFT)
   - Record in `pending_transactions` as `failed`

**Response (confirmed):**

```json
{
  "glyphId": "gly_01hv5d8k4qzv3d9g2p7j0zqx9x",
  "status": "confirmed",
  "nft": {
    "contractAddress": "0xInfloGlyphsContractAddress",
    "tokenId": "1234",
    "tokenUri": "ipfs://bafybeibn.../metadata.json",
    "owner": "0x1234...abcd",
    "transactionHash": "0xabc123...",
    "blockNumber": 12345678
  }
}
```

**Response (still pending):**

```json
{
  "glyphId": "gly_01hv5d8k4qzv3d9g2p7j0zqx9x",
  "status": "pending",
  "message": "Transaction not yet confirmed. Try again in a few seconds."
}
```

---

### GET /glyphs/{glyphId}

Retrieve full glyph data including IPFS metadata and NFT status.

**Response:**

```json
{
  "glyphId": "gly_01hv5d8k4qzv3d9g2p7j0zqx9x",
  "ipfsCid": "bafybeibn...",
  "ipfsUri": "ipfs://bafybeibn.../metadata.json",
  "ipfsGatewayUrl": "https://gateway.pinata.cloud/ipfs/bafybeibn.../metadata.json",
  "status": "active",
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
  "nft": {
    "contractAddress": "0xInfloGlyphsContractAddress",
    "tokenId": "1234",
    "tokenUri": "ipfs://bafybeibn.../metadata.json",
    "owner": "0x1234...abcd",
    "network": "base-mainnet"
  }
}
```

If the glyph has no NFT (IPFS-only), the `nft` field is `null`.

---

### GET /glyphs/resolve

Resolve a glyph by IPFS CID or NFT coordinates.

**Query Parameters** (one set required):

| Parameter | Description |
|-----------|-------------|
| `cid` | IPFS content identifier |
| `contractAddress` + `tokenId` + `network` | NFT coordinates |

**Response:** Same schema as `GET /glyphs/{glyphId}`.

---

### POST /glyphs/verify-ownership

Check if a wallet address currently owns the NFT for a glyph.

**Request Body:**

```json
{
  "glyphId": "gly_01hv5d8k4qzv3d9g2p7j0zqx9x",
  "walletAddress": "0x1234...abcd"
}
```

**Server-side Processing:**

1. Look up glyph's `contractAddress` and `tokenId`
2. Call `ownerOf(tokenId)` on-chain via RPC
3. Compare returned address with `walletAddress`

**Response:**

```json
{
  "glyphId": "gly_01hv5d8k4qzv3d9g2p7j0zqx9x",
  "walletAddress": "0x1234...abcd",
  "isOwner": true,
  "network": "base-mainnet",
  "nft": {
    "contractAddress": "0xInfloGlyphsContractAddress",
    "tokenId": "1234",
    "currentOwner": "0x1234...abcd"
  }
}
```

---

### POST /glyphs/prepare-burn

Prepare an unsigned burn transaction for the glyph owner. The user submits this through their wallet.

**Request Body:**

```json
{
  "glyphId": "gly_01hv5d8k4qzv3d9g2p7j0zqx9x",
  "walletAddress": "0x1234...abcd"
}
```

**Server-side Processing:**

1. Verify glyph exists and has an active NFT
2. Verify `walletAddress` is current owner via `ownerOf(tokenId)`
3. Encode `burn(tokenId)` calldata
4. Estimate gas

**Response:**

```json
{
  "glyphId": "gly_01hv5d8k4qzv3d9g2p7j0zqx9x",
  "burnTransaction": {
    "to": "0xInfloGlyphsContractAddress",
    "data": "0x42966c68000000000000...",
    "chainId": 8453,
    "gasEstimate": "45000",
    "network": "base-mainnet",
    "description": "Burn InfloGlyphs NFT #1234"
  }
}
```

---

### POST /glyphs/confirm-burn

Called after user submits the burn transaction.

**Request Body:**

```json
{
  "glyphId": "gly_01hv5d8k4qzv3d9g2p7j0zqx9x",
  "transactionHash": "0xdeadbeef...",
  "network": "base-mainnet",
  "tombstone": true
}
```

| Field | Description |
|-------|-------------|
| `tombstone` | If `true`, mark glyph as permanently inactive. If `false`, glyph reverts to IPFS-only status. |

**Response:**

```json
{
  "glyphId": "gly_01hv5d8k4qzv3d9g2p7j0zqx9x",
  "status": "burned",
  "transactionHash": "0xdeadbeef...",
  "tombstoned": true
}
```

---

### GET /glyphs/by-wallet/{walletAddress}

List all glyphs owned by a wallet address.

**Query Parameters:**

| Parameter | Default | Description |
|-----------|---------|-------------|
| `network` | `base-mainnet` | Target network |
| `page` | `1` | Pagination page |
| `limit` | `20` | Results per page (max 100) |

**Response:**

```json
{
  "wallet": "0x1234...abcd",
  "network": "base-mainnet",
  "total": 15,
  "page": 1,
  "limit": 20,
  "glyphs": [
    {
      "glyphId": "gly_01hv...",
      "ipfsCid": "bafybeibn...",
      "tokenId": "1234",
      "name": "spring-campaign-1",
      "symbols": ["☀️", "🌙", "⭐"],
      "status": "active",
      "mintedAt": "2026-02-06T15:30:00Z"
    }
  ]
}
```

---

## Smart Contract Specification

### InfloGlyphs.sol

An ERC-721 contract with open minting (no server-side minter restriction) so users can mint directly from their wallets.

```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/Counters.sol";

contract InfloGlyphs is ERC721URIStorage, Ownable {
    using Counters for Counters.Counter;
    Counters.Counter private _tokenIds;

    // Optional: restrict minting to verified callers
    mapping(address => bool) public approvedMinters;
    bool public openMinting = false;

    // Events for indexing
    event GlyphMinted(
        uint256 indexed tokenId,
        address indexed owner,
        string tokenURI
    );
    event GlyphBurned(
        uint256 indexed tokenId,
        address indexed previousOwner
    );

    constructor() ERC721("InfloGlyphs", "INFLO") Ownable(msg.sender) {}

    // Owner can toggle open minting
    function setOpenMinting(bool _open) external onlyOwner {
        openMinting = _open;
    }

    // Owner can approve specific minter addresses
    function setApprovedMinter(address _minter, bool _approved)
        external onlyOwner
    {
        approvedMinters[_minter] = _approved;
    }

    // Mint a new glyph NFT
    // In user-paid model, users call this directly
    function mint(address to, string memory uri)
        external returns (uint256)
    {
        require(
            openMinting ||
            approvedMinters[msg.sender] ||
            msg.sender == owner(),
            "Not authorized to mint"
        );

        _tokenIds.increment();
        uint256 tokenId = _tokenIds.current();

        _safeMint(to, tokenId);
        _setTokenURI(tokenId, uri);

        emit GlyphMinted(tokenId, to, uri);
        return tokenId;
    }

    // Burn a glyph NFT (only owner or approved)
    function burn(uint256 tokenId) external {
        require(
            ownerOf(tokenId) == msg.sender ||
            getApproved(tokenId) == msg.sender ||
            isApprovedForAll(ownerOf(tokenId), msg.sender),
            "Not owner nor approved"
        );

        address previousOwner = ownerOf(tokenId);
        _burn(tokenId);

        emit GlyphBurned(tokenId, previousOwner);
    }

    // Get total minted count
    function totalMinted() external view returns (uint256) {
        return _tokenIds.current();
    }
}
```

**Key Design Decisions for User-Paid Model:**

1. **Open minting with controls**: `openMinting` flag allows anyone to mint, or restrict to approved addresses
2. **No server wallet needed**: Users call `mint()` directly from their wallet
3. **User-initiated burns**: Only token owner can burn
4. **Events for indexing**: `GlyphMinted` and `GlyphBurned` events enable Inflo to track state changes

**Deployment Plan:**

1. Deploy to Base Sepolia (testnet) for integration testing
2. Run full test suite with test wallets
3. Deploy to Base mainnet (one-time cost ~$0.50-2.00)
4. Set `openMinting = true` or add Inflo-approved minter addresses

---

## IPFS Integration

### Pinning Provider: Pinata

Inflo uses Pinata's API for IPFS pinning:

```
POST https://api.pinata.cloud/pinning/pinJSONToIPFS
Authorization: Bearer <PINATA_JWT>

{
  "pinataContent": { ... GlyphMetadata JSON ... },
  "pinataMetadata": {
    "name": "linkflo-glyph-gly_01hv..."
  },
  "pinataOptions": {
    "cidVersion": 1
  }
}
```

**Response provides CID** which becomes the permanent content address.

### Gateway Access

- Canonical URI: `ipfs://<CID>/metadata.json`
- HTTP gateway: `https://gateway.pinata.cloud/ipfs/<CID>/metadata.json`
- Inflo proxy: `https://api.inflo.xyz/v1/ipfs/<CID>` (optional caching layer)

### Best Practices

- Store only non-sensitive data (no PII, no secrets)
- Use CIDv1 for forward compatibility
- Pin with multiple providers for redundancy (future enhancement)
- Content is immutable once pinned: updates create new CIDs

---

## Wallet Integration (Frontend)

### Library Stack

LinkFlo's frontend adds wallet connection support using:

| Library | Purpose |
|---------|---------|
| `wagmi` | React hooks for Ethereum (connect, sign, send tx) |
| `viem` | TypeScript Ethereum client (replaces ethers.js) |
| `@rainbow-me/rainbowkit` or `@web3modal/react` | Pre-built wallet connection UI |

### Supported Wallets

- MetaMask (browser extension + mobile)
- Coinbase Wallet (extension + mobile)
- WalletConnect v2 (any compatible mobile wallet)
- Rainbow Wallet
- Brave Wallet

### User Experience Flow

```
1. User creates glyph normally via LinkFlo
2. After glyph creation, optional "Anchor on Blockchain" card appears
3. User clicks "Connect Wallet"
4. Wallet selection modal opens (MetaMask, Coinbase, etc.)
5. User approves connection
6. "Mint as NFT" button becomes active
7. User clicks "Mint" → wallet popup shows gas estimate
8. User confirms in wallet → transaction submitted
9. LinkFlo shows "Confirming..." with progress indicator
10. Once confirmed → "Minted as NFT #1234 on Base"
```

### Wallet State Management

```
Connected State:
  - Show wallet address (truncated) in UI
  - Enable mint/burn/verify actions
  - Show Base L2 balance

Disconnected State:
  - Show "Connect Wallet" button
  - Disable NFT-related actions
  - IPFS-only features still available
```

---

## LinkFlo Integration

### Modified Tables in LinkFlo

The `glyphRecords` table gains optional Inflo reference columns:

| New Column | Type | Description |
|------------|------|-------------|
| `inflo_glyph_id` | varchar | Inflo's opaque glyph ID |
| `ipfs_cid` | varchar | IPFS content identifier |
| `nft_contract_address` | varchar | InfloGlyphs contract address |
| `nft_token_id` | integer | NFT token ID |
| `nft_network` | varchar | Chain key |
| `nft_owner_wallet` | varchar | Current NFT owner |
| `storage_mode` | varchar | `"local"`, `"ipfs"`, or `"nft"` |

All new columns are nullable. Existing glyphs remain `storage_mode: "local"` and function exactly as before.

### Modified LinkFlo Endpoints

**POST /api/encode** (updated):

```
1. Validate and encode URL as before
2. If user has wallet connected and opts for IPFS/NFT:
   a. Call Inflo POST /v1/glyphs with prepareMint: true
   b. Store Inflo references in glyphRecords
   c. Return mintTransaction to frontend
3. If standard mode:
   a. Store in LinkFlo DB as before (no Inflo call)
```

**POST /api/confirm-mint** (new):

```
1. Receive transactionHash from frontend
2. Forward to Inflo POST /v1/glyphs/confirm-mint
3. Update glyphRecords with tokenId and status
```

**POST /api/decode** (updated):

```
1. If glyph has storage_mode "ipfs" or "nft":
   a. Call Inflo GET /v1/glyphs/{glyphId}
   b. Use metadata.external_url for redirect
   c. Use metadata.glyph.symbols for display
2. If storage_mode "local":
   a. Use existing LinkFlo DB lookup (unchanged)
```

### My Glyphs Page Updates

The My Glyphs page (`/my-glyphs`) gains new capabilities for VIP users:

- **Storage badge**: Shows "Local", "IPFS", or "NFT" per glyph
- **Wallet section**: Connect/disconnect wallet
- **NFT actions**: Mint, verify ownership, burn
- **IPFS link**: Direct link to IPFS gateway for each glyph

---

## Security & Limits

### Authentication

| Context | Method |
|---------|--------|
| LinkFlo → Inflo (server-to-server) | `Authorization: Bearer <API_KEY>` |
| User → LinkFlo (existing) | Replit Auth (OpenID Connect) |
| User → Base L2 (blockchain) | Wallet signature (no auth needed, user pays gas) |

### API Key Scopes

| Scope | Permissions |
|-------|-------------|
| `glyphs:write` | Create glyphs, confirm mints/burns |
| `glyphs:read` | Read glyph data, verify ownership |
| `glyphs:admin` | Manage contract settings, view all glyphs |

### Rate Limiting

| Endpoint | Limit |
|----------|-------|
| POST /glyphs | 60/minute per API key |
| GET /glyphs/* | 300/minute per API key |
| POST /confirm-* | 120/minute per API key |

### Input Validation

- URL validation aligned with LinkFlo's existing security (scheme whitelist, domain checks)
- Symbol set validation against known IDs
- Wallet address format validation (EVM checksummed)
- Network allowlist: `base-mainnet`, `base-sepolia` only

### Transaction Security

Since users submit transactions directly:

- **No replay risk**: Each transaction is signed for specific chain + nonce
- **No front-running risk**: Mint target is the user's own address
- **No custodial risk**: Inflo never holds funds or private keys
- **Transparent costs**: User sees exact gas fee in their wallet before confirming

---

## Cost Analysis

### Per-Glyph Costs

| Action | Who Pays | Cost |
|--------|----------|------|
| URL validation + encoding | Platform | Negligible (CPU) |
| IPFS metadata upload | Platform | ~$0.001 per glyph |
| IPFS pinning (ongoing) | Platform | ~$0.0001/month per glyph |
| NFT minting gas | User | ~$0.01-0.05 (Base L2) |
| NFT burning gas | User | ~$0.01-0.03 (Base L2) |
| Ownership verification | Platform | Negligible (RPC read) |

### Break-Even Analysis

With platform costs ~$12-35/month and IPFS costs at ~$0.001/glyph:

- **12,000-35,000 IPFS glyphs/month** before meaningful cost increase
- **Zero blockchain cost** regardless of volume (user-paid)
- Revenue opportunities: premium features, custom contracts, bulk API access

---

## Implementation Checklist

### Phase 1: Foundation (Week 1-2)

- [ ] Set up Inflo project (Express + PostgreSQL on Replit)
- [ ] Create Inflo database schema (glyphs, pending_transactions)
- [ ] Implement Pinata IPFS integration
- [ ] Build POST /glyphs endpoint (IPFS-only mode)
- [ ] Build GET /glyphs/{glyphId} endpoint
- [ ] Build GET /glyphs/resolve endpoint
- [ ] API key authentication middleware
- [ ] Rate limiting

### Phase 2: Smart Contract (Week 2-3)

- [ ] Write InfloGlyphs.sol ERC-721 contract
- [ ] Unit test with Hardhat/Foundry
- [ ] Deploy to Base Sepolia testnet
- [ ] Implement mint transaction preparation
- [ ] Implement POST /glyphs/confirm-mint
- [ ] Implement ownership verification
- [ ] Implement burn preparation + confirmation
- [ ] Deploy to Base mainnet

### Phase 3: LinkFlo Integration (Week 3-4)

- [ ] Add wallet connection libraries (wagmi, viem, RainbowKit)
- [ ] Build wallet connect UI component
- [ ] Update glyphRecords schema with Inflo columns
- [ ] Modify POST /api/encode for IPFS/NFT flow
- [ ] Add POST /api/confirm-mint endpoint
- [ ] Update decode flow for IPFS-backed glyphs
- [ ] Update My Glyphs page with NFT actions
- [ ] Update Generate page with "Anchor on Blockchain" option

### Phase 4: Polish & Launch (Week 4-5)

- [ ] End-to-end testing (LinkFlo → Inflo → IPFS → Base)
- [ ] Error handling and retry logic
- [ ] Transaction status polling and websocket updates
- [ ] Documentation for VIP users
- [ ] Monitoring dashboards for IPFS and chain operations
- [ ] Launch on testnet for beta users
- [ ] Mainnet launch

---

## References

- [IPFS NFT Data Best Practices](https://docs.ipfs.tech/how-to/best-practices-for-nft-data/)
- [Pinata IPFS Pinning API](https://docs.pinata.cloud/)
- [OpenZeppelin ERC-721](https://docs.openzeppelin.com/contracts/5.x/erc721)
- [Base L2 Developer Docs](https://docs.base.org/)
- [wagmi React Hooks for Ethereum](https://wagmi.sh/)
- [viem TypeScript Ethereum Client](https://viem.sh/)
- [RainbowKit Wallet Connection](https://www.rainbowkit.com/)
- [LinkFlo Platform Overview](./PLATFORM_OVERVIEW.md)

---

*Document Version 2.0 (User-Paid Fees Model) | February 2026*
