# Plano de Execução Aprovado - FoodFlow Docs, CLI e Obsidian

Este documento registra o plano de execução aprovado para a reestruturação da documentação e infraestrutura de desenvolvimento do ecossistema FoodFlow.

## 1. Diretório `/archived/`
- Arquivos de documentação antigos da raiz de `/docs/` serão movidos para `/archived/` localmente.
- O diretório `/archived/` é ignorado pelo Git no `.gitignore`.
- Uma diretriz no `AGENTS.md` impede que agentes deletem arquivos de documentação definitivamente, instruindo a movê-los para `/archived/`.

## 2. Nova Estrutura de Documentação `/docs/`
Mapeamento por tópicos relativos de negócios e papéis técnicos:
- `/docs/README.md` (Índice central com [[WikiLinks]] do Obsidian)
- `/docs/relatorio_executivo.md` (Visão de negócios, métricas, e proposta estratégica do Google Pay)
- `/docs/restaurante/` (Dispositivos, Caixas, Dono, Cozinha, Garçom)
- `/docs/cliente/` (Pedido, Checkout, Nominatim, Foody AI)
- `/docs/motorista/` (GPS, Roteiro TSP, Combustível, Produtividade)
- `/docs/integrador/` (Arquitetura, Sync realtime, Builds Electron/Capacitor, Deploy Jules)

## 3. CLI de Desenvolvimento (`devtools_cli.py`)
- Script interativo em Python que automatiza o fluxo de desenvolvimento local (linting, builds, sincronização Capacitor).
- Utiliza a biblioteca `antigravity-sdk` (instalável via `pip install antigravity-sdk`) para acessar inteligência artificial do Gemini usando as credenciais e cotas premium do desenvolvedor nativamente, dispensando configuração de chaves de API.

## 4. Link no Obsidian
- Configuração de um Directory Junction do Windows ligando a pasta física `docs/` ao ObsidianVault do desenvolvedor.
