# 🤖 Guia e Regras para Agentes Autônomos de Código (AGENTS.md)

Este documento contém as regras fundamentais, a visão geral da arquitetura e as restrições operacionais que devem ser rigorosamente seguidas por todos os agentes de Inteligência Artificial que trabalharem neste repositório.

---

## ⚖️ LEI NÃO NEGOCIÁVEL DE FLUXO E VERSIONAMENTO

Como lei absoluta e inquestionável deste projeto, todo e qualquer agente autônomo que interagir com o repositório deve seguir rigorosamente a seguinte sequência de ações em toda iteração de desenvolvimento:
1. **Planejamento de Mudanças**: Criar ou atualizar o plano de implementação em `implementation_plan.md` sob o diretório de artefatos.
2. **Organização de Tarefas**: Criar ou atualizar a lista de tarefas em `task.md` e também sob o diretório do repositório em `/todo/plans/` e `/todo/tasks/`, garantindo que estejam interligadas por meio de índices.
3. **Registro do Progresso**: Gerar/atualizar o walkthrough das alterações (`walkthrough.md`) detalhando todos os avanços realizados.
4. **Versionamento de Entregas**: Complementar as alterações versionando no arquivo `CHANGELOG.md` na raiz do projeto, enfatizando o "powergain" obtido pelas novas funcionalidades.
5. **Revisão dos Portais**: Atualizar o arquivo `README.md` (e os correspondentes em português e inglês `README-pt.md` e `README-en.md`) com as novidades da versão.
6. **Atualização da Documentação**: Revisar e enriquecer os arquivos da pasta `/docs/*`, garantindo sua tradução e referenciamento cruzado no Obsidian.
7. **Marcação e Distribuição no Git**: Gerar tags para cada nova versão entregue (ex: `git tag -a v1.3.0 -m "Release v1.3.0"`) e realizar o push do commit e da tag para o repositório remoto para permitir rollbacks e recuperação ágil em caso de incidentes.

Toda documentação principal e arquivos `README` devem manter versões bilíngues usando os sufixos `-pt.md` e `-en.md` (ex: `README-pt.md` e `README-en.md`) com o arquivo sem sufixo servindo de indexador (router).

---

## 📋 Regras de Ouro de Desenvolvimento

Toda e qualquer intervenção realizada no repositório por um agente de IA deve seguir estas quatro diretrizes essenciais:

### 1. Sincronização Contínua do Changelog
*   **Regra:** Após qualquer alteração de código (seja correção de bug, refinamento ou nova funcionalidade), você **DEVE** revisar e complementar o arquivo [CHANGELOG.md](file:///c:/Users/Usuário/.gemini/antigravity/scratch/food-flow-system/CHANGELOG.md).
*   **Formato:** Siga a especificação de versionamento semântico (SemVer) e agrupe as mudanças sob a versão apropriada (crie um novo bloco de versão se as alterações representarem uma nova entrega).

### 2. Manutenção Crítica da Documentação (`docs/`)
*   **Regra:** Crie ou modifique a documentação relativa a quaisquer modificações. Garanta complementar o que não existe ou está faltando sob o diretório [docs/](file:///c:/Users/Usuário/.gemini/antigravity/scratch/food-flow-system/docs/).
*   **Nova Estrutura:** O diretório `/docs` é estruturado em tópicos relativos aos papéis do ecossistema (`restaurante`, `cliente`, `motorista`, `integrador`), indexados em `docs/README.md` via links Obsidian (`[[WikiLinks]]`).
*   **Regra de Arquivamento:** **NUNCA** apague permanentemente arquivos de documentação antigos. Ao substituí-los ou alterá-los estruturalmente, mova-os para o diretório `/archived/` na raiz do repositório, que é ignorado pelo Git no `.gitignore`.

### 3. Gerenciamento e Sincronização de Tarefas (`todo/`)
*   **Regra:** Você deve manter e atualizar o diretório `/todo/` contendo planos de execução em `/todo/plans/` e checklists de tarefas em `/todo/tasks/`.
*   **Indexação:** Conecte os planos e tarefas ao índice `/todo/README.md` utilizando links estilizados do Obsidian, permitindo o acompanhamento de sprints tanto localmente quanto no painel de visualização gráfica.

### 4. Sincronização do Painel do Git (README)
*   **Regra:** Ajuste o [README.md](file:///c:/Users/Usuário/.gemini/antigravity/scratch/food-flow-system/README.md) de forma que ele seja sempre a apresentação ideal do projeto no GitHub.
*   **Conteúdo:** Inclua as funcionalidades existentes, as novas funcionalidades adicionadas e as modificações estruturais para que qualquer desenvolvedor externo entenda imediatamente o que o ecossistema é capaz de fazer.

### 5. Proteção contra Vazamento de Informações e Uso de IA Nativas
*   **Regra de Proteção (.gitignore):** Garanta que nenhuma conversa com IAs, chaves de API privadas, credenciais do Supabase, tokens temporários, arquivos locais de histórico em `/archived/` ou caches de IDE sejam expostos ao Git.
*   **Regra do SDK de IA:** Ao desenvolver scripts de automação ou inteligência artificial em Python para uso local (como o `devtools_cli.py`), utilize a biblioteca `antigravity-sdk` (instalada via `pip`). Ela se integra de forma transparente com as cotas de IA ativas no terminal do desenvolvedor (modo agente), eliminando a necessidade de expor ou configurar chaves de API manuais (`GEMINI_API_KEY`).


---

## 🏗️ Visão Geral da Arquitetura

O FoodFlow foi projetado com uma arquitetura híbrida de sincronização para garantir facilidade de teste local (sem custos) e facilidade de migração para nuvem.

### A. Camada de Sincronização Híbrida
*   **Modo Simulação Local (Realtime Local):** Utiliza a API nativa do navegador `BroadcastChannel` para enviar eventos de sincronização em tempo real entre diferentes abas abertas no mesmo computador (Cliente, Cozinha, Caixa, Garçom, Motoboy e Dono), persistindo dados localmente via `LocalStorage`. Toda a lógica do banco está concentrada em [js/database.js](file:///c:/Users/Usuário/.gemini/antigravity/scratch/food-flow-system/js/database.js).
*   **Modo Cloud (Supabase):** Implementado em [js/supabase-service.js](file:///c:/Users/Usuário/.gemini/antigravity/scratch/food-flow-system/js/supabase-service.js), escuta canais em tempo real (Postgres Changes) e lê/grava dados na nuvem caso as chaves `SUPABASE_URL` e `SUPABASE_KEY` estejam presentes no escopo global.
*   **Diretriz para Agentes:** **NUNCA** quebre a retrocompatibilidade com o Modo Simulação Local. Qualquer inserção ou alteração de dados deve funcionar perfeitamente de forma local (fallback) mesmo que a nuvem não esteja ativa.

### B. Sistema de Autenticação & Filiação de Dispositivos (MFA e Security Engine)
*   As páginas operacionais de funcionários (`waiter.html`, `kitchen.html`, `cashier.html`, `driver.html`) possuem uma tela de bloqueio inicial que exige a filiação do dispositivo via QR Code gerado pelo Dono (`owner.html`).
*   O token gerado possui assinatura de segurança e expira em 10 minutos. O processo de filiação armazena o `deviceId` no banco compartilhado e na sessão local.
*   O *Google Security Engine* roda em segundo plano em intervalos de 15 segundos nas abas dos funcionários, verificando a validade da sessão. Se o Dono revogar o dispositivo no painel administrativo, o broadcast atinge o funcionário imediatamente, forçando a desconexão e o bloqueio da interface.

### C. Módulo de Roteamento de Entregas & GPS
*   Utiliza **Leaflet.js** e **OSRM** para plotagem do mapa e cálculo de caminhos sem custos.
*   O motor de IA contido em [js/ai-engine.js](file:///c:/Users/Usuário/.gemini/antigravity/scratch/food-flow-system/js/ai-engine.js) utiliza a **Fórmula de Haversine** para calcular as geodistâncias esféricas e resolve o Problema do Caixeiro Viajante (TSP) por meio do algoritmo do **Vizinho Mais Próximo** para ordenar a sequência de paradas ótimas do entregador.
*   O geofencing calcula a distância entre a coordenada atual capturada via Geolocation API do navegador e as coordenadas do restaurante. Se for maior que 80 metros, assume que o motorista iniciou a viagem, atualizando o status da entrega.

---

## 🎨 Diretrizes de Design e UX

O ecossistema utiliza uma identidade visual premium baseada em:
1.  **Glassmorphism (Efeito Vidro):** Fundos semi-transparentes escuros (`rgba(15, 23, 42, 0.45)`) com efeito de desfoque (`backdrop-filter: blur(12px)`) e bordas suaves brilhantes (`border: 1px solid rgba(255, 255, 255, 0.08)`).
2.  **Paleta de Cores HSL Harmoniosa:** Fundo escuro profundo, tons de cinza slate/zinc para textos secundários, azul elétrico/neon e laranja de alta visibilidade para status e botões de chamada.
3.  **Responsividade Total:** Adaptável tanto para tablets/celulares de garçons e motoboys quanto para telas grandes do operador de caixa e painel administrativo do dono.
4.  **Impedir Placeholders Vazios:** Use imagens reais de bancos abertos (ex: Unsplash) ou utilize a ferramenta de geração de imagem caso novos itens de menu ou elementos de marca sejam inseridos.
