import { pbkdf2Async } from '@noble/hashes/pbkdf2.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { gcm } from '@noble/ciphers/aes.js';

export const VAULT_STORAGE_KEY = 'cfg_secrets_vault';
export const SECRETS_MODE_KEY = 'cfg_secrets_mode';
export const SESSION_API_KEY = 'cfg_session_api_key';
export const SESSION_GH_TOKEN = 'cfg_session_gh_token';

const VALID_MODES = new Set(['plain', 'session', 'vault']);
const WEBCRYPTO_PBKDF2_ITERATIONS = 310000;
const NOBLE_PBKDF2_ITERATIONS = 150000;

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

export function getSecretsMode() {
  try {
    const stored = localStorage.getItem(SECRETS_MODE_KEY);
    if (stored && VALID_MODES.has(stored)) {
      return stored;
    }
    if (hasEncryptedVault()) {
      return 'vault';
    }
    return 'plain';
  } catch {
    return 'plain';
  }
}

export function setSecretsMode(mode) {
  const normalized = VALID_MODES.has(mode) ? mode : 'plain';
  localStorage.setItem(SECRETS_MODE_KEY, normalized);
  return normalized;
}

export function isFirstAccessSetup() {
  try {
    return !localStorage.getItem(SECRETS_MODE_KEY) && !hasEncryptedVault();
  } catch {
    return false;
  }
}

export function clearSecretsMode() {
  try {
    localStorage.removeItem(SECRETS_MODE_KEY);
  } catch {
    // ignore storage errors
  }
}

export function clearPlaintextSecretsFromLocalStorage() {
  try {
    localStorage.removeItem('cfg_api_key');
    localStorage.removeItem('cfg_gh_token');
  } catch {
    // ignore storage errors
  }
}

export function saveSessionSecrets({ apiKey = '', ghToken = '' } = {}) {
  try {
    sessionStorage.setItem(SESSION_API_KEY, String(apiKey ?? ''));
    sessionStorage.setItem(SESSION_GH_TOKEN, String(ghToken ?? ''));
  } catch {
    // ignore storage errors
  }
}

export function loadSessionSecrets() {
  try {
    return {
      apiKey: sessionStorage.getItem(SESSION_API_KEY) || '',
      ghToken: sessionStorage.getItem(SESSION_GH_TOKEN) || '',
    };
  } catch {
    return { apiKey: '', ghToken: '' };
  }
}

export function clearSessionSecrets() {
  try {
    sessionStorage.removeItem(SESSION_API_KEY);
    sessionStorage.removeItem(SESSION_GH_TOKEN);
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
 * Encrypts a JSON-serializable payload with PBKDF2-SHA256 + AES-256-GCM.
 * Produces an interoperable envelope across Web Crypto and @noble fallbacks.
 */
export async function encryptPayload(payloadObj, passphrase, { forceFallback = false } = {}) {
  const normalizedPass = String(passphrase ?? '');
  if (!normalizedPass) {
    throw new Error('Informe uma senha para criptografar o cofre.');
  }

  const encoder = new TextEncoder();
  const passphraseBytes = encoder.encode(normalizedPass);
  const plaintext = encoder.encode(JSON.stringify(payloadObj || {}));
  const salt = getRandomBytes(16);
  const iv = getRandomBytes(12);
  const useWebCrypto = !forceFallback && hasWebCryptoSubtle();
  const iterations = useWebCrypto ? WEBCRYPTO_PBKDF2_ITERATIONS : NOBLE_PBKDF2_ITERATIONS;

  let ciphertextBytes;
  if (useWebCrypto) {
    const aesKey = await deriveWebCryptoAesKey(passphraseBytes, salt, iterations, ['encrypt']);
    const encryptedBuf = await globalThis.crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      aesKey,
      plaintext
    );
    ciphertextBytes = new Uint8Array(encryptedBuf);
  } else {
    const derivedKey = await pbkdf2Async(sha256, passphraseBytes, salt, {
      c: iterations,
      dkLen: 32,
    });
    ciphertextBytes = gcm(derivedKey, iv).encrypt(plaintext);
  }

  return {
    v: 1,
    kdf: 'PBKDF2-SHA256',
    alg: 'AES-256-GCM',
    iterations,
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(ciphertextBytes),
  };
}

/**
 * Decrypts a vault envelope with PBKDF2-SHA256 + AES-256-GCM.
 * Automatically uses Web Crypto or @noble fallback depending on environment.
 */
export async function decryptPayload(vaultObj, passphrase, { forceFallback = false } = {}) {
  const normalizedPass = String(passphrase ?? '');
  if (!normalizedPass) {
    throw new Error('Senha incorreta ou cofre inválido.');
  }
  if (
    !vaultObj ||
    vaultObj.v !== 1 ||
    !vaultObj.salt ||
    !vaultObj.iv ||
    !vaultObj.ciphertext ||
    !Number.isFinite(Number(vaultObj.iterations)) ||
    Number(vaultObj.iterations) < 1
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
    const iterations = Number(vaultObj.iterations);
    const useWebCrypto = !forceFallback && hasWebCryptoSubtle();

    let plaintextBytes;
    if (useWebCrypto) {
      const aesKey = await deriveWebCryptoAesKey(passphraseBytes, salt, iterations, ['decrypt']);
      const decryptedBuf = await globalThis.crypto.subtle.decrypt(
        { name: 'AES-GCM', iv },
        aesKey,
        ciphertextBytes
      );
      plaintextBytes = new Uint8Array(decryptedBuf);
    } else {
      const derivedKey = await pbkdf2Async(sha256, passphraseBytes, salt, {
        c: iterations,
        dkLen: 32,
      });
      plaintextBytes = gcm(derivedKey, iv).decrypt(ciphertextBytes);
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

export async function encryptSecretsToVault({ apiKey = '', ghToken = '' } = {}, passphrase) {
  const vaultObj = await encryptPayload(
    { apiKey: String(apiKey ?? ''), ghToken: String(ghToken ?? '') },
    passphrase
  );
  localStorage.setItem(VAULT_STORAGE_KEY, JSON.stringify(vaultObj));
  setSecretsMode('vault');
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

export function removeEncryptedVault() {
  try {
    localStorage.removeItem(VAULT_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}
