import test from 'node:test';
import assert from 'node:assert/strict';

import {
  isSpeechRecognitionSupported,
  extractTranscriptFromEvent,
  mapSpeechRecognitionError,
  ensureMicrophonePermission,
} from '../src/services/voiceService.js';

test('isSpeechRecognitionSupported detecta SpeechRecognition padrao e prefixado webkit', () => {
  assert.equal(isSpeechRecognitionSupported(null), false);
  assert.equal(isSpeechRecognitionSupported({}), false);
  assert.equal(isSpeechRecognitionSupported({ SpeechRecognition: function Mock() {} }), true);
  assert.equal(isSpeechRecognitionSupported({ webkitSpeechRecognition: function Mock() {} }), true);
});

test('extractTranscriptFromEvent extrai unico segmento, multiplos a partir de resultIndex e ignora provisorio', () => {
  assert.equal(extractTranscriptFromEvent(null), '');
  assert.equal(extractTranscriptFromEvent({ results: [] }), '');

  const single = {
    resultIndex: 0,
    results: [[{ transcript: '  criar tarefa no kanban  ' }]],
  };
  assert.equal(extractTranscriptFromEvent(single), 'criar tarefa no kanban');

  const multiWithIndex = {
    resultIndex: 1,
    results: [
      Object.assign([{ transcript: 'trecho antigo' }], { isFinal: true }),
      Object.assign([{ transcript: 'olá agentes,' }], { isFinal: true }),
      Object.assign([{ transcript: 'rascunho' }], { isFinal: false }),
      Object.assign([{ transcript: 'revisar arquitetura' }], { isFinal: true }),
    ],
  };
  assert.equal(extractTranscriptFromEvent(multiWithIndex), 'olá agentes, revisar arquitetura');
});

test('mapSpeechRecognitionError mapeia contexto inseguro e codigos conhecidos da Web Speech API', () => {
  const insecureMsg = mapSpeechRecognitionError('not-allowed', { isSecureContext: false });
  assert.match(insecureMsg, /HTTPS/i);

  assert.match(mapSpeechRecognitionError('unsupported'), /não suporta/i);
  assert.match(mapSpeechRecognitionError('not-allowed'), /Permissão do microfone negada/i);
  assert.match(mapSpeechRecognitionError('service-not-allowed'), /Permissão do microfone negada/i);
  assert.match(mapSpeechRecognitionError('audio-capture'), /Nenhum microfone/i);
  assert.match(mapSpeechRecognitionError('network'), /Falha de rede/i);
  assert.match(mapSpeechRecognitionError('no-speech'), /Nenhuma fala detectada/i);
  assert.equal(mapSpeechRecognitionError('aborted'), '');
  assert.match(mapSpeechRecognitionError('unexpected-code'), /unexpected-code/);
});

test('ensureMicrophonePermission trata granted, denied, prompt com getUserMedia e erros', async () => {
  const resGranted = await ensureMicrophonePermission({
    permissions: { query: async () => ({ state: 'granted' }) },
  });
  assert.deepEqual(resGranted, { granted: true, state: 'granted' });

  const resDenied = await ensureMicrophonePermission({
    permissions: { query: async () => ({ state: 'denied' }) },
  });
  assert.deepEqual(resDenied, { granted: false, state: 'denied', errorCode: 'not-allowed' });

  let stopped = false;
  const resPromptOk = await ensureMicrophonePermission({
    permissions: { query: async () => ({ state: 'prompt' }) },
    mediaDevices: {
      getUserMedia: async () => ({
        getTracks: () => [{ stop: () => { stopped = true; } }],
      }),
    },
  });
  assert.deepEqual(resPromptOk, { granted: true, state: 'granted' });
  assert.equal(stopped, true);

  const resNotAllowed = await ensureMicrophonePermission({
    mediaDevices: {
      getUserMedia: async () => {
        const err = new Error('Permission denied');
        err.name = 'NotAllowedError';
        throw err;
      },
    },
  });
  assert.deepEqual(resNotAllowed, { granted: false, state: 'error', errorCode: 'not-allowed' });

  const resNotFound = await ensureMicrophonePermission({
    mediaDevices: {
      getUserMedia: async () => {
        const err = new Error('No mic');
        err.name = 'NotFoundError';
        throw err;
      },
    },
  });
  assert.deepEqual(resNotFound, { granted: false, state: 'error', errorCode: 'audio-capture' });
});
