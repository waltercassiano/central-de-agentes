let activeCancelFn = null;

/**
 * Returns Portuguese browser voices when available, falling back to all voices.
 */
export function getAvailableVoices() {
  if (!('speechSynthesis' in window)) return [];
  const voices = window.speechSynthesis.getVoices();
  const ptVoices = voices.filter(
    (v) =>
      v.lang.toLowerCase().replace('_', '-').includes('pt-br') ||
      v.lang.toLowerCase().includes('pt')
  );
  return ptVoices.length > 0 ? ptVoices : voices;
}

/**
 * Immediately cancels any ongoing TTS utterance and resolves its pending Promise.
 */
export function stopSpeaking() {
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
  if (activeCancelFn) {
    const cancel = activeCancelFn;
    activeCancelFn = null;
    cancel();
  }
}

/**
 * Strips emojis, system tags, URLs, Markdown syntax, and stray symbols
 * so Web Speech API reads responses smoothly as natural spoken text.
 */
export function sanitizeTextForSpeech(rawText = '') {
  if (!rawText || typeof rawText !== 'string') return '';

  let text = rawText
    .replace(/<tool_call>[\s\S]*?<\/tool_call>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(
      /\[(?:TAREFA|SUBTAREFA|PRECISA_INSUMOS|REPASSAR|STATUS|COMENTARIO|QA|ASSET|PRECISA_ADMIN|CONVERSATION_FINISHED|DECISAO_FINAL)(?::[\s\S]*?)?\]/gi,
      ' '
    )
    .replace(/\[[A-ZÁÉÍÓÚÂÊÔÃÕÇ0-9\s/_-]{2,}\]/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/https?:\/\/\S+/gi, ' ')
    .replace(/\bwww\.\S+/gi, ' ')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/@([a-zA-Z0-9_-]+)/g, (_, rawName) => rawName.replace(/[-_]+/g, ' '))
    .replace(/[\p{Extended_Pictographic}\p{Emoji_Presentation}\uFE0F\u200D]/gu, '')
    .replace(/&amp;|&/g, ' e ')
    .replace(/(?:=>|->|→|←|↔)/g, ', ')
    .replace(/\s*[—–]\s*|\s+-\s+/g, ', ')
    .replace(/([a-zA-ZÀ-ÿ])\/([a-zA-ZÀ-ÿ])/g, '$1 ou $2')
    .replace(/[()]/g, ', ');

  const lines = text
    .split(/\r?\n+/)
    .map((line) => line.replace(/^\s*(?:[-*•●▪▸►‣➤]+|\d+[.)])\s+/, '').trim())
    .filter(Boolean)
    .map((line) => (/[.!?,;:]$/.test(line) ? line : `${line}.`));

  text = lines
    .join(' ')
    .replace(/[*_#~>|<^{}\[\]\\"'`´¨+=]/g, '')
    .replace(/!+/g, '!')
    .replace(/\?+/g, '?')
    .replace(/\.{3,}/g, '.')
    .replace(/,(\s*,)+/g, ',')
    .replace(/,\s*([.!?])/g, '$1')
    .replace(/\s+([,.!?;:])/g, '$1')
    .replace(/^[,;:\s-]+/, '')
    .replace(/\s+/g, ' ')
    .trim();

  return text;
}

/**
 * Speaks an agent response sentence-by-sentence via Web Speech API.
 */
export function speakAgentResponse({
  agentObj,
  text,
  enableAudio,
  onStart,
  onEnd,
}) {
  return new Promise((resolve) => {
    if (!enableAudio || !('speechSynthesis' in window)) {
      resolve();
      return;
    }

    stopSpeaking();

    const formattedText = sanitizeTextForSpeech(text);

    if (!formattedText || !/[\p{L}\p{N}]/u.test(formattedText)) {
      resolve();
      return;
    }

    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      activeCancelFn = null;
      if (onEnd) onEnd();
      resolve();
    };

    activeCancelFn = finish;

    const cleanAgentName = agentObj?.name?.replace('.md', '') || 'Agente';
    if (onStart) onStart(cleanAgentName);

    const sentences = formattedText
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter((s) => /[\p{L}\p{N}]/u.test(s));
    let sentenceIndex = 0;

    const speakNextSentence = () => {
      if (settled) return;
      if (sentenceIndex >= sentences.length) {
        finish();
        return;
      }

      const sentenceText = sentences[sentenceIndex];
      sentenceIndex++;

      const utterance = new SpeechSynthesisUtterance(sentenceText);
      utterance.lang = 'pt-BR';
      utterance.pitch = parseFloat(agentObj?.pitch) || 1.0;
      utterance.rate = parseFloat(agentObj?.rate) || 1.05;

      const voices = window.speechSynthesis.getVoices();
      let targetVoice = voices.find((v) => v.voiceURI === agentObj?.voiceURI);

      if (!targetVoice) {
        targetVoice =
          voices.find(
            (v) =>
              (v.lang.includes('pt') || v.lang.includes('PT')) &&
              (v.name.includes('Google') ||
                v.name.includes('Natural') ||
                v.name.includes('Luciana') ||
                v.name.includes('Daniel'))
          ) || voices.find((v) => v.lang.toLowerCase().includes('pt'));
      }

      if (targetVoice) utterance.voice = targetVoice;

      utterance.onend = () => {
        if (settled) return;
        speakNextSentence();
      };

      utterance.onerror = () => speakNextSentence();

      window.speechSynthesis.speak(utterance);
    };

    speakNextSentence();
  });
}

/**
 * Checks if Web Speech API SpeechRecognition is supported in the given window.
 */
export function isSpeechRecognitionSupported(
  win = typeof window !== 'undefined' ? window : null
) {
  return Boolean(win && (win.SpeechRecognition || win.webkitSpeechRecognition));
}

/**
 * Extracts finalized transcript text from a SpeechRecognitionResultEvent starting at resultIndex.
 */
export function extractTranscriptFromEvent(event) {
  const results = event?.results;
  if (!results || typeof results.length !== 'number' || results.length === 0) {
    return '';
  }

  const startIndex = Math.max(0, Number.isInteger(event?.resultIndex) ? event.resultIndex : 0);
  const chunks = [];

  for (let i = startIndex; i < results.length; i += 1) {
    const res = results[i];
    if (!res || res.isFinal === false) continue;
    const text = res[0]?.transcript;
    if (typeof text === 'string' && text.trim()) {
      chunks.push(text.trim());
    }
  }

  return chunks.join(' ').trim();
}

/**
 * Joins transcript segments cleanly without duplicating overlapping trailing phrases.
 */
export function mergeTranscriptSegments(existingText = '', nextSegment = '') {
  const existing = typeof existingText === 'string' ? existingText.trim() : '';
  const next = typeof nextSegment === 'string' ? nextSegment.trim() : '';

  if (!existing) return next;
  if (!next) return existing;

  if (existing.toLowerCase().endsWith(next.toLowerCase())) {
    return existing;
  }

  return `${existing} ${next}`;
}

/**
 * Extracts finalized and interim transcript text from a SpeechRecognitionResultEvent.
 */
export function extractTranscriptSnapshot(event) {
  const results = event?.results;
  if (!results || typeof results.length !== 'number' || results.length === 0) {
    return { finalText: '', interimText: '', combinedText: '' };
  }

  const finalChunks = [];
  const interimChunks = [];

  for (let i = 0; i < results.length; i += 1) {
    const res = results[i];
    if (!res) continue;
    const text = res[0]?.transcript;
    if (typeof text !== 'string' || !text.trim()) continue;
    const trimmed = text.trim();

    if (res.isFinal === false) {
      interimChunks.push(trimmed);
    } else {
      const prev = finalChunks[finalChunks.length - 1];
      if (!prev || prev.toLowerCase() !== trimmed.toLowerCase()) {
        finalChunks.push(trimmed);
      }
    }
  }

  const finalText = finalChunks.join(' ').trim();
  const interimText = interimChunks.join(' ').trim();
  const combinedText = mergeTranscriptSegments(finalText, interimText);

  return { finalText, interimText, combinedText };
}

/**
 * Formats an elapsed duration in seconds as MM:SS.
 */
export function formatVoiceDuration(totalSeconds = 0) {
  const safeSeconds =
    typeof totalSeconds === 'number' && Number.isFinite(totalSeconds) && totalSeconds > 0
      ? Math.floor(totalSeconds)
      : 0;
  const mins = Math.floor(safeSeconds / 60);
  const secs = safeSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/**
 * Performs a read-only check of microphone permission state via Permissions API.
 */
export async function checkMicrophonePermissionState(
  nav = typeof navigator !== 'undefined' ? navigator : null
) {
  try {
    if (nav?.permissions && typeof nav.permissions.query === 'function') {
      const status = await nav.permissions.query({ name: 'microphone' });
      const state = status?.state;
      if (state === 'granted' || state === 'denied' || state === 'prompt') {
        return state;
      }
    }
  } catch {
    // Some browsers throw when querying 'microphone'
  }
  return 'unknown';
}

/**
 * Maps Web Speech API error codes and security context issues into clear PT-BR guidance.
 */
export function mapSpeechRecognitionError(errorCode, { isSecureContext = true } = {}) {
  if (!isSecureContext) {
    return 'O microfone exige contexto seguro (HTTPS ou localhost). Na rede local HTTP (ex.: http://meu-servidor.local), o navegador bloqueia a captura de voz.';
  }

  switch (errorCode) {
    case 'unsupported':
      return 'Seu navegador não suporta reconhecimento de voz. Utilize Chrome ou Edge.';
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Permissão do microfone negada. Libere o microfone nas configurações do site no navegador (cadeado na barra de endereço).';
    case 'audio-capture':
      return 'Nenhum microfone encontrado ou o microfone está em uso por outro aplicativo.';
    case 'network':
      return 'Falha de rede no serviço de reconhecimento de voz do navegador (verifique a internet ou bloqueios de privacidade do navegador).';
    case 'no-speech':
      return 'Nenhuma fala detectada. Toque no microfone e fale em seguida.';
    case 'aborted':
      return '';
    default:
      return `Não foi possível usar o microfone (${errorCode || 'erro desconhecido'}).`;
  }
}

/**
 * Explicitly checks and requests microphone permission via Permissions API and getUserMedia
 * so Chrome Android registers the Microphone permission in Site Settings before SpeechRecognition.
 */
export async function ensureMicrophonePermission(
  nav = typeof navigator !== 'undefined' ? navigator : null
) {
  try {
    if (nav?.permissions && typeof nav.permissions.query === 'function') {
      const status = await nav.permissions.query({ name: 'microphone' });
      if (status?.state === 'granted') {
        return { granted: true, state: 'granted' };
      }
      if (status?.state === 'denied') {
        return { granted: false, state: 'denied', errorCode: 'not-allowed' };
      }
    }
  } catch {
    // Some browsers throw when querying 'microphone'; fall through to getUserMedia
  }

  if (nav?.mediaDevices && typeof nav.mediaDevices.getUserMedia === 'function') {
    try {
      const stream = await nav.mediaDevices.getUserMedia({ audio: true });
      if (stream && typeof stream.getTracks === 'function') {
        stream.getTracks().forEach((track) => {
          try {
            track.stop();
          } catch {
            // Ignore track stop errors
          }
        });
      }
      return { granted: true, state: 'granted' };
    } catch (err) {
      const name = err?.name || '';
      const errorCode =
        name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError'
          ? 'not-allowed'
          : name === 'NotFoundError' ||
            name === 'DevicesNotFoundError' ||
            name === 'NotReadableError' ||
            name === 'TrackStartError'
          ? 'audio-capture'
          : name || 'not-allowed';
      return { granted: false, state: 'error', errorCode };
    }
  }

  return { granted: true, state: 'unknown' };
}

/**
 * Creates a configured SpeechRecognition instance, or returns null if unsupported.
 */
export function createSpeechRecognition({
  lang = 'pt-BR',
  continuous = false,
  interimResults,
  onStart,
  onEnd,
  onError,
  onResult,
  onSnapshot,
}) {
  if (typeof window === 'undefined') return null;
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) return null;

  const recognition = new SpeechRecognition();
  recognition.lang = lang;
  recognition.continuous = Boolean(continuous);
  recognition.interimResults =
    interimResults !== undefined ? Boolean(interimResults) : Boolean(onSnapshot);

  recognition.onstart = onStart;
  recognition.onend = onEnd;
  recognition.onerror = (event) => {
    onError?.(event?.error || 'unknown', event);
  };
  recognition.onresult = (event) => {
    if (onSnapshot) {
      onSnapshot(extractTranscriptSnapshot(event), event);
    }
    if (onResult) {
      const transcript = extractTranscriptFromEvent(event);
      if (transcript) onResult(transcript);
    }
  };

  return recognition;
}
