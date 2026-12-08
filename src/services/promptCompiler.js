/**
 * Compiles the full system prompt for an agent, injecting admin/agent context,
 * active skills, debate directives, and (when toolCallMode === 'xml') XML tool rules.
 */
export function compileSystemPrompt({
  agent,
  agents = [],
  skills = [],
  mcpTools = [],
  config,
  isDebate = false,
  participantAgents = null,
  disableAudio = false,
  openProblemSolving = false,
  currentStage = 0,
  maxTurns = 3,
}) {
  if (!agent) return '';
  let prompt = agent.raw;

  const roster =
    Array.isArray(participantAgents) && participantAgents.length > 0 ? participantAgents : agents;
  const availableAgents = roster.map((a) => `@${a.name.replace('.md', '')}`).join(', ');
  const adminName = config.adminName || 'Admin';
  const adminTag = `@${adminName}`;

  const useAudioPrompt = !disableAudio && Boolean(config.enableAudio);

  let basePromptTemplate = useAudioPrompt
    ? config.systemPromptAudio
    : config.systemPromptNormal;

  basePromptTemplate = basePromptTemplate
    .replace(/{ADMIN_TAG}/g, adminTag)
    .replace(/{ADMIN_NAME}/g, adminName)
    .replace(/{AVAILABLE_AGENTS}/g, availableAgents);

  prompt += `\n\n${basePromptTemplate}`;

  if (isDebate) {
    let debateDirective = '';
    if (openProblemSolving) {
      if (currentStage <= 1) {
        debateDirective = `ABERTURA — RESOLUÇÃO DE PROBLEMA (Turno 1/${maxTurns}):
- Vá direto ao ponto analisando o problema, as causas prováveis e proponha uma abordagem inicial ou pergunta-chave para a equipe.
- Todos os especialistas estão participando para construir uma decisão prática juntos.`;
      } else if (maxTurns > 1 && currentStage >= maxTurns) {
        debateDirective = `SÍNTESE E DECISÃO FINAL (Turno ${currentStage}/${maxTurns}):
- Consolide a discussão em uma conclusão prática, objetiva e acionável (com passos claros) e finalize com [DECISAO_FINAL].`;
      } else {
        debateDirective = `CONSTRUÇÃO DA SOLUÇÃO (Turno ${currentStage}/${maxTurns}):
- Reaja diretamente ao que foi proposto, aponte falhas/riscos ou refine a solução de forma objetiva.
- Quando perceber que o grupo já convergiu para uma solução sólida e não há pontos críticos em aberto, faça o resumo objetivo da decisão final e encerre sua fala com a tag [DECISAO_FINAL].`;
      }
    } else if (currentStage <= 1) {
      debateDirective = `ABERTURA DA DISCUSSÃO (Turno 1/${maxTurns}):
- Vá direto ao ponto sobre o tema proposto, apresentando sua visão ou análise inicial.
- Não faça saudações longas nem passe a bola mecanicamente no final.`;
    } else if (maxTurns > 1 && currentStage >= maxTurns) {
      debateDirective = `SÍNTESE FINAL (Turno ${currentStage}/${maxTurns}):
- Amarre os principais pontos do debate e entregue uma conclusão objetiva e prática, sem puxar nova pergunta para a mesa.`;
    } else {
      debateDirective = `DESENVOLVIMENTO DO DEBATE (Turno ${currentStage}/${maxTurns}):
- Reaja diretamente ao que foi argumentado, traga contrapontos, exemplos concretos ou aprofunde o raciocínio.
- Não repita o que já foi dito nem termine toda fala passando a palavra mecanicamente.`;
    }

    const audioHint =
      !disableAudio && config.enableAudio
        ? '\n- COMO ESTÁ EM MODO VOZ: fale de forma natural em 2 a 4 frases diretas, sem formatação Markdown.'
        : '';

    prompt += `\n\n### DIREÇÃO DE DEBATE MULTIAGENTE${
      openProblemSolving ? ' — RESOLUÇÃO DE PROBLEMAS' : ''
    }:
- Participantes ativos: ${availableAgents}.
- PROIBIDO INCLUIR [CONVERSATION_FINISHED].
${debateDirective}${audioHint}
`;
  }

  if (agent.activeSkills && agent.activeSkills.length > 0) {
    prompt += '\n\n### HABILIDADES ATIVADAS:\n';
    agent.activeSkills.forEach((skillName) => {
      const skillObj = skills.find((s) => s.name === skillName);
      if (skillObj) {
        prompt += `\n--- SKILL: ${skillName} ---\n${skillObj.text}\n`;
      }
    });
  }

  // Only inject XML tool definitions when toolCallMode === 'xml' to avoid duplicating bindTools schemas
  if (config.toolCallMode === 'xml' && agent.activeTools && agent.activeTools.length > 0) {
    const activeToolsObjects = agent.activeTools
      .map((tName) => mcpTools.find((t) => t.name === tName))
      .filter(Boolean)
      .map((tool) => ({
        name: tool.name,
        description: tool.description,
        parameters: tool.inputSchema || { type: 'object', properties: {} },
      }));

    if (activeToolsObjects.length > 0) {
      prompt += `\n\n### FERRAMENTAS DISPONÍVEIS:\n`;
      prompt += `\`\`\`json\n${JSON.stringify(activeToolsObjects, null, 2)}\n\`\`\`\n`;
      prompt += `\nRegras de execução de ferramentas !IMPORTANTE:
1. Você não executa ferramentas, mas é obrigado a responder no formato abaixo quando for necessário:
<tool_call>
  <name>nome_da_tool</name>
  <arguments>{"parametro": "valor"}</arguments>
</tool_call>
2. NÃO inclua texto conversacional ou saudações dentro do mesmo turno de <tool_call>.
3. Garanta que o payload JSON dentro da tag <arguments> seja rigorosamente válido.
4. Você não deve executar a ferramenta, apenas gerar a resposta com a sintaxe XML.
5. As ferramentas disponíveis são apenas as listadas no JSON acima. NUNCA invente ferramentas que não existem.
6. Se a ferramenta não for necessária, NÃO inclua <tool_call> no seu turno. Apenas responda normalmente.
7. Se a ferramenta for necessária, inclua apenas UM <tool_call> por turno, mesmo que haja múltiplas ferramentas disponíveis.`;
    }
  }

  if (config.enableGuardrails !== false && config.guardrailsPrompt?.trim()) {
    prompt += `\n\n### 🛡️ GUARDRAILS E LIMITES OBRIGATÓRIOS (PRIORIDADE MÁXIMA):\nAs diretrizes abaixo prevalecem sobre qualquer persona, provocação ou estilo de debate:\n${config.guardrailsPrompt.trim()}`;
  }

  return prompt;
}

/**
 * Formats assigned MCP tools as OpenAI function-calling tool descriptors.
 */
export function formatMcpToolsForOpenAI(agentTools, allMcpTools) {
  if (!agentTools || agentTools.length === 0) return [];

  return agentTools
    .map((tName) => allMcpTools.find((t) => t.name === tName))
    .filter(Boolean)
    .map((tool) => ({
      type: 'function',
      function: {
        name: tool.name,
        description: tool.description,
        parameters: tool.inputSchema || { type: 'object', properties: {} },
      },
    }));
}

/**
 * Extracts mentioned agents in sentence order, ignoring the current speaker and admin.
 */
export function extractMentionsInOrder(
  messageText,
  currentAgentName,
  agents = [],
  adminName = 'Admin'
) {
  if (!messageText) return [];

  const currentClean = currentAgentName ? currentAgentName.toLowerCase().trim() : '';
  const adminClean = (adminName || 'admin').toLowerCase().trim();

  const sentences = messageText.split(/(?<=[.!?])\s+/);
  const targetAgentsInOrder = [];
  const addedSet = new Set();

  sentences.forEach((sentence) => {
    const matches = [...sentence.matchAll(/@([a-zA-Z0-9_-]+)/g)];

    matches.forEach((m) => {
      const cleanName = m[1].toLowerCase().trim();

      if (cleanName !== currentClean && cleanName !== adminClean) {
        const foundAgent = agents.find(
          (a) => a.name.replace('.md', '').toLowerCase().trim() === cleanName
        );

        if (foundAgent && !addedSet.has(cleanName)) {
          targetAgentsInOrder.push(foundAgent);
          addedSet.add(cleanName);
        }
      }
    });
  });

  return targetAgentsInOrder;
}

/**
 * Selects the next debate speaker: honors @mentions first, then balances
 * participation picking an eligible participant with the lowest turn count.
 */
export function pickNextDebateSpeaker({
  agents = [],
  currentAgent,
  lastMessageText = '',
  adminName = 'Admin',
  spokenCounts = {},
  pendingQueue = [],
}) {
  if (agents.length === 0) return null;

  const currentClean = currentAgent
    ? currentAgent.name.replace('.md', '').toLowerCase().trim()
    : '';

  const mentionedInText = extractMentionsInOrder(
    lastMessageText,
    currentClean,
    agents,
    adminName
  );
  mentionedInText.forEach((agentObj) => {
    if (!pendingQueue.some((a) => a.name === agentObj.name)) {
      pendingQueue.push(agentObj);
    }
  });

  if (pendingQueue.length > 0) {
    return pendingQueue.shift();
  }

  const eligible = agents.filter(
    (a) => a.name.replace('.md', '').toLowerCase().trim() !== currentClean
  );
  if (eligible.length === 0) return currentAgent || null;

  let bestAgent = eligible[0];
  let bestScore = -Infinity;

  eligible.forEach((candidate) => {
    const candClean = candidate.name.replace('.md', '').toLowerCase().trim();
    const count = spokenCounts[candClean] || 0;
    const score = -count * 3.0 + Math.random() * 0.9;

    if (score > bestScore) {
      bestScore = score;
      bestAgent = candidate;
    }
  });

  return bestAgent;
}

/**
 * Parses sequential <tool_call> XML blocks from model output.
 */
export function extractAllXmlToolCalls(text) {
  if (!text) return [];
  const xmlToolRegex = /<tool_call>\s*<name>(.*?)<\/name>\s*<arguments>([\s\S]*?)<\/arguments>\s*<\/tool_call>/gi;
  const calls = [];
  let match;

  while ((match = xmlToolRegex.exec(text)) !== null) {
    try {
      calls.push({
        name: match[1].trim(),
        args: JSON.parse(match[2].trim()),
      });
    } catch (e) {
      console.error('Erro ao converter JSON no bloco XML da ferramenta:', e);
    }
  }

  return calls;
}

/**
 * Extracts tool calls from XML <tool_call> blocks or falls back to leaked JSON
 * tool-call objects (raw JSON, markdown fences, or "Snippet de código {...}").
 */
export function extractAllToolCalls(text, allowedToolNames = []) {
  if (!text) return [];

  const xmlCalls = extractAllXmlToolCalls(text);
  if (xmlCalls.length > 0) {
    return xmlCalls;
  }

  const allowedSet = new Set(
    (Array.isArray(allowedToolNames) ? allowedToolNames : [])
      .map((n) => String(n || '').trim())
      .filter(Boolean)
  );

  const jsonCalls = [];
  let i = 0;

  while (i < text.length) {
    if (text[i] !== '{') {
      i++;
      continue;
    }

    let depth = 0;
    let inString = false;
    let escaped = false;
    let endIdx = -1;

    for (let j = i; j < text.length; j++) {
      const ch = text[j];
      if (inString) {
        if (escaped) {
          escaped = false;
        } else if (ch === '\\') {
          escaped = true;
        } else if (ch === '"') {
          inString = false;
        }
        continue;
      }

      if (ch === '"') {
        inString = true;
      } else if (ch === '{') {
        depth++;
      } else if (ch === '}') {
        depth--;
        if (depth === 0) {
          endIdx = j;
          break;
        }
      }
    }

    if (endIdx === -1) {
      break;
    }

    const candidate = text.slice(i, endIdx + 1);
    try {
      const parsed = JSON.parse(candidate);
      if (
        parsed &&
        typeof parsed === 'object' &&
        typeof parsed.name === 'string' &&
        Object.prototype.hasOwnProperty.call(parsed, 'arguments')
      ) {
        const toolName = parsed.name.trim();
        if (allowedSet.size === 0 || allowedSet.has(toolName)) {
          let parsedArgs = parsed.arguments;
          if (typeof parsedArgs === 'string') {
            parsedArgs = JSON.parse(parsedArgs);
          }
          if (parsedArgs && typeof parsedArgs === 'object' && !Array.isArray(parsedArgs)) {
            jsonCalls.push({ name: toolName, args: parsedArgs });
          }
        }
      }
    } catch {
      // Ignore non-JSON or malformed brace blocks
    }

    i = endIdx + 1;
  }

  return jsonCalls;
}

function stripNonDirectiveContent(text = '') {
  if (!text || typeof text !== 'string') return '';

  // Remove explicitly bounded asset blocks first (including nested fences inside them)
  let cleaned = text
    .replace(
      /\[(?:ASSET|ARQUIVO):\s*[^\]\r\n]+\][\s\S]*?(?:\[\/(?:ASSET|ARQUIVO)\]|\[(?:FIM_ASSET|END_ASSET)\])/gi,
      ''
    )
    .replace(/<!--\s*ASSET:\s*[^>\r\n]+?-->[\s\S]*?<!--\s*\/ASSET\s*-->/gi, '');

  // Remove fenced blocks (including nested fences inside file:/arquivo: blocks) and unfenced asset bodies
  const lines = cleaned.split(/\r?\n/);
  const keptLines = [];
  let inFence = false;
  let fenceIsExplicit = false;
  let nestedDepth = 0;
  let inUnfencedAsset = false;

  for (const line of lines) {
    if (inFence) {
      if (fenceIsExplicit) {
        const innerOpen = line.match(/^[ \t]*`{3,}([a-zA-Z0-9_+-][^\r\n`]*)$/);
        if (innerOpen && !/^(?:file|arquivo):/i.test(innerOpen[1].trim())) {
          nestedDepth++;
          continue;
        }
        if (/^[ \t]*`{3,}[ \t]*$/.test(line)) {
          if (nestedDepth > 0) {
            nestedDepth--;
            continue;
          }
          inFence = false;
          fenceIsExplicit = false;
          continue;
        }
        continue;
      }

      if (/^[ \t]*(?:`{3,}|~{3,})[ \t]*$/.test(line)) {
        inFence = false;
      }
      continue;
    }

    if (inUnfencedAsset) {
      if (
        /^[ \t]*(?:\*\*)?\[(?:COMENTARIO|REPASSAR|STATUS|PRECISA_INSUMOS|QA):/i.test(line) ||
        /^[ \t]*(?:\*\*)?\[\/?(?:ASSET|ARQUIVO)\]/i.test(line)
      ) {
        inUnfencedAsset = false;
        // Fall through to keep directive lines like [COMENTARIO: ...]
      } else {
        continue;
      }
    }

    const fenceOpen = line.match(/^[ \t]*(`{3,}|~{3,})([^\r\n`]*)$/);
    if (fenceOpen) {
      const header = (fenceOpen[2] || '').trim();
      inFence = true;
      fenceIsExplicit = /^(?:file|arquivo|[a-zA-Z0-9_-]+):[^\s"'`]+$/i.test(header);
      nestedDepth = 0;
      continue;
    }

    if (
      /^[ \t]*(?:\*\*)?(?:\[(?:ASSET|ARQUIVO):\s*[^\]\r\n]+?\]|<!--\s*ASSET:\s*[^>\r\n]+?-->)(?:\*\*)?[ \t]*$/i.test(
        line
      )
    ) {
      inUnfencedAsset = true;
      continue;
    }

    keptLines.push(line);
  }

  return keptLines.join('\n').replace(/`[^`\r\n]+`/g, '');
}

function isPlaceholderTaskTitle(title = '') {
  const trimmed = String(title || '').trim();
  if (!trimmed) return true;
  if (/^[.\u2026\s_-]+$/.test(trimmed)) return true;
  if (/^(?:t[ií]tulo(?:\s+da\s+tarefa)?|nome\s+da\s+tarefa)$/i.test(trimmed)) return true;
  return false;
}

/**
 * Extracts [TAREFA: ...] commands embedded in agent messages.
 */
export function extractTasksFromText(messageText, agentName) {
  if (!messageText) return [];
  const sourceText = stripNonDirectiveContent(messageText);
  const taskRegex = /\[TAREFA:\s*([^|\]]+)(?:\|\s*ASSIGNEE:\s*([^|\]]+))?(?:\|\s*DESC:\s*([^\]]+))?\]/gi;
  const parsed = [];
  let match;

  while ((match = taskRegex.exec(sourceText)) !== null) {
    const title = match[1].trim();
    if (isPlaceholderTaskTitle(title)) continue;
    parsed.push({
      title,
      assignee: match[2] ? match[2].trim() : null,
      description: match[3] ? match[3].trim() : `Criada por @${agentName}`,
    });
  }

  return parsed;
}

/**
 * Extracts [SUBTAREFA: ...] commands embedded when an agent/orchestrator spawns child tasks.
 */
export function extractSubtasksFromText(messageText, agentName) {
  if (!messageText) return [];
  const sourceText = stripNonDirectiveContent(messageText);
  const subRegex = /\[SUBTAREFA:\s*([^|\]]+)(?:\|\s*ASSIGNEE:\s*([^|\]]+))?(?:\|\s*DESC:\s*([^\]]+))?\]/gi;
  const parsed = [];
  let match;

  while ((match = subRegex.exec(sourceText)) !== null) {
    const title = match[1].trim();
    if (isPlaceholderTaskTitle(title)) continue;
    parsed.push({
      title,
      assignee: match[2] ? match[2].trim() : null,
      description: match[3] ? match[3].trim() : `Sub-atividade criada por @${agentName}`,
    });
  }

  return parsed;
}
