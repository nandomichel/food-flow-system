# 🍔 FoodFlow - Ecossistema Multi-App Inteligente em Tempo Real

O **FoodFlow** é uma suíte completa de aplicativos móveis e desktop, integrada e de altíssimo desempenho, projetada para automatizar todas as operações de restaurantes, lanchonetes e redes de alimentação. 

O sistema opera **100% em tempo real (Realtime Sync)** e vem equipado com **Inteligência Artificial (Google Gemini)** simulada para atendimento inteligente, despacho ótimo de motoboys e previsões analíticas de fluxo operacional e escala de equipe.

---

## ⚡ Diferenciais Tecnológicos & Arquitetura

1. **Sincronização Realtime Sem Custos (Zero-Server Sync)**:
   O ecossistema utiliza a API nativa **BroadcastChannel** combinada com **LocalStorage**. Isso permite que as abas abertas de forma independente no navegador (Cliente, Garçom, Caixa, Cozinha, Motoboy e Dono) comuniquem-se instantaneamente na máquina local. É um protótipo perfeito e 100% funcional que dispensa infraestruturas de servidor complexas para demonstração.
2. **Roteirização e Mapas Grátis (Leaflet.js + OSRM)**:
   Para a tela de entrega do motoboy, utilizamos mapas interativos do **Leaflet** com a camada de estilo dark da *CartoDB* e o motor **OSRM (Open Source Routing Machine)**. Isso calcula e desenha na tela a rota sequencial ótima por proximidade geográfica com **zero custo de API de mapas**.
3. **Mapeamento GPS Inteligente & Geofencing**:
   O aplicativo do motoboy monitora o deslocamento real via geolocalização e inicia o trajeto automaticamente ao detectar um afastamento maior que 80 metros do restaurante após a retirada do pedido.
4. **Inteligência Artificial Gemini Integrada (Simulada & Pronta para Nuvem)**:
   * **Foody AI (Cliente)**: Compreende pedidos em linguagem natural e adiciona itens direto ao carrinho aplicando customizações de ingredientes.
   * **IA de Roteamento (Motoboy)**: Resolve o TSP (Problema do Caixeiro Viajante) usando fórmula de Haversine e Vizinho Mais Próximo para organizar viagens.
   * **IA Predictor (Dashboard)**: Analisa o histórico de vendas diárias dos últimos 30 dias para prever a demanda de amanhã e sugerir escalação ou dispensa de freelancers.

---

## 📱 Módulos do Ecossistema

O hub central e os respectivos aplicativos estão distribuídos nos seguintes arquivos:

* **`index.html` - Hub SaaS do Ecossistema**: Landing page institucional com links de acesso rápido para as interfaces operacionais e console para provisionamento de aparelhos de funcionários.
* **`client.html` - App do Cliente**: Cardápio digital fluido, gaveta de carrinho de compras, assistente virtual conversacional Foody AI, preenchimento de endereço inteligente (Nominatim API) e checkout com PIX/Cartão/Dinheiro.
* **`waiter.html` - App do Garçom**: Mapa dinâmico de mesas (Livre, Consumindo, A Pagar) com lançamento rápido de comandas diretamente para a cozinha.
* **`kitchen.html` - Painel da Cozinha**: Kanban operacional realtime com alertas sonoros de novos pedidos e simulador de impressora térmica serial Bluetooth (ESC/POS) de etiquetas.
* **`cashier.html` - Caixa e PDV**: Painel em 3 colunas otimizado para Windows/PC contendo controle de fila geral, faturamento, gerenciamento de cardápio (adicionar, editar, excluir e importar XML), lançamento de sangrias e auditoria de turnos.
* **`driver.html` - App do Motoboy**: Roteador interativo de alto contraste para visibilidade à noite, com fluxo operacional completo (Aceitar -> Retirar -> Em Rota -> No Local -> Entregue) e suspensão automática de novas corridas durante a rota.
* **`owner.html` - Dashboard Administrativo**: Painel administrativo com gráficos de faturamento em tempo real (*Chart.js*), produtividade de equipe, IA preditiva de demanda, gerador de relatórios contábeis e gerenciamento de dispositivos.

## 🛠️ Novas Funcionalidades Adicionadas (Versão 2.0.0)

### ☁️ 1. Sincronização em Nuvem Híbrida e Outbox Resiliente
*   **Sync Engine (`js/sync-engine.js`)**: Mecanismo de sincronização robusto que atua como um invólucro (wrapper) sobre as chamadas do banco local `database.js`. Mantém o funcionamento local offline-first íntegro e gerencia uma fila local de mutações (outbox) em LocalStorage, garantindo reenvio resiliente das ações para o Supabase quando há rede estável, sem risco de duplicidade de registros (idempotência via UUID).

### 💳 2. Gateway de Pagamento Abstrato e Integração Iugu
*   **Contrato Unificado (`js/payments/payment-gateway.js`)**: Design de porta/adaptador (Ports & Adapters) para isolar o ecossistema de provedores específicos de pagamento, facilitando trocas futuras.
*   **Split de Tarifas e KYC da Iugu**: Integração com as APIs da Iugu para divisão automática das vendas (12% taxa FoodFlow retida e o restante repassado para a subconta do lojista parceiro), com divisão estrita de responsabilidades: tokenização segura no client-side (sem tocar dados do cartão) e faturamento/estorno no server-side.

### 🔒 3. Diretrizes de Endurecimento e Segurança do Front-end (ADR-0003)
*   Documentação detalhada e especificações arquiteturais para endurecimento de segurança do front-end (`docs/integrador/adr-0003-entrega-e-seguranca-front*`), prevendo auditoria de scripts (SRI), CSP baseada em nonce de borda, Trusted Types e mitigação contra ataques de repetição e bots.

### 🏗️ 4. Infraestrutura de Produção e Migrações Automatizadas
*   Arquivos de deploy contendo Caddyfile para SSL automático, docker-compose para espelhamento em datacenter próprio e scripts de migração de schema SQL (`infra/apply-migrations.sh`) facilitando rollbacks.

---

## 🛠️ Novas Funcionalidades Adicionadas (Versão 1.3.0)

### 🌓 1. Alternador de Tema Universal (Modo Claro / Escuro)
* Todos os 7 módulos contam com um botão reativo para alternar entre modo claro e escuro. A escolha do usuário é persistida em LocalStorage e sincronizada instantaneamente entre todas as abas abertas pelo BroadcastChannel.

### 🍎 2. Paleta Científica de Cores do Apetite (App do Cliente)
* A página do cliente utiliza uma paleta de cores customizada com tons de vermelho vibrante e amarelo ouro, cientificamente conhecidos por estimular o apetite e o consumo, mantendo excelente usabilidade e contraste tanto em ambientes muito claros quanto escuros.

### 📱 3. Ergonomia Android & Indicadores de Rolagem
* O CSS global foi otimizado para forçar a visibilidade de barras de rolagem (`::-webkit-scrollbar`) como dicas táteis e ampliar os alvos de toque para pelo menos 40px no mobile, facilitando o uso por garçons e motoboys no Android.

---

## 🛠️ Novas Funcionalidades Adicionadas (Versão 1.2.0)

### 🔒 1. Segurança e Filiação de Dispositivos por QR Code
* **Bloqueio de Aparelhos Não Filiados**: Todos os aplicativos de funcionários (`waiter.html`, `kitchen.html`, `cashier.html`, `driver.html`) iniciam agora bloqueados por uma tela glassmorphism de "Aparelho Não Filiado" (Estilo WhatsApp Web), exigindo vinculação via QR Code/Token.
* **Autenticação em Duas Etapas**: O proprietário precisa realizar uma autenticação biométrica (simulada por digital, reconhecimento facial, padrão de tela ou PIN) antes de exibir o QR Code temporário no painel administrativo.
* **Desconexão Remota Instantânea**: O painel do dono permite visualizar todos os aparelhos conectados em tempo real. Se um acesso for revogado pelo painel administrativo, o dispositivo é desconectado instantaneamente na ponta do funcionário por eventos de broadcast, com monitoramento ativo periódico rodando em background (*Google Security Engine*).

### 💵 2. Controle de Caixa, Sangrias e Auditoria de Turno
* **Registro de Despesas (Sangrias)**: Adicionado o botão "Lançar Saída" no cabeçalho do caixa, que permite registrar retiradas de dinheiro em espécie (por exemplo, compras emergenciais de insumos, adiantamentos ou repasses de entregas) que deduzem automaticamente do saldo físico final estimado.
* **Relatório de Fechamento com Conciliação**: Ao clicar em "Fechar Turno", o sistema exibe o alerta "Relatório salvo" e abre um modal de fechamento detalhado por formas de pagamento (Pix, Dinheiro, Cartões), permitindo que o operador digite o valor físico real em caixa. O sistema calcula a diferença e inicia o próximo turno zerado.
* **Auditoria de Turnos**: Nova aba "Auditoria Caixa" inserida no PDV, que permite auditar os relatórios e a conciliação financeira do turno atual e do turno anterior.

### 📈 3. Módulo Fiscal & Relatório Contábil Geral
* **Consolidação Contábil**: Nova seção no dashboard administrativo (`owner.html`) que agrupa dados fiscais de vendas do mês (com imposto estimado do Simples Nacional a 6%), taxa FoodFlow (12% sobre vendas), sangrias agregadas e volume de NFC-es.
* **Exportação Estruturada**: Botão para baixar um arquivo de texto contábil estruturado (`.txt`) para envio direto por e-mail ou WhatsApp ao contador. O sistema emite o alerta "Relatório salvo" antes de disparar o download.

### 🚗 4. GPS Geofencing & Fluxo Operacional do Motoboy
* **Geofencing Auto-Start**: Se o GPS do motoboy detectar um deslocamento superior a 80 metros em relação à base após as retiradas, o trajeto é iniciado automaticamente pelo sistema.
* **Fluxo Estendido**: O motorista conta com as etapas operacionais claras: Aceitar Corrida ➔ Confirmar Retirada ➔ Iniciar Trajeto ➔ Cheguei ao Destino ➔ Entrega OK. A fila de novas corridas é suspensa enquanto ele estiver em trânsito para focar na entrega atual.

### 🧠 5. Melhorias de Usabilidade e Checkout Universal
* **Autocomplete Inteligente**: Fallbacks inteligentes integrados à API Nominatim para mapear qualquer variação de rua (`pedestrian`, `footway`, `avenue`, etc.). O sistema mantém o placeholder `, [NÚMERO]` selecionado automaticamente na digitação e a flag `addressSelected` impede que o popup de sugestões reabra indevidamente.
* **Pagamento em Dinheiro Universal**: Habilitado para todas as modalidades (Mesa, Retirada e Tele-Entrega). Filtros inteligentes ocultam campos desnecessários de troco e endereço quando aplicados ao consumo local (Mesa).

---

## 🚀 Como Hospedar Gratuitamente (Vercel ou Netlify)

Por ser uma aplicação baseada em arquivos estáticos (HTML/CSS/JS puros), você pode hospedá-la em 1 minuto de forma totalmente gratuita e protegida por HTTPS:

### Opção 1: Vercel
1. Instale a CLI da Vercel: `npm install -g vercel` (ou use a interface web importando o repositório do seu GitHub).
2. Na pasta do projeto, execute o comando: `vercel`
3. Siga as instruções em tela. A Vercel gerará um link público gratuito (ex: `food-flow.vercel.app`).
*Observação: Já criamos o arquivo de configuração `vercel.json` na raiz para você.*

### Opção 2: Netlify
1. Crie uma conta no [Netlify](https://www.netlify.com/).
2. Arraste e solte a pasta `food-flow-system` diretamente no painel de upload do Netlify.
3. Pronto! O site estará online imediatamente com HTTPS grátis.

---

## 📦 Como Compilar as Versões Nativas (Windows, Linux e Android APK)

### 🖥️ 1. Compilando para Computador (Windows `.exe` / Linux `.AppImage`)
Utiliza o **Electron**, que envelopa a aplicação em uma janela desktop nativa.

1. Instale as dependências com o Node.js configurado na máquina:
   ```bash
   npm install
   ```
2. Para testar a versão Windows localmente no seu PC:
   ```bash
   npm run electron-dev
   ```
3. Para compilar o arquivo executável final (`.exe` para Windows ou `.AppImage`/`.deb` para Linux):
   ```bash
   npm run electron-build
   ```
   Os instaladores compilados serão gerados dentro da pasta `dist/`.

### 📱 2. Compilando para Celular (Android `.apk`)
Utiliza o **CapacitorJS**, que traduz nossa PWA em um aplicativo nativo Android.

1. Adicione a plataforma Android ao projeto:
   ```bash
   npx cap add android
   ```
2. Copie os arquivos estáticos para a pasta nativa:
   ```bash
   npx cap sync
   ```
3. Abra o projeto no Android Studio para compilar e gerar o APK assinado:
   ```bash
   npx cap open android
   ```
4. No Android Studio, clique em **Build > Build Bundle(s) / APK(s) > Build APK(s)**. O arquivo `.apk` estará pronto para instalação direta!

---

## 🤖 Integração com Render.com & Google Jules (Self-Healing Deploy)

O projeto está preparado para ser hospedado no **Render.com** (usando o arquivo de infraestrutura como código `render.yaml` na raiz) e integrado ao **Jules**, o agente autônomo de codificação do Google.

### Como funciona a Automação:
1. **Infraestrutura Declarativa (`render.yaml`)**: Ao conectar seu repositório GitHub ao Render, ele lê este arquivo e configura automaticamente o deploy estático com HTTPS gratuito, roteamento de URLs limpas e cabeçalhos de CORS/Cache ideais.
2. **Auto-Correção com o Jules**: Caso ocorra alguma falha de build ou dependência em deploys futuros no Render, a integração nativa com o **Jules** pode detectar a falha, analisar os logs na nuvem, escrever a correção de código correspondente e abrir um Pull Request no seu GitHub para auto-curar o erro de forma assíncrona!
