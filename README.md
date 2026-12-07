# Central de Agentes

Mesa multiagente **100% local-first no navegador** orientada a `@menções`, personas e skills em **Markdown no Git**, ferramentas **MCP via SSE** e **Kanban integrado** — sem precisar desenhar fluxogramas rígidos de caixinhas e setas.

---

## Por que usar?

Em vez de amarrar agentes em grafos complexos para trabalho colaborativo, a Central funciona como um canal de equipe:

- **Conversa orgânica por `@menções`**: chame `@arquiteto`, `@critico`, `@orquestrador` ou `@revisor` e deixe os agentes colaborarem entre si em encadeamento automático ou em modo **Debate**.
- **Agentes & Skills em Markdown (`Agents.md` / `SKILL.md`)**: versionáveis no Git. Já vem com **4 agentes e 2 skills de demonstração** prontos ao abrir, e permite sincronizar qualquer repositório público ou privado do GitHub.
- **MCP (Model Context Protocol) plugável por agente**: conecte um servidor MCP SSE e ative ferramentas individuais por agente com um clique. Suporta chamadas nativas (`bindTools`), modo **XML (`<tool_call>`)** e fallback automático para JSON.
- **Kanban com Fila, Sub-tarefas, Assets e QA**: converta conclusões do chat em cards (`[TAREFA: ...]`), quebre demandas em `[SUBTAREFA: ...]`, gere arquivos embutidos (` ```file:...``` `) e rode auditoria automática de Qualidade (QA).
- **Privacidade Total (BYOK — Bring Your Own Key)**: sem backend intermediário. Chaves de API, histórico de chat, cards e arquivos anexados ficam salvos exclusivamente no seu navegador (`localStorage` + `IndexedDB`). Compatível com qualquer endpoint OpenAI-compatível (**OpenAI, OpenRouter, Groq, Ollama, LM Studio**, etc.).
- **Voz opcional (Web Speech API)**: leitura automática das respostas e ditado por voz direto no navegador.

---

## Como rodar

### 1. Localmente (Node.js 20+)

```bash
npm install
npm run dev
```

Acesse `http://localhost:5174`.

### 2. Produção com Docker + Nginx

```bash
docker compose up -d --build
```

O container sobe o bundle otimizado servido via Nginx em `http://localhost:5174`.

### 3. GitHub Pages (deploy automático)

O repositório já inclui o workflow [`.github/workflows/deploy-pages.yml`](./.github/workflows/deploy-pages.yml) configurado com caminhos relativos (`base: './'`). Para publicar:

1. Faça push para a branch `main`.
2. No GitHub, acesse **Settings → Pages** e em **Build and deployment → Source** selecione **GitHub Actions**.
3. O site ficará disponível em `https://<seu-usuario>.github.io/<nome-do-repo>/` e será atualizado automaticamente a cada push na `main` (ou manualmente via **Actions → Deploy to GitHub Pages → Run workflow**).

> **Nota sobre HTTPS:** APIs na nuvem (OpenAI, OpenRouter, Groq, GitHub) e voz (Web Speech API) funcionam normalmente no GitHub Pages. Para conectar a serviços locais (`http://localhost:...`, como Ollama ou servidor MCP local), libere CORS para a origem `https://<seu-usuario>.github.io` no serviço local; para endpoints HTTP em IPs da rede local, prefira rodar localmente ou via Docker.

### 4. Outros hosts estáticos (Vercel / Cloudflare Pages / Netlify)

Como a aplicação é 100% client-side:
- **Build command**: `npm run build`
- **Output directory**: `dist`

---

## Estrutura de Agentes e Skills no GitHub

Para carregar seu próprio time de agentes a partir de um repositório GitHub (público ou privado), configure `usuario/repositorio` em **⚙️ Configs** seguindo esta estrutura:

```text
seu-repo/
├── agents/
│   ├── orquestrador/
│   │   └── Agents.md
│   ├── arquiteto/
│   │   └── Agents.md
│   └── revisor/
│       └── Agents.md
└── skills/
    ├── analise-critica/
    │   └── SKILL.md
    └── planejamento-kanban/
        └── SKILL.md
```

*(Veja os exemplos incluídos nas pastas [`agents/`](./agents) e [`skills/`](./skills) deste repositório.)*

### Repositório privado (GitHub Personal Token)

Para repositórios **públicos**, o token é opcional. Para conectar um repositório **privado**, gere um Personal Access Token (PAT) no GitHub e informe-o em **⚙️ Configs → GitHub Personal Token** junto com o campo **Repositório GitHub** (`usuario/repositorio`):

1. No GitHub, acesse **Settings → Developer settings → Personal access tokens**.
2. Crie um **Fine-grained token** *(recomendado)*:
   - Em **Repository access**, selecione **Only select repositories** e escolha o repositório dos seus agentes.
   - Em **Permissions → Repository permissions**, marque **Contents: Read-only**.
   - *(Alternativa: em **Tokens (classic)**, utilize o escopo `repo`.)*
3. Cole o token gerado no campo **GitHub Personal Token** em **⚙️ Configs** e salve.

> **Privacidade:** assim como a API Key do LLM, o token do GitHub fica salvo exclusivamente no `localStorage` do seu navegador e é enviado diretamente à API do GitHub (`Authorization: Bearer`), sem backend intermediário. As branches `main` e `master` são detectadas automaticamente.

---

## Ferramentas MCP (SSE)

1. Informe a URL base do seu servidor MCP SSE nas configurações (ex.: `http://localhost:3002`, o cliente conecta em `/sse`).
2. As tools descobertas aparecem no painel lateral **🛠️ MCP TOOLS** — clique para vincular/desvincular por agente.
3. Escolha o modo de execução em **⚙️ Configs → Modo de Tool Calling MCP**:
   - **Nativo (`bindTools`)**: recomendado para modelos com suporte nativo a *function calling*.
   - **XML (`<tool_call>`)**: ideal para modelos locais ou proxies que não expõem `tool_calls` estruturado (inclui fallback automático para JSON vazado no texto).

---

## Licença

Distribuído sob a licença [MIT](./LICENSE).
