// Client-side encryption utilities using Web Crypto API

export interface EncryptedPayload {
  ciphertext: string;
  wrappedKey: string;
  iv: string;
  accessMode: "public" | "designated" | "individual";
  recipients?: JsonWebKey[];
  publicKey?: JsonWebKey;
}

export interface KeyPair {
  publicKey: CryptoKey;
  privateKey: CryptoKey;
  publicKeyJwk: JsonWebKey;
}

// Generate RSA-OAEP key pair for encryption
export async function generateKeyPair(): Promise<KeyPair> {
  const keyPair = await crypto.subtle.generateKey(
    {
      name: "RSA-OAEP",
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: "SHA-256",
    },
    true,
    ["encrypt", "decrypt"]
  );

  const publicKeyJwk = await crypto.subtle.exportKey("jwk", keyPair.publicKey);

  return {
    publicKey: keyPair.publicKey,
    privateKey: keyPair.privateKey,
    publicKeyJwk,
  };
}

// Import a public key from JWK format
export async function importPublicKey(jwk: JsonWebKey): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "jwk",
    jwk,
    {
      name: "RSA-OAEP",
      hash: "SHA-256",
    },
    true,
    ["encrypt"]
  );
}

// Import a private key from JWK format
export async function importPrivateKey(jwk: JsonWebKey): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "jwk",
    jwk,
    {
      name: "RSA-OAEP",
      hash: "SHA-256",
    },
    true,
    ["decrypt"]
  );
}

// Encrypt a message using hybrid encryption (AES-256-GCM + RSA-OAEP)
export async function encryptMessage(
  message: string,
  recipientPublicKey?: CryptoKey
): Promise<EncryptedPayload> {
  // Generate ephemeral AES key
  const aesKey = await crypto.subtle.generateKey(
    { name: "AES-GCM", length: 256 },
    true,
    ["encrypt", "decrypt"]
  );

  // Generate random IV
  const iv = crypto.getRandomValues(new Uint8Array(12));

  // Encrypt the message with AES-GCM
  const encoder = new TextEncoder();
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    aesKey,
    encoder.encode(message)
  );

  // Export AES key for wrapping
  const rawAesKey = await crypto.subtle.exportKey("raw", aesKey);

  let wrappedKey: ArrayBuffer;
  let publicKeyJwk: JsonWebKey | undefined;

  if (recipientPublicKey) {
    // Wrap AES key with recipient's public key
    wrappedKey = await crypto.subtle.encrypt(
      { name: "RSA-OAEP" },
      recipientPublicKey,
      rawAesKey
    );
  } else {
    // For public mode, generate an ephemeral key pair
    const ephemeralKeyPair = await generateKeyPair();
    publicKeyJwk = ephemeralKeyPair.publicKeyJwk;
    
    // Wrap with ephemeral public key (anyone can decrypt with included private info)
    wrappedKey = await crypto.subtle.encrypt(
      { name: "RSA-OAEP" },
      ephemeralKeyPair.publicKey,
      rawAesKey
    );
    
    // For public mode, include the private key in the wrapped key (base64 encoded)
    const privateKeyJwk = await crypto.subtle.exportKey("jwk", ephemeralKeyPair.privateKey);
    publicKeyJwk = { ...publicKeyJwk, ...privateKeyJwk };
  }

  return {
    ciphertext: arrayBufferToBase64(ciphertext),
    wrappedKey: arrayBufferToBase64(wrappedKey),
    iv: arrayBufferToBase64(iv),
    accessMode: recipientPublicKey ? "individual" : "public",
    publicKey: publicKeyJwk,
  };
}

// Decrypt a message
export async function decryptMessage(
  payload: EncryptedPayload,
  privateKey?: CryptoKey
): Promise<string> {
  let decryptionKey: CryptoKey;

  if (privateKey) {
    decryptionKey = privateKey;
  } else if (payload.publicKey && payload.accessMode === "public") {
    // For public mode, the private key is embedded
    decryptionKey = await importPrivateKey(payload.publicKey);
  } else {
    throw new Error("Private key required for decryption");
  }

  // Unwrap the AES key
  const wrappedKeyBuffer = base64ToArrayBuffer(payload.wrappedKey);
  const rawAesKey = await crypto.subtle.decrypt(
    { name: "RSA-OAEP" },
    decryptionKey,
    wrappedKeyBuffer
  );

  // Import the AES key
  const aesKey = await crypto.subtle.importKey(
    "raw",
    rawAesKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["decrypt"]
  );

  // Decrypt the ciphertext
  const iv = base64ToArrayBuffer(payload.iv);
  const ciphertext = base64ToArrayBuffer(payload.ciphertext);
  
  const decrypted = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: new Uint8Array(iv) },
    aesKey,
    ciphertext
  );

  const decoder = new TextDecoder();
  return decoder.decode(decrypted);
}

// Utility functions for base64 encoding/decoding
export function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

// Store keys in localStorage
const KEYS_STORAGE_KEY = "linkflo_keypairs";

export interface StoredKeyPair {
  id: string;
  label: string;
  publicKeyJwk: JsonWebKey;
  privateKeyJwk: JsonWebKey;
  createdAt: string;
}

export function getStoredKeyPairs(): StoredKeyPair[] {
  const stored = localStorage.getItem(KEYS_STORAGE_KEY);
  if (!stored) return [];
  try {
    return JSON.parse(stored);
  } catch {
    return [];
  }
}

export function saveKeyPair(keyPair: StoredKeyPair): void {
  const existing = getStoredKeyPairs();
  existing.push(keyPair);
  localStorage.setItem(KEYS_STORAGE_KEY, JSON.stringify(existing));
}

export function deleteStoredKeyPair(id: string): void {
  const existing = getStoredKeyPairs();
  const filtered = existing.filter((kp) => kp.id !== id);
  localStorage.setItem(KEYS_STORAGE_KEY, JSON.stringify(filtered));
}

export async function generateAndStoreKeyPair(label: string): Promise<StoredKeyPair> {
  const keyPair = await generateKeyPair();
  const privateKeyJwk = await crypto.subtle.exportKey("jwk", keyPair.privateKey);
  
  const storedKeyPair: StoredKeyPair = {
    id: crypto.randomUUID(),
    label,
    publicKeyJwk: keyPair.publicKeyJwk,
    privateKeyJwk,
    createdAt: new Date().toISOString(),
  };
  
  saveKeyPair(storedKeyPair);
  return storedKeyPair;
}
