.DEFAULT_GOAL := help

COMPOSE := $(shell if docker compose version >/dev/null 2>&1; then echo "docker compose"; elif command -v docker-compose >/dev/null 2>&1; then echo "docker-compose"; else echo "docker compose"; fi)

.PHONY: help docker-up up docker-build docker-rebuild rebuild docker-down down docker-logs logs docker-ps dev build test

help: ## Exibe os comandos disponíveis
	@echo "Uso: make <comando>"
	@echo ""
	@awk 'BEGIN {FS = ":.*## "} /^[a-zA-Z0-9_.-]+:.*## / {printf "  \033[36m%-16s\033[0m %s\n", $$1, $$2}' $(MAKEFILE_LIST)

docker-up: ## Faz build da imagem e sobe o container em background
	$(COMPOSE) up -d --build

up: docker-up

docker-build: ## Apenas realiza o build da imagem Docker
	$(COMPOSE) build

docker-rebuild: ## Rebuild completo sem cache e recria o container
	$(COMPOSE) build --no-cache
	$(COMPOSE) up -d --force-recreate

rebuild: docker-rebuild

docker-down: ## Para e remove os containers do Docker Compose
	$(COMPOSE) down

down: docker-down

docker-logs: ## Acompanha os logs do container em tempo real
	$(COMPOSE) logs -f

logs: docker-logs

docker-ps: ## Mostra o status dos containers
	$(COMPOSE) ps

dev: ## Inicia o servidor de desenvolvimento Vite
	npm run dev

build: ## Gera o build de produção Vite
	npm run build

test: ## Executa os testes automatizados
	npm test
