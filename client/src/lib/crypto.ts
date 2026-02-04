// Client-side encryption utilities using Web Crypto API
// Uses AES-256-GCM for symmetric encryption with PBKDF2-derived keys

export interface EncryptedPayload {
  ciphertext: string;
  iv: string;
  salt: string;
  accessMode: "public" | "designated" | "individual";
}

// Generate a random passphrase for URL sharing
export function generatePassphrase(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return arrayBufferToBase64(bytes.buffer).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
}

// Derive an AES key from a passphrase using PBKDF2
async function deriveKey(passphrase: string, salt: Uint8Array): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    encoder.encode(passphrase),
    "PBKDF2",
    false,
    ["deriveKey"]
  );

  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt,
      iterations: 100000,
      hash: "SHA-256",
    },
    keyMaterial,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

// Encrypt a message with a passphrase
export async function encryptMessage(
  message: string,
  passphrase?: string
): Promise<{ payload: EncryptedPayload; passphrase: string }> {
  const effectivePassphrase = passphrase || generatePassphrase();
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));

  const aesKey = await deriveKey(effectivePassphrase, salt);

  const encoder = new TextEncoder();
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    aesKey,
    encoder.encode(message)
  );

  return {
    payload: {
      ciphertext: arrayBufferToBase64(ciphertext),
      iv: arrayBufferToBase64(iv),
      salt: arrayBufferToBase64(salt.buffer),
      accessMode: "public",
    },
    passphrase: effectivePassphrase,
  };
}

// Decrypt a message with a passphrase
export async function decryptMessage(
  payload: EncryptedPayload,
  passphrase: string
): Promise<string> {
  const salt = new Uint8Array(base64ToArrayBuffer(payload.salt));
  const iv = new Uint8Array(base64ToArrayBuffer(payload.iv));
  const ciphertext = base64ToArrayBuffer(payload.ciphertext);

  const aesKey = await deriveKey(passphrase, salt);

  const decrypted = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv },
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
