import test from 'node:test';
import assert from 'node:assert/strict';

import {
  isSpeechRecognitionSupported,
  extractTranscriptFromEvent,
  extractTranscriptSnapshot,
  mergeTranscriptSegments,
  formatVoiceDuration,
  checkMicrophonePermissionState,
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

test('extractTranscriptSnapshot separa final e interim e evita duplicacao consecutiva', () => {
  assert.deepEqual(extractTranscriptSnapshot(null), {
    finalText: '',
    interimText: '',
    combinedText: '',
  });
  assert.deepEqual(extractTranscriptSnapshot({ results: [] }), {
    finalText: '',
    interimText: '',
    combinedText: '',
  });

  const mixed = {
    results: [
      Object.assign([{ transcript: 'criar tarefa' }], { isFinal: true }),
      Object.assign([{ transcript: 'Criar Tarefa' }], { isFinal: true }),
      Object.assign([{ transcript: 'no kanban' }], { isFinal: true }),
      Object.assign([{ transcript: 'para o agente' }], { isFinal: false }),
    ],
  };

  assert.deepEqual(extractTranscriptSnapshot(mixed), {
    finalText: 'criar tarefa no kanban',
    interimText: 'para o agente',
    combinedText: 'criar tarefa no kanban para o agente',
  });
});

test('mergeTranscriptSegments junta trechos com espaco limpo e suprime repeticao final', () => {
  assert.equal(mergeTranscriptSegments('', 'oi'), 'oi');
  assert.equal(mergeTranscriptSegments('oi  ', ''), 'oi');
  assert.equal(mergeTranscriptSegments('olá agentes', 'revisar rota'), 'olá agentes revisar rota');
  assert.equal(
    mergeTranscriptSegments('criar tarefa agora', 'Agora'),
    'criar tarefa agora'
  );
});

test('formatVoiceDuration formata segundos em MM:SS tratando valores invalidos', () => {
  assert.equal(formatVoiceDuration(0), '00:00');
  assert.equal(formatVoiceDuration(7), '00:07');
  assert.equal(formatVoiceDuration(65), '01:05');
  assert.equal(formatVoiceDuration(-5), '00:00');
  assert.equal(formatVoiceDuration(NaN), '00:00');
});

test('checkMicrophonePermissionState consulta estado sem disparar getUserMedia', async () => {
  assert.equal(
    await checkMicrophonePermissionState({ permissions: { query: async () => ({ state: 'granted' }) } }),
    'granted'
  );
  assert.equal(
    await checkMicrophonePermissionState({ permissions: { query: async () => ({ state: 'denied' }) } }),
    'denied'
  );
  assert.equal(
    await checkMicrophonePermissionState({ permissions: { query: async () => ({ state: 'prompt' }) } }),
    'prompt'
  );
  assert.equal(await checkMicrophonePermissionState({}), 'unknown');
  assert.equal(
    await checkMicrophonePermissionState({
      permissions: {
        query: async () => {
          throw new Error('unsupported');
        },
      },
    }),
    'unknown'
  );
});
