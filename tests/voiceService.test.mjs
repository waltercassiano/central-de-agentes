import test from 'node:test';
import assert from 'node:assert/strict';

import {
  isSpeechRecognitionSupported,
  extractTranscriptFromEvent,
  mapSpeechRecognitionError,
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
