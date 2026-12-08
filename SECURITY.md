# Política de Segurança / Security Policy

## Versões Suportadas

| Versão / Branch | Suporte de Segurança |
|---|---|
| `main` (última release) | ✅ Suportada |

## Modelo de Segurança (100% Local-First / BYOK)

A **Central de Agentes** é uma aplicação client-side sem backend intermediário:

- Chaves de API (`API Key`, `GitHub Token`) nunca são armazenadas em texto puro no navegador: são persistidas apenas de forma criptografada com senha local (derivação de chave + cifra autenticada) e mantidas somente na memória da aba ativa após o login.
- Histórico de chat, tarefas e preferências não sensíveis permanecem exclusivamente no navegador do usuário (`localStorage` e `IndexedDB`), sem backend intermediário.
- Cabeçalhos de proteção HTTP (`CSP`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`) são aplicados na imagem Docker/Nginx oficial.

## Verificações Automatizadas

Este repositório executa verificações contínuas via GitHub Actions:

- **SAST:** CodeQL + Semgrep OSS
- **SCA, Segredos e Docker:** Trivy + Dependabot
- **DAST:** OWASP ZAP Baseline contra o container Nginx em execução

## Como Reportar uma Vulnerabilidade

Por favor, **não abra issues públicas** para relatar falhas de segurança.

Utilize o recurso privado **Security → Advisories → Report a vulnerability** diretamente na aba de segurança deste repositório no GitHub. Responderemos o quanto antes com a análise e correção.
