# Central de Agentes

[![Security (SAST / SCA / DAST)](https://github.com/waltercassiano/central-de-agentes/actions/workflows/security.yml/badge.svg)](https://github.com/waltercassiano/central-de-agentes/actions/workflows/security.yml)
[![Deploy to GitHub Pages](https://github.com/waltercassiano/central-de-agentes/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/waltercassiano/central-de-agentes/actions/workflows/deploy-pages.yml)

Mesa multiagente **100% local-first no navegador** orientada a `@menções`, personas e skills em **Markdown no Git**, ferramentas **MCP via SSE** e **Kanban integrado** — sem precisar desenhar fluxogramas rígidos de caixinhas e setas.

---

## Por que usar?

Em vez de amarrar agentes em grafos complexos para trabalho colaborativo, a Central funciona como um canal de equipe:

- **Conversa orgânica por `@menções`**: chame `@arquiteto`, `@critico`, `@orquestrador` ou `@revisor` e deixe os agentes colaborarem entre si em encadeamento automático ou em modo **Debate**.
- **Agentes & Skills em Markdown (`Agents.md` / `SKILL.md`)**: versionáveis no Git. Já vem com **4 agentes e 2 skills de demonstração** prontos ao abrir, e permite sincronizar qualquer repositório público ou privado do GitHub.
- **MCP (Model Context Protocol) plugável por agente**: conecte um servidor MCP SSE e ative ferramentas individuais por agente com um clique. Suporta chamadas nativas (`bindTools`), modo **XML (`<tool_call>`)** e fallback automático para JSON.
- **Kanban com Fila, Sub-tarefas, Assets e QA**: converta conclusões do chat em cards (`[TAREFA: ...]`), quebre demandas em `[SUBTAREFA: ...]`, gere arquivos embutidos (`[ASSET: ...]`, ` ```file:...``` `) e rode auditoria automática de Qualidade (QA).
- **Rotinas Agendadas (`⏰ Rotinas`)**: criação automática de tarefas periódicas no Kanban (intervalo, diário ou semanal) com memória da última execução e consolidação de período.
- **Login Local e Proteção de Chaves**: tela de primeiro acesso e proteção criptografada da API Key e GitHub Token no navegador (com modos **Login com Senha**, **Somente Sessão** ou **Local Direto**).
- **Privacidade Total (BYOK — Bring Your Own Key)**: sem backend intermediário. Chaves de API, histórico de chat, cards e arquivos anexados ficam salvos exclusivamente no seu navegador (`localStorage` + `IndexedDB`). Compatível com qualquer endpoint OpenAI-compatível (**OpenAI, OpenRouter, Groq, Ollama, LM Studio**, etc.).
- **Voz opcional (Web Speech API)**: leitura automática das respostas, ditado por voz direto no navegador e prévia/teste de voz por agente.

---

## Interface

### Mesa Multiagente (`💬 Mesa / Chat`)

Canal de conversa com `@menções`, painel lateral de **Skills** e **MCP Tools** à esquerda e inspeção do **Agente Selecionado** (skills vinculadas, ferramentas MCP e *System Prompt Compilado* em tempo real) à direita:

![Mesa Multiagente — Chat, Skills, MCP Tools e System Prompt Compilado](./docs/images/mesa-chat.png)

### Quadro Kanban (`📋 Kanban`)

Gerenciamento de tarefas em colunas (**A Fazer**, **Aguardando**, **Em Execução**, **Qualidade**, **Concluídas**) com fila automática, agente de **QA** selecionável e exportação em JSON/Markdown:

![Quadro Kanban com Fila e QA](./docs/images/kanban.png)

### Configurações Local-First (`⚙️ Configs`)

Configuração de **MCP SSE**, **GitHub Personal Token / Repositório**, **Endpoint OpenAI-compatível**, **API Key** e **System Prompts** — tudo salvo apenas no navegador:

![Modal de Configurações Local-First](./docs/images/configs.png)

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

## Como adicionar Skills e Ferramentas MCP a um Agente

Você pode personalizar cada agente separadamente direto pela interface da aba **💬 Mesa / Chat**, sem precisar editar código. As vinculações ficam salvas por agente no `localStorage` do navegador.

### 1. Adicionando uma Skill a um Agente

1. No painel direito (**🤖 AGENTE SELECIONADO**), clique no agente desejado (ex.: `arquiteto`).
2. No painel esquerdo (**⚡ SKILLS (GITHUB)**), clique no card da skill que deseja ativar (ex.: `analise-critica`).
3. A skill passa a aparecer como chip em **Skills Vinculadas** (`analise-critica ✕`) e o conteúdo do seu `SKILL.md` é injetado automaticamente no **System Prompt Compilado** daquele agente *(como mostrado no print da [Mesa Multiagente](#mesa-multiagente--mesa--chat))*.
4. Para remover a skill do agente, basta clicar no chip `analise-critica ✕` dentro de **Skills Vinculadas**.

> **Dica:** para usar suas próprias skills, crie arquivos `skills/<nome-da-skill>/SKILL.md` no seu repositório GitHub e clique em **🔄 Git Sync** no topo da tela.

### 2. Adicionando Ferramentas MCP (SSE) a um Agente

1. Abra **⚙️ Configs** e preencha **URL do Servidor MCP SSE** com o endereço base do seu servidor MCP (ex.: `http://localhost:3002` — o cliente conecta automaticamente em `/sse`).
2. Escolha o **Modo de Tool Calling MCP**:
   - **Nativo (`bindTools`)**: recomendado para modelos com suporte nativo a *function calling*.
   - **XML (`<tool_call>`)**: ideal para modelos locais ou proxies que não expõem `tool_calls` estruturado (inclui fallback automático para JSON vazado no texto).
3. Salve as configurações e clique em **🔄** na seção **🛠️ MCP TOOLS** (painel esquerdo) para descobrir as ferramentas expostas pelo servidor.
4. No painel direito (**🤖 AGENTE SELECIONADO**), selecione o agente que deve ter acesso à ferramenta e clique no card da tool desejada em **🛠️ MCP TOOLS** para ativá-la:
   - A tool fica destacada em ciano com o selo **Ativo**.
   - Ela passa a aparecer como chip (`🛠️ nome_da_tool ✕`) em **Ferramentas MCP Nativas** no painel direito.
   - Para desvincular, clique novamente no card da tool à esquerda ou no chip `✕` à direita.

#### Exemplo ilustrativo

Suponha que você rode um servidor MCP SSE local em `http://localhost:3002` expondo duas ferramentas: `buscar_documentacao` e `consultar_status`.

- Ao clicar em **🔄** em **🛠️ MCP TOOLS**, as duas tools aparecem listadas no painel esquerdo.
- Selecionando `@arquiteto` em **🤖 AGENTE SELECIONADO** e clicando em `buscar_documentacao`, apenas o `@arquiteto` recebe essa ferramenta no contexto e consegue invocá-la quando mencionado no chat, enquanto `@critico` e `@revisor` continuam sem acesso a ela.

---

## Segurança (SAST, SCA e DAST)

O repositório conta com pipeline automatizada no GitHub Actions ([`.github/workflows/security.yml`](./.github/workflows/security.yml)), relatórios visuais na aba **Security** / **Actions** e política em [`SECURITY.md`](./SECURITY.md):

- **SAST:** **CodeQL** + **Semgrep OSS** (`p/javascript`, `p/react`, `p/security-audit`, `p/secrets`)
- **SCA, Segredos e Docker:** **Trivy** + **Dependabot** semanal (`npm`, `docker`, `github-actions`)
- **DAST:** **OWASP ZAP Baseline** executado contra o container Nginx oficial em execução (com cabeçalhos `CSP`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy` e `Permissions-Policy`)

Para rodar os mesmos scanners localmente via Docker (os relatórios são salvos em `security-reports/`):

```bash
npm run security:sast   # Semgrep OSS
npm run security:sca    # Trivy (CVEs, segredos e Dockerfile)
npm run security:dast   # OWASP ZAP Baseline (com o container rodando na porta 5174)
```

---

## Licença

Distribuído sob a licença [MIT](./LICENSE).
