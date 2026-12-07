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
 * Creates a configured SpeechRecognition instance, or returns null if unsupported.
 */
export function createSpeechRecognition({ onStart, onEnd, onError, onResult }) {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) return null;

  const recognition = new SpeechRecognition();
  recognition.lang = 'pt-BR';
  recognition.continuous = false;
  recognition.interimResults = false;

  recognition.onstart = onStart;
  recognition.onend = onEnd;
  recognition.onerror = onError;
  recognition.onresult = (event) => {
    const transcript = event.results?.[0]?.[0]?.transcript;
    if (transcript && onResult) onResult(transcript);
  };

  return recognition;
}
