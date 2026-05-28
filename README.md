# 🍔 FoodFlow - Ecossistema Multi-App Inteligente em Tempo Real

O **FoodFlow** é uma suíte completa de aplicativos móveis e desktop integrada e de altíssimo desempenho, projetada para automatizar todas as operações de restaurantes, lanchonetes e redes de alimentação. 

O sistema opera **100% em tempo real (Realtime Sync)** e vem equipado com **Inteligência Artificial (Google Gemini)** para atendimento inteligente, despacho ótimo de motoboys e previsões analíticas de fluxo operacional e contratação de freelancers.

---

## 🚀 Arquitetura e Diferenciais Tecnológicos

1.  **Sincronização Realtime Sem Custos (Zero-Server Sync)**:
    O ecossistema utiliza o recurso nativo **BroadcastChannel API** combinado com **LocalStorage**. Isso permite que abas abertas de forma independente no navegador (Cliente, Garçom, Caixa, Cozinha, Motoboy e Dono) comuniquem-se instantaneamente na máquina local. É o protótipo perfeito, 100% funcional, antes de subir para o banco em nuvem real (Supabase).
2.  **Roteirização e Mapas Grátis (Leaflet.js + OSRM)**:
    Para a tela de entrega do motoboy, utilizamos mapas interativos do **Leaflet** com a camada de estilo dark da *CartoDB* e o motor **OSRM (Open Source Routing Machine)**. Isso calcula e desenha na tela a rota sequencial ótima entre o restaurante e as entregas por proximidade geográfica com **zero custo de API de mapas**.
3.  **Inteligência Artificial Gemini Simulada & Pronta para Nuvem**:
    O motor de IA simula de forma contextualizada três agentes cruciais:
    *   **Foody AI (Cliente)**: Compreende pedidos em linguagem natural e adiciona direto ao carrinho aplicando customizações de ingredientes.
    *   **IA de Roteamento (Motoboy)**: Agrupa pedidos de bairros vizinhos em lotes de viagens justas.
    *   **IA Predictor (Dashboard)**: Analisa o histórico diário de vendas e prevê o volume de vendas de amanhã, sugerindo escalação ou dispensa de freelancers.
4.  **Modelo de Monetização Embutido (12%)**:
    O sistema realiza o cálculo automático dos 12% sobre o faturamento bruto mensal e gera relatórios detalhados com painel de quitação da fatura para os donos de estabelecimentos.

---

## 📂 Estrutura das Aplicações

O hub central e os respectivos aplicativos estão distribuídos nos seguintes arquivos:
*   `index.html` - **Hub SaaS do Ecossistema**: Apresentação institucional, botões de lançamento de apps e painel simulador de provisionamento por QR Code.
*   `client.html` - **Área do Cliente**: Cardápio digital fluido, carrinho deslizante e assistente conversacional inteligente.
*   `kitchen.html` - **Painel da Cozinha**: Kanban operacional realtime com simulador de impressão térmica Bluetooth (ESC/POS) de etiquetas adesivas.
*   `waiter.html` - **App do Garçom**: Mapa de mesas com mudança dinâmica de cores baseada em status (Livre, Consumindo, A Pagar) e comanda rápida.
*   `cashier.html` - **Caixa e PDV**: Layout de 3 colunas otimizado para Windows/PC, fila geral e terminal de faturamento.
*   `driver.html` - **App do Motoboy**: Roteador interativo de alto contraste para visibilidade à noite.
*   `owner.html` - **Dashboard Administrativo**: Relatórios e gráficos via *Chart.js*, produtividade de equipe e IA preditiva.

---

## ⚡ Como Hospedar Gratuitamente (Vercel ou Netlify)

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

Para empacotar os arquivos web e distribuí-los como aplicativos instaláveis instalados localmente, você pode usar os frameworks **Electron** (para computador) e **CapacitorJS** (para celulares).

Abaixo está o roteiro de comandos que você ou seu programador devem rodar na pasta do projeto assim que instalarem o Node.js em seu sistema:

### 🖥️ 1. Compilando para Computador (Windows `.exe` / Linux `.AppImage`)
Utiliza o **Electron**, que envelopa nossa aplicação em uma janela desktop nativa.

1.  Com o Node.js instalado, execute o comando de instalação de dependências:
    ```bash
    npm install
    ```
2.  Para testar a versão Windows localmente no seu PC:
    ```bash
    npm run electron-dev
    ```
3.  Para compilar o arquivo executável final (`.exe` para Windows ou `.AppImage`/`.deb` para Linux):
    ```bash
    npm run electron-build
    ```
    Os instaladores compilados serão gerados dentro da pasta `dist/`.

### 📱 2. Compilando para Celular (Android `.apk`)
Utiliza o **CapacitorJS**, que traduz nossa PWA em um aplicativo nativo Android.

1.  Adicione a plataforma Android ao projeto:
    ```bash
    npx cap add android
    ```
2.  Copie os arquivos estáticos para a pasta nativa:
    ```bash
    npx cap sync
    ```
3.  Abra o projeto no Android Studio para compilar e gerar o APK assinado:
    ```bash
    npx cap open android
    ```
4.  No Android Studio, clique em **Build > Build Bundle(s) / APK(s) > Build APK(s)**. O arquivo `.apk` final estará pronto para instalação direta em celulares de garçons, motoboys e clientes!

---

## 🤖 Integração com Render.com & Google Jules (Self-Healing Deploy)

O projeto está 100% preparado para ser hospedado no **Render.com** (usando o arquivo de infraestrutura como código `render.yaml` na raiz) e integrado ao **Jules**, o agente autônomo de codificação do Google.

### Como funciona a Automação:
1. **Infraestrutura Declarativa (`render.yaml`)**: Quando você conecta seu repositório GitHub ao Render, ele lê este arquivo e configura automaticamente o deploy estático com HTTPS gratuito, roteamento de URLs limpas e cabeçalhos de CORS/Cache ideais.
2. **Auto-Correção com o Jules**: Caso ocorra alguma falha de build ou dependência em deploys futuros no Render, a integração nativa com o **Jules** pode detectar a falha, analisar os logs na nuvem, escrever a correção de código correspondente e abrir um Pull Request no seu GitHub para auto-curar o erro de forma assíncrona!
