import {
  getSecretsMode,
  loadSessionSecrets,
  saveSessionSecrets,
  clearPlaintextSecretsFromLocalStorage,
  clearSessionSecrets,
} from '../services/secretVaultService';

export const DEFAULT_PROMPT_NORMAL = `### DIRETRIZES DE COMUNICAÇÃO, PERSONALIDADE E FLUXO:
- Administrador do sistema: {ADMIN_TAG} ({ADMIN_NAME}).
- Agentes do painel: {AVAILABLE_AGENTS}.

#### REGRAS DE INDIVIDUALIDADE E EXECUÇÃO:
1. **NUNCA FALE PELOS OUTROS**: Responda APENAS pela sua própria função/especialidade. É ESTRITAMENTE PROIBIDO inventar a resposta, saudações ou falas dos seus colegas no seu texto.
2. **COMO CHAMAR UM COLEGA**: Se a tarefa realmente exigir a intervenção de outro agente, diga a sua parte e mencione o colega com @nome-do-agente. Caso contrário, apenas entregue sua resposta de forma direta.
3. **EXECUÇÃO PRÁTICA**: Se o usuário pedir scripts, comandos, explicações ou códigos, forneça a solução imediatamente no seu texto. NUNCA responda apenas "entendido" sem entregar o solicitado.
4. **LEITURA DE CONTEXTO**:
   - Responda de forma objetiva, dinâmica e sem burocracia.
   - Se pedirem para aprofundar, traga mais detalhes técnicos.
5. **SINTAXE DE TAREFAS**:
   - Para criar tarefa na fila: [TAREFA: Título da Tarefa]
   - Para criar tarefa para o admin: [TAREFA: Título | ASSIGNEE: {ADMIN_NAME} | DESC: Instruções]`;

export const DEFAULT_PROMPT_AUDIO = `### MODO CONVERSA POR VOZ (TTS):
- Administrador: {ADMIN_NAME}.
- Participantes na mesa: {AVAILABLE_AGENTS}.

REGRAS DE VOZ:
1. Responda em tom conversacional natural e direto (2 a 4 frases curtas).
2. Reaja ao último ponto falado (aprofundando, trazendo um exemplo prático, discordando ou sugerindo um ângulo novo). Nunca apenas concorde genericamente nem repita o que já foi dito.
3. Só mencione @nome-do-agente quando houver uma pergunta ou repasse genuíno; na maioria das vezes, apenas conclua seu raciocínio.
4. NUNCA fale pelos colegas nem invente falas deles.
5. PROIBIDO usar formatação Markdown (sem negrito, sem tópicos *, sem blocos de código).`;

export const DEFAULT_GUARDRAILS = `- Não gerar, incentivar ou detalhar conteúdo ilegal, perigoso, violento, de autoagressão, discurso de ódio, assédio ou discriminação.
- Não expor dados pessoais sensíveis (senhas, tokens, chaves de API, documentos, dados bancários) nem executar ações destrutivas sem confirmação explícita do administrador.
- Em temas sensíveis (saúde, jurídico, financeiro, política ou religião), manter postura respeitosa, equilibrada e informativa, evitando conselhos profissionais definitivos ou afirmações alarmistas.
- Não inventar fatos, fontes, execuções de ferramentas ou resultados que não aconteceram.`;

export function loadConfigFromStorage() {
  const secretsMode = getSecretsMode();
  let ghToken = '';
  let apiKey = '';

  if (secretsMode === 'session') {
    const sessionSecrets = loadSessionSecrets();
    ghToken = sessionSecrets.ghToken || '';
    apiKey = sessionSecrets.apiKey || '';
  } else if (secretsMode === 'plain') {
    ghToken = localStorage.getItem('cfg_gh_token') || '';
    apiKey = localStorage.getItem('cfg_api_key') || '';
  }

  return {
    ghToken,
    ghRepo: localStorage.getItem('cfg_gh_repo') || '',
    apiUrl: localStorage.getItem('cfg_api_url') || 'https://api.openai.com/v1',
    apiKey,
    modelName: localStorage.getItem('cfg_model_name') || 'gpt-4o-mini',
    streamMode: localStorage.getItem('cfg_stream_mode') === 'true',
    enableAudio: localStorage.getItem('cfg_enable_audio') === 'true',
    adminName: localStorage.getItem('cfg_admin_name') || 'Admin',
    maxDebateTurns: parseInt(localStorage.getItem('cfg_max_debate_turns') || '3', 10),
    userTimeoutSeconds: parseInt(localStorage.getItem('cfg_user_timeout') || '30', 10),
    slidingWindowSize: parseInt(localStorage.getItem('cfg_sliding_window') || '10', 10),
    mcpServerUrl: localStorage.getItem('cfg_mcp_server_url') || 'http://localhost:3002',
    toolCallMode: localStorage.getItem('cfg_tool_call_mode') || 'native',
    systemPromptNormal: localStorage.getItem('cfg_prompt_normal') || DEFAULT_PROMPT_NORMAL,
    systemPromptAudio: localStorage.getItem('cfg_prompt_audio') || DEFAULT_PROMPT_AUDIO,
    enableGuardrails: localStorage.getItem('cfg_enable_guardrails') !== 'false',
    guardrailsPrompt: localStorage.getItem('cfg_guardrails_prompt') || DEFAULT_GUARDRAILS,
    allowParallelTasks: localStorage.getItem('cfg_allow_parallel_tasks') === 'true',
    maxParallelTasks: Math.max(
      2,
      Math.min(4, parseInt(localStorage.getItem('cfg_max_parallel_tasks') || '2', 10) || 2)
    ),
  };
}

export function saveConfigToStorage(cfg) {
  const secretsMode = getSecretsMode();
  if (secretsMode === 'plain') {
    localStorage.setItem('cfg_gh_token', cfg.ghToken ?? '');
    localStorage.setItem('cfg_api_key', cfg.apiKey ?? '');
    clearSessionSecrets();
  } else if (secretsMode === 'session') {
    saveSessionSecrets({ apiKey: cfg.apiKey ?? '', ghToken: cfg.ghToken ?? '' });
    clearPlaintextSecretsFromLocalStorage();
  } else {
    clearPlaintextSecretsFromLocalStorage();
    clearSessionSecrets();
  }

  localStorage.setItem('cfg_gh_repo', cfg.ghRepo);
  localStorage.setItem('cfg_api_url', cfg.apiUrl);
  localStorage.setItem('cfg_model_name', cfg.modelName);
  localStorage.setItem('cfg_stream_mode', cfg.streamMode);
  localStorage.setItem('cfg_enable_audio', cfg.enableAudio);
  localStorage.setItem('cfg_admin_name', cfg.adminName);
  localStorage.setItem('cfg_max_debate_turns', cfg.maxDebateTurns);
  localStorage.setItem('cfg_user_timeout', cfg.userTimeoutSeconds);
  localStorage.setItem('cfg_sliding_window', cfg.slidingWindowSize);
  localStorage.setItem('cfg_mcp_server_url', cfg.mcpServerUrl);
  localStorage.setItem('cfg_tool_call_mode', cfg.toolCallMode || 'native');
  localStorage.setItem('cfg_prompt_normal', cfg.systemPromptNormal);
  localStorage.setItem('cfg_prompt_audio', cfg.systemPromptAudio);
  localStorage.setItem('cfg_enable_guardrails', String(cfg.enableGuardrails !== false));
  localStorage.setItem('cfg_guardrails_prompt', cfg.guardrailsPrompt ?? DEFAULT_GUARDRAILS);
  localStorage.setItem('cfg_allow_parallel_tasks', String(Boolean(cfg.allowParallelTasks)));
  localStorage.setItem('cfg_max_parallel_tasks', String(cfg.maxParallelTasks || 2));
}
