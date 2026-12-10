import test from 'node:test';
import assert from 'node:assert/strict';
import { pbkdf2Async } from '@noble/hashes/pbkdf2.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { gcm } from '@noble/ciphers/aes.js';

import {
  MIN_PASSPHRASE_LENGTH,
  evaluatePassphrase,
  generateStrongPassphrase,
} from '../src/services/passphrasePolicy.js';
import {
  VAULT_VERSION,
  WEBCRYPTO_PBKDF2_ITERATIONS,
  NOBLE_PBKDF2_ITERATIONS,
  encryptPayload,
  decryptPayload,
} from '../src/services/secretVaultService.js';

function bytesToBase64(bytes) {
  return Buffer.from(bytes).toString('base64');
}

test('passphrasePolicy rejeita senhas curtas, vazias, comuns, repetitivas, sequencias e derivadas do contexto', () => {
  assert.equal(MIN_PASSPHRASE_LENGTH, 12);

  const rejectedSamples = [
    '',
    '            ',
    '1234',
    'abcd',
    'curta123456', // 11 chars
    'password1234',
    'minha senha 123',
    'correct horse battery staple',
    '123456789012',
    'aaaaaaaaaaaa',
    'abcabcabcabc',
    'abcdefghijkl',
    'qwertyuiopas',
  ];

  for (const sample of rejectedSamples) {
    const res = evaluatePassphrase(sample);
    assert.equal(res.valid, false, `Esperava rejeicao para: ${JSON.stringify(sample)}`);
    assert.ok(res.errors.length > 0);
  }

  const ctxSample = evaluatePassphrase('AdminUser1234', { contextTerms: ['AdminUser'] });
  assert.equal(ctxSample.valid, false);

  const ctxFull = evaluatePassphrase('AdminCentral12', { contextTerms: ['AdminCentral'] });
  assert.equal(ctxFull.valid, false);
});

test('passphrasePolicy aceita frase-senha so em minusculas com espacos e emite aviso suave entre 12 e 15 chars', () => {
  const passphrase = evaluatePassphrase('nuvem barco trilha farol pedra');
  assert.equal(passphrase.valid, true);
  assert.ok(passphrase.score >= 3, `Esperava score >= 3, obteve ${passphrase.score}`);
  assert.equal(passphrase.wordCount, 5);
  assert.equal(passphrase.errors.length, 0);

  const shortValid = evaluatePassphrase('caminhovento');
  assert.equal(shortValid.valid, true);
  assert.equal(shortValid.length, 12);
  assert.ok(shortValid.warnings.length > 0, 'Esperava aviso suave para 12 caracteres');
});

test('generateStrongPassphrase gera 5 palavras distintas fortes e nao deterministicas', () => {
  const first = generateStrongPassphrase(5);
  const second = generateStrongPassphrase(5);

  const wordsFirst = first.split(' ');
  assert.equal(wordsFirst.length, 5);
  assert.equal(new Set(wordsFirst).size, 5);
  assert.notEqual(first, second);

  const assessment = evaluatePassphrase(first);
  assert.equal(assessment.valid, true);
  assert.ok(assessment.score >= 3);
});

test('encryptPayload v2 e decryptPayload preservam espacos exatos na senha', async () => {
  const passWithEdges = '  nuvem barco trilha farol  ';
  const payload = { apiKey: 'sk-test-123', ghToken: 'ghp_test_456' };

  const envelope = await encryptPayload(payload, passWithEdges);
  assert.equal(envelope.v, VAULT_VERSION);
  assert.equal(envelope.kdf, 'PBKDF2-SHA256');
  assert.equal(envelope.alg, 'AES-256-GCM');
  assert.equal(envelope.iterations, WEBCRYPTO_PBKDF2_ITERATIONS);

  const decrypted = await decryptPayload(envelope, passWithEdges);
  assert.deepEqual(decrypted, payload);

  await assert.rejects(
    () => decryptPayload(envelope, passWithEdges.trim()),
    /Senha incorreta ou cofre inválido\./
  );
});

test('interoperabilidade bidirecional Web Crypto <-> @noble para envelope v2', async () => {
  const pass = 'abacate estrela navio montanha vento';
  const payload = { apiKey: 'sk-interop-1', ghToken: 'ghp_interop_2' };

  const webCryptoEnv = await encryptPayload(payload, pass, { forceFallback: false });
  const decryptedByNoble = await decryptPayload(webCryptoEnv, pass, { forceFallback: true });
  assert.deepEqual(decryptedByNoble, payload);

  const nobleEnv = await encryptPayload(payload, pass, { forceFallback: true });
  assert.equal(nobleEnv.iterations, NOBLE_PBKDF2_ITERATIONS);
  const decryptedByWebCrypto = await decryptPayload(nobleEnv, pass, { forceFallback: false });
  assert.deepEqual(decryptedByWebCrypto, payload);
});

test('integridade AAD no v2 rejeita adulteracao de metadados do envelope', async () => {
  const pass = 'farol pedra vento nuvem barco';
  const payload = { apiKey: 'sk-aad', ghToken: 'ghp-aad' };
  const envelope = await encryptPayload(payload, pass);

  const tamperedIterations = { ...envelope, iterations: envelope.iterations - 1 };
  await assert.rejects(
    () => decryptPayload(tamperedIterations, pass),
    /Senha incorreta ou cofre inválido\./
  );

  const tamperedAlg = { ...envelope, alg: 'AES-128-GCM' };
  await assert.rejects(
    () => decryptPayload(tamperedAlg, pass),
    /Senha incorreta ou cofre inválido\./
  );
});

test('retrocompatibilidade v1 descriptografa envelope legado de 4 chars sem AAD em Web Crypto e @noble', async () => {
  const legacyPass = '1234';
  const payload = { apiKey: 'sk-legacy-v1', ghToken: 'ghp-legacy-v1' };
  const encoder = new TextEncoder();
  const salt = new Uint8Array(16).fill(7);
  const iv = new Uint8Array(12).fill(9);
  const legacyIterations = 1000;

  const derivedKey = await pbkdf2Async(sha256, encoder.encode(legacyPass), salt, {
    c: legacyIterations,
    dkLen: 32,
  });
  const ciphertext = gcm(derivedKey, iv).encrypt(encoder.encode(JSON.stringify(payload)));

  const v1Envelope = {
    v: 1,
    kdf: 'PBKDF2-SHA256',
    alg: 'AES-256-GCM',
    iterations: legacyIterations,
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(ciphertext),
  };

  const decWebCrypto = await decryptPayload(v1Envelope, legacyPass, { forceFallback: false });
  assert.deepEqual(decWebCrypto, payload);

  const decNoble = await decryptPayload(v1Envelope, legacyPass, { forceFallback: true });
  assert.deepEqual(decNoble, payload);
});

test('encryptPayload impoe politica por padrao e permite enforcePolicy: false para re-save legado', async () => {
  const payload = { apiKey: 'sk-1', ghToken: 'ghp-1' };

  await assert.rejects(() => encryptPayload(payload, '1234'), /mínimo 12 caracteres/i);

  const legacyReSave = await encryptPayload(payload, '1234', { enforcePolicy: false });
  const dec = await decryptPayload(legacyReSave, '1234');
  assert.deepEqual(dec, payload);
});
