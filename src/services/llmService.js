import { ChatOpenAI } from '@langchain/openai';
import { SystemMessage, HumanMessage, AIMessage } from '@langchain/core/messages';

/**
 * Normalizes LangChain message content (string or array of content blocks) to plain text.
 */
export function extractMessageText(content) {
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => (typeof part === 'string' ? part : part?.text || ''))
      .join('');
  }
  return '';
}

/**
 * Invokes an OpenAI-compatible model via LangChain, supporting real chunk streaming
 * when config.streamMode is enabled and native bindTools when toolCallMode !== 'xml'.
 */
export async function invokeAgentLLM({
  config,
  systemPrompt,
  boundedHistory,
  agentName,
  openAiTools = [],
  signal,
  onToken,
}) {
  const rawMessages = boundedHistory.map((msg) => {
    if (msg.role === 'user') {
      return new HumanMessage(`[Usuário ${msg.name || config.adminName || 'Admin'}]: ${msg.content}`);
    }

    if (msg.name && msg.name.toLowerCase() === agentName.toLowerCase()) {
      return new AIMessage(msg.content);
    }

    return new HumanMessage(`[Agente @${msg.name} falou]: ${msg.content}`);
  });

  const lcMessages = [new SystemMessage(systemPrompt)];
  for (const msg of rawMessages) {
    const prev = lcMessages[lcMessages.length - 1];
    if (prev instanceof AIMessage && msg instanceof AIMessage) {
      lcMessages.push(
        new HumanMessage(
          '[Sistema]: Continue a análise avançando para o próximo ponto sem repetir o que acabou de falar.'
        )
      );
    }
    lcMessages.push(msg);
  }
  if (lcMessages.length > 1 && lcMessages[lcMessages.length - 1] instanceof AIMessage) {
    lcMessages.push(
      new HumanMessage(
        '[Sistema]: Continue a análise avançando para o próximo ponto sem repetir o que acabou de falar.'
      )
    );
  }

  const resolvedApiKey =
    config.apiKey && config.apiKey.trim() !== '' ? config.apiKey.trim() : 'sk-dummy-key';

  const cleanBaseUrl = config.apiUrl
    .replace(/\/chat\/completions\/?$/, '')
    .replace(/\/+$/, '');

  const timeoutMs = (config.userTimeoutSeconds || 30) * 1000;

  let chatModel = new ChatOpenAI({
    apiKey: resolvedApiKey,
    openAIApiKey: resolvedApiKey,
    configuration: {
      baseURL: cleanBaseUrl,
    },
    modelName: config.modelName,
    temperature: 0.75,
    streaming: Boolean(config.streamMode),
    timeout: timeoutMs,
  });

  if (config.toolCallMode !== 'xml' && openAiTools.length > 0) {
    chatModel = chatModel.bindTools(openAiTools);
  }

  if (config.streamMode) {
    const stream = await chatModel.stream(lcMessages, { signal });
    let aggregated = null;

    for await (const chunk of stream) {
      if (signal?.aborted) break;
      aggregated = aggregated ? aggregated.concat(chunk) : chunk;
      if (onToken) {
        onToken(extractMessageText(aggregated.content));
      }
    }

    return {
      content: extractMessageText(aggregated?.content),
      toolCalls: aggregated?.tool_calls || [],
    };
  }

  const response = await chatModel.invoke(lcMessages, { signal });
  return {
    content: extractMessageText(response?.content),
    toolCalls: response?.tool_calls || [],
  };
}
