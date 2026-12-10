import { pbkdf2Async } from '@noble/hashes/pbkdf2.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { gcm } from '@noble/ciphers/aes.js';
import { evaluatePassphrase } from './passphrasePolicy.js';

export const VAULT_STORAGE_KEY = 'cfg_secrets_vault';
export const VAULT_VERSION = 2;

// OWASP 2023+ recommends 600,000 iterations for PBKDF2-HMAC-SHA256
export const WEBCRYPTO_PBKDF2_ITERATIONS = 600000;
// Pure JS fallback on HTTP LAN uses 210,000 iterations to balance protection without freezing the UI
export const NOBLE_PBKDF2_ITERATIONS = 210000;
const MAX_PBKDF2_ITERATIONS = 5000000;

/**
 * Returns true when running in a Secure Context where Web Crypto SubtleCrypto is available
 * (https://, http://localhost, http://127.0.0.1). HTTP LAN origins (e.g. http://192.168.x.x or http://my-server.local)
 * leave crypto.subtle undefined and automatically fall back to @noble/hashes + @noble/ciphers.
 */
export function hasWebCryptoSubtle() {
  return Boolean(
    typeof globalThis !== 'undefined' &&
      globalThis.crypto &&
      globalThis.crypto.subtle &&
      typeof globalThis.crypto.subtle.deriveKey === 'function'
  );
}

export function getCryptoBackendLabel() {
  return hasWebCryptoSubtle()
    ? 'Web Crypto nativo (HTTPS/localhost)'
    : 'Fallback @noble (HTTP LAN)';
}

export function hasEncryptedVault() {
  try {
    const raw = localStorage.getItem(VAULT_STORAGE_KEY);
    return Boolean(raw && raw.trim());
  } catch {
    return false;
  }
}

export function isFirstAccessSetup() {
  return !hasEncryptedVault();
}

export function clearPlaintextSecretsFromLocalStorage() {
  try {
    localStorage.removeItem('cfg_api_key');
    localStorage.removeItem('cfg_gh_token');
    localStorage.removeItem('cfg_secrets_mode');
  } catch {
    // ignore storage errors
  }
}

export function clearSessionSecrets() {
  try {
    sessionStorage.removeItem('cfg_session_api_key');
    sessionStorage.removeItem('cfg_session_gh_token');
  } catch {
    // ignore storage errors
  }
}

function bytesToBase64(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64) {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function getRandomBytes(len) {
  const out = new Uint8Array(len);
  globalThis.crypto.getRandomValues(out);
  return out;
}

function buildVaultAad(version, kdf, alg, iterations) {
  if (version !== 2) return undefined;
  return new TextEncoder().encode(`central-vault:v${version}:${kdf}:${alg}:${iterations}`);
}

async function deriveWebCryptoAesKey(passphraseBytes, saltBytes, iterations, usages) {
  const subtle = globalThis.crypto.subtle;
  const baseKey = await subtle.importKey('raw', passphraseBytes, 'PBKDF2', false, ['deriveKey']);
  return subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: saltBytes,
      iterations,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    usages
  );
}

/**
 * Encrypts a JSON-serializable payload with PBKDF2-SHA256 + AES-256-GCM (v2 with AAD).
 * Produces an interoperable envelope across Web Crypto and @noble fallbacks.
 */
export async function encryptPayload(
  payloadObj,
  passphrase,
  { forceFallback = false, enforcePolicy = true, contextTerms = [] } = {}
) {
  const normalizedPass = String(passphrase ?? '');
  if (!normalizedPass || !normalizedPass.trim()) {
    throw new Error('Informe uma senha mestra para criptografar o cofre.');
  }

  if (enforcePolicy) {
    const assessment = evaluatePassphrase(normalizedPass, { contextTerms });
    if (!assessment.valid) {
      throw new Error(assessment.errors[0] || 'A senha mestra não atende aos critérios de segurança.');
    }
  }

  const encoder = new TextEncoder();
  const passphraseBytes = encoder.encode(normalizedPass);
  const plaintext = encoder.encode(JSON.stringify(payloadObj || {}));
  const salt = getRandomBytes(16);
  const iv = getRandomBytes(12);
  const useWebCrypto = !forceFallback && hasWebCryptoSubtle();
  const iterations = useWebCrypto ? WEBCRYPTO_PBKDF2_ITERATIONS : NOBLE_PBKDF2_ITERATIONS;
  const kdf = 'PBKDF2-SHA256';
  const alg = 'AES-256-GCM';
  const aad = buildVaultAad(VAULT_VERSION, kdf, alg, iterations);

  let ciphertextBytes;
  if (useWebCrypto) {
    const aesKey = await deriveWebCryptoAesKey(passphraseBytes, salt, iterations, ['encrypt']);
    const encryptedBuf = await globalThis.crypto.subtle.encrypt(
      { name: 'AES-GCM', iv, additionalData: aad },
      aesKey,
      plaintext
    );
    ciphertextBytes = new Uint8Array(encryptedBuf);
  } else {
    const derivedKey = await pbkdf2Async(sha256, passphraseBytes, salt, {
      c: iterations,
      dkLen: 32,
    });
    ciphertextBytes = gcm(derivedKey, iv, aad).encrypt(plaintext);
  }

  return {
    v: VAULT_VERSION,
    kdf,
    alg,
    iterations,
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(ciphertextBytes),
  };
}

/**
 * Decrypts a vault envelope (v1 legacy without AAD, or v2 with AAD) using PBKDF2-SHA256 + AES-256-GCM.
 * Automatically uses Web Crypto or @noble fallback depending on environment.
 */
export async function decryptPayload(vaultObj, passphrase, { forceFallback = false } = {}) {
  const normalizedPass = String(passphrase ?? '');
  if (!normalizedPass) {
    throw new Error('Senha incorreta ou cofre inválido.');
  }

  const version = Number(vaultObj?.v);
  const iterations = Number(vaultObj?.iterations);
  const kdf = vaultObj?.kdf;
  const alg = vaultObj?.alg;

  if (
    !vaultObj ||
    (version !== 1 && version !== 2) ||
    (kdf !== undefined && kdf !== 'PBKDF2-SHA256') ||
    (alg !== undefined && alg !== 'AES-256-GCM') ||
    !vaultObj.salt ||
    !vaultObj.iv ||
    !vaultObj.ciphertext ||
    !Number.isInteger(iterations) ||
    iterations < 1 ||
    iterations > MAX_PBKDF2_ITERATIONS
  ) {
    throw new Error('Senha incorreta ou cofre inválido.');
  }

  try {
    const encoder = new TextEncoder();
    const decoder = new TextDecoder();
    const passphraseBytes = encoder.encode(normalizedPass);
    const salt = base64ToBytes(vaultObj.salt);
    const iv = base64ToBytes(vaultObj.iv);
    const ciphertextBytes = base64ToBytes(vaultObj.ciphertext);
    const useWebCrypto = !forceFallback && hasWebCryptoSubtle();
    const aad = buildVaultAad(version, kdf, alg, iterations);

    let plaintextBytes;
    if (useWebCrypto) {
      const aesKey = await deriveWebCryptoAesKey(passphraseBytes, salt, iterations, ['decrypt']);
      const aesParams = aad ? { name: 'AES-GCM', iv, additionalData: aad } : { name: 'AES-GCM', iv };
      const decryptedBuf = await globalThis.crypto.subtle.decrypt(
        aesParams,
        aesKey,
        ciphertextBytes
      );
      plaintextBytes = new Uint8Array(decryptedBuf);
    } else {
      const derivedKey = await pbkdf2Async(sha256, passphraseBytes, salt, {
        c: iterations,
        dkLen: 32,
      });
      plaintextBytes = (aad ? gcm(derivedKey, iv, aad) : gcm(derivedKey, iv)).decrypt(
        ciphertextBytes
      );
    }

    const parsed = JSON.parse(decoder.decode(plaintextBytes));
    return {
      apiKey: typeof parsed?.apiKey === 'string' ? parsed.apiKey : '',
      ghToken: typeof parsed?.ghToken === 'string' ? parsed.ghToken : '',
    };
  } catch {
    throw new Error('Senha incorreta ou cofre inválido.');
  }
}

export async function encryptSecretsToVault(
  { apiKey = '', ghToken = '' } = {},
  passphrase,
  options = {}
) {
  const vaultObj = await encryptPayload(
    { apiKey: String(apiKey ?? ''), ghToken: String(ghToken ?? '') },
    passphrase,
    options
  );
  localStorage.setItem(VAULT_STORAGE_KEY, JSON.stringify(vaultObj));
  clearPlaintextSecretsFromLocalStorage();
  clearSessionSecrets();
  return vaultObj;
}

export async function decryptSecretsFromVault(passphrase) {
  const raw = localStorage.getItem(VAULT_STORAGE_KEY);
  if (!raw) {
    throw new Error('Cofre criptografado não encontrado.');
  }
  let vaultObj;
  try {
    vaultObj = JSON.parse(raw);
  } catch {
    throw new Error('Senha incorreta ou cofre inválido.');
  }
  return decryptPayload(vaultObj, passphrase);
}

export function getVaultMetadata() {
  try {
    const raw = localStorage.getItem(VAULT_STORAGE_KEY);
    if (!raw || !raw.trim()) return null;
    const parsed = JSON.parse(raw);
    const version = Number(parsed?.v) || 1;
    const iterations = Number(parsed?.iterations) || 0;
    const recommendedMin = hasWebCryptoSubtle()
      ? WEBCRYPTO_PBKDF2_ITERATIONS
      : NOBLE_PBKDF2_ITERATIONS;

    return {
      version,
      kdf: parsed?.kdf || 'PBKDF2-SHA256',
      alg: parsed?.alg || 'AES-256-GCM',
      iterations,
      isLegacyIterations: version < VAULT_VERSION || iterations < recommendedMin,
      cryptoBackend: getCryptoBackendLabel(),
    };
  } catch {
    return null;
  }
}

export function removeEncryptedVault() {
  try {
    localStorage.removeItem(VAULT_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}
