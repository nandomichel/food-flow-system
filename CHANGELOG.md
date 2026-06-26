# 📝 Changelog - FoodFlow

Todas as alterações notáveis neste projeto serão documentadas neste arquivo com base nas especificações de versionamento semântico (SemVer).

---

## [2.0.0] - 2026-06-26

### ✨ Funcionalidades Adicionadas & Ajustes (Powergain)
*   **Fundações de Nuvem e Sincronização Realtime (`js/sync-engine.js`)**: Criação da engine de sincronização baseada em cache write-through e fila outbox no LocalStorage para garantir resiliência offline-first sem quebrar a emulação de banco local (`js/database.js`).
*   **Interface de Pagamento Unificada (`js/payments/payment-gateway.js`)**: Implementação de contrato abstrato e desacoplado que define as assinaturas comuns para operadoras de pagamento, permitindo a substituição ágil do gateway.
*   **Provedor Iugu Integrado (`js/payments/iugu-provider.client.js`, `js/payments/iugu-provider.server.js`)**: Integração completa da Iugu para faturamento e processamento (cartão de crédito com split de tarifas e PIX dinâmico), suportando regras de comissão (12% da plataforma e restante para subconta do lojista) de forma segura separando lógica client-side (tokenização PCI-compliant) e server-side (chave secreta).
*   **Segurança e Arquitetura do Front-end (`docs/integrador/adr-0003-entrega-e-seguranca-front*.md`)**: Proposição do ADR-0003 detalhando o plano de endurecimento da entrega de front-end: SRI (Subresource Integrity), CSP com nonce de borda, Trusted Types e políticas de controle (WAF/rate-limit).
*   **Infraestrutura e Migrações de Produção (`infra/`, `js/migrations/`)**: Implementação do script de migrações (`infra/apply-migrations.sh`) e arquivos de backup com suporte a docker-compose e configuração Caddyfile (`infra/Caddyfile`) para deploy em ambiente de produção com SSL automático.

---

## [1.3.0] - 2026-06-14

### ✨ Funcionalidades Adicionadas & Ajustes (Powergain)
*   **Modo Claro/Escuro Universal (`js/theme-toggle.js`, `css/theme.css`)**: Implementação de sistema reativo para alternância de tema persistido em LocalStorage com propagação instantânea em tempo real via BroadcastChannel para todas as abas. Disponibilização de botão de toggle em todas as 7 telas do ecossistema.
*   **Paleta de Cores Fome/Consumo (`css/theme.css`)**: Adicionados estilos específicos para a área do cliente utilizando tons de vermelho e amarelo pensados cientificamente para estimular o apetite e o consumo.
*   **Usabilidade Android (`css/theme.css`)**: Inclusão de regras que garantem a exibição constante de scrollbars (`::-webkit-scrollbar`) como guia de navegação móvel e redimensionamento de botões/chips para atender aos alvos mínimos de toque (40px) exigidos pelo Android/Capacitor.
*   **Documentação Bilíngue e Obsidian (`docs/`, `todo/`)**: Reestruturação completa das pastas `/docs/` e `/todo/` para organização modular e referenciamento via gráficos no Obsidian utilizando links baseados em WikiLinks.
*   **Políticas de Fluxo no Repositório (`AGENTS.md`)**: Inclusão da "Lei Não Negociável de Fluxo e Versionamento" direcionando o pipeline de desenvolvimento (Plan ➔ Tasks ➔ Walkthrough ➔ CHANGELOG ➔ README ➔ Docs ➔ Git Tags).

---

## [1.2.0] - 2026-06-11

### ✨ Funcionalidades Adicionadas & Ajustes
*   **Provisionamento de Dispositivos por QR Code (`js/auth.js`)**: Criação de um sistema de filiação de aparelhos com bloqueio de telas para interfaces de garçom, cozinha, caixa e motoboy. O pareamento temporário exige duplo fator biométrico no painel do dono e validação em tempo real de sessões ativas pelo *Google Security Engine*.
*   **Controle de Sangrias e Turno de Caixa (`cashier.html`, `js/database.js`)**: Implementação de controles financeiros para operadores de caixa, permitindo registrar sangrias (retiradas de caixa) diretamente na interface, realizar o fechamento do turno com conciliação física e auditar relatórios consolidados do turno atual e anterior.
*   **Módulo Fiscal & Relatório Contábil (`owner.html`, `js/database.js`)**: Adicionado o painel de contabilidade unificada para o proprietário, com cálculos de alíquota do Simples Nacional (6%), taxa de serviço FoodFlow (12%), volume de NFC-es e a geração/exportação automática de arquivos `.txt` formatados para envio ao contador.
*   **GPS Geofencing e Status da Corrida (`driver.html`, `js/database.js`)**: Início automático de trajeto por GPS ao se afastar mais de 80 metros da base e refinamento do fluxo operacional (Aceitar -> Retirar -> Iniciar -> Cheguei ao Destino -> Entregue). A fila de novas corridas é suspensa durante trajetos ativos.
*   **Melhorias de Usabilidade e Checkout (`client.html`, `js/ai-engine.js`)**: Tratamento aprimorado de nomes de logradouros no autocomplete via Nominatim com fallbacks inteligentes, e opção universal de pagamento em Dinheiro para todas as modalidades (Mesa, Retirada e Tele-Entrega), com filtragem dinâmica de campos (ex.: troco) dependendo do tipo do pedido.
*   **Menu Sincronizado em Tempo Real (`cashier.html`, `client.html`)**: Permissão para que o operador de caixa gerencie o cardápio (adicionar, editar, excluir, importar XML) com sincronização imediata para o catálogo de clientes por meio de BroadcastChannel.

---

## [1.1.0] - 2026-06-05

### ✨ Funcionalidades Adicionadas & Ajustes
*   **GPS Real para Motoboy (`driver.html`)**: Integração da API de Geolocalização HTML5 nativa dos navegadores/celulares para capturar a posição em tempo real do entregador e plotá-la no mapa interativo com um marcador de satélite azul pulsante.
*   **Algoritmo Haversine & TSP (`js/ai-engine.js`)**: Implementação de inteligência matemática no motor de rotas utilizando a fórmula de Haversine para geodistâncias esféricas e o algoritmo do Vizinho Mais Próximo para organizar entregas sequenciais mais rápidas.
*   **Integração Fiscal SEFAZ NFC-e (`cashier.html`)**: Integração de layout fiscal regional com cálculo dinâmico de 6% do Simples Nacional no checkout e geração simulada de chaves de acesso tributárias de 44 dígitos e protocolos de homologação para auditoria comercial.
*   **Configuração de Build Linux Expandida (`package.json`)**: Suporte nativo para empacotar o software de PC nas principais distribuições Linux através de pacotes Debian (`.deb`), RedHat (`.rpm`) e pacotes portáteis (`.AppImage`).
*   **Esquema de Banco Supabase Real (`js/supabase-migration.sql`)**: Modelagem do banco relacional de produção com RLS (Row Level Security), triggers fiscais e chaves contábeis prontos para a nuvem.

---

## [1.0.0] - 2026-05-27 (Lançamento Inicial)

### ✨ Funcionalidades Adicionadas
*   **Hub Central (`index.html`)**: Criação da landing page institucional com links diretos para os 6 subsistemas e o console simulador de provisionamento de aparelhos via QR Code.
*   **Área do Cliente (`client.html`)**: Desenvolvimento do cardápio mobile fluido, gaveta de carrinho de compras, formulário de notas, simulação de Pix/Cartão 3D e chatbot **Foody AI** (Gemini) integrado no chat.
*   **Monitor da Cozinha (`kitchen.html`)**: Kanban operacional realtime sincronizado cronologicamente com campainha sonora para novos pedidos e simulador de impressão térmica serial Bluetooth ESC/POS (MPT-II).
*   **App do Garçom (`waiter.html`)**: Visualização móvel com mapa dinâmico de mesas do salão (Livre, Consumindo, A Pagar) e lançamento instantâneo de comanda enviada direto para a cozinha.
*   **Caixa PDV (`cashier.html`)**: Painel de Frente de Caixa em 3 colunas otimizado para Windows/PC, possibilitando lançar balcão, gerenciar fila geral e terminal de faturamento de comandas.
*   **App do Motoboy (`driver.html`)**: Painel em alto contraste com fila justa de motoristas e mapa interativo real baseado em **Leaflet.js + OSRM (OpenStreetMap)** traçando rotas e distâncias sequenciais ótimas a custo zero.
*   **Dashboard Analytics (`owner.html`)**: Painel administrativo com gráficos de faturamento e pizza de meios de pagamento em tempo real via **Chart.js**, cálculo de Simples Nacional (6%), auditoria da fatura mensal de 12% da plataforma e o assistente **IA Predictor** (Gemini) de demanda e freelancers.

### 🔌 Lógica e Segurança de Dados
*   **Banco Realtime Sincronizado (`js/database.js`)**: Criação de um barramento de dados local em tempo real no navegador utilizando a **BroadcastChannel API** combinada com **LocalStorage**, possibilitando que abas abertas de forma independente se atualizem instantaneamente sem depender de servidores ou chaves externas.
*   **Protocolo de Provisionamento QR (`js/auth.js`)**: Mecanismo de assinatura digital de tokens com validade de 10 minutos para autorização sem senhas em novos aparelhos de funcionários.
*   **Modelos de Inteligência Artificial (`js/ai-engine.js`)**: Scripts que modelam a API do Google Gemini para compreensão conversacional do cardápio, agrupamento ótimo de entregas e forecasting de escala de trabalho.
*   **Tema Global e Componentes (`css/theme.css` e `css/components.css`)**: Definição do Design System premium escuro, tipografia Outfit e Plus Jakarta Sans e efeitos de glassmorfismo.

---

*Desenvolvido com carinho para o ROGINHO e Família por Antigravity (Google DeepMind Team).*
