# 📝 Changelog - FoodFlow

Todas as alterações notáveis neste projeto serão documentadas neste arquivo com base nas especificações de versionamento semântico (SemVer).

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
