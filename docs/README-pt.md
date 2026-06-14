# 📖 Portal de Documentação - FoodFlow

Bem-vindo à documentação oficial do **FoodFlow**. Este diretório está organizado em tópicos relativos mapeados para os diferentes papéis operacionais e técnicos do ecossistema. 

Você pode abrir a visualização em gráfico no seu **Obsidian** para explorar as interligações visuais das notas e módulos.

---

## 🗺️ Mapa de Documentação por Tópicos

```mermaid
graph TD
    %% Nós Principais
    Index[[docs/README.md]] --> Executive[docs/relatorio_executivo.md]
    Index --> Rest[Restaurante]
    Index --> Client[Cliente]
    Index --> Driver[Motorista]
    Index --> Integration[Integrador]

    %% Restaurante
    Rest --> Rest_Dev[docs/restaurante/fluxo_de_dispositivos.md]
    Rest --> Rest_Cash[docs/restaurante/fechamento_de_caixa.md]
    Rest --> Rest_Owner[docs/restaurante/painel_do_dono.md]
    Rest --> Rest_Kit[docs/restaurante/kanban_cozinha.md]
    Rest --> Rest_Wait[docs/restaurante/comandas_garcom.md]

    %% Cliente
    Client --> Client_Order[docs/cliente/fluxo_de_pedido.md]
    Client --> Client_AI[docs/cliente/foody_ai.md]
    Client --> Client_Geo[docs/cliente/geocodificacao_endereco.md]

    %% Motorista
    Driver --> Driver_GPS[docs/motorista/rastreamento_gps_e_rotas.md]
    Driver --> Driver_Prod[docs/motorista/produtividade_e_combustivel.md]

    %% Integrador
    Integration --> Int_Arch[docs/integrador/arquitetura_e_sincronizacao.md]
    Integration --> Int_Build[docs/integrador/build_e_deploy.md]

    %% Conexões cruzadas
    Rest_Dev -.-> Int_Arch
    Driver_GPS -.-> Client_Order
    Rest_Owner -.-> Rest_Cash
    Client_AI -.-> Client_Order
```

---

## 📈 Negócios e Estratégia
*   [[docs/relatorio_executivo|Relatório Executivo Geral e Estratégia Google Pay]] - Visão executiva de negócios, métricas e o plano estratégico de pagamentos via GPay.

## 🏢 Operações do Restaurante
Acesse a documentação das interfaces e processos de equipe:
*   [[docs/restaurante/painel_do_dono|Painel Administrativo do Dono]] - Gráficos, IA preditiva de equipe e relatórios contábeis.
*   [[docs/restaurante/fechamento_de_caixa|Controle de Caixa, Turno e PDV]] - Registro de sangrias, auditoria e edição de cardápio.
*   [[docs/restaurante/fluxo_de_dispositivos|Pareamento de Aparelhos (MFA & Security Engine)]] - Controle de acessos de funcionários via QR Code.
*   [[docs/restaurante/kanban_cozinha|Painel de Produção da Cozinha]] - Controle Kanban e emulação de comandos ESC/POS.
*   [[docs/restaurante/comandas_garcom|Aplicativo de Comandas do Garçom]] - Mesa status e controle dinâmico.

## 🛍️ Experiência do Cliente
Documentação das interfaces de compra e inteligência conversacional:
*   [[docs/cliente/fluxo_de_pedido|Fluxo de Checkout e Pedidos]] - Cardápio digital, sacola e formas de pagamento.
*   [[docs/cliente/foody_ai|Assistente Conversacional Foody AI]] - IA de atendimento e lógica de upsell contextual.
*   [[docs/cliente/geocodificacao_endereco|Localização e Geocodificação Nominatim]] - Autocomplete de ruas e tratamento de mapas.

## 🛵 Logística e Entregas (Motorista)
Gerenciamento de rotas e acerto de motoristas:
*   [[docs/motorista/rastreamento_gps_e_rotas|GPS, Geofencing e Otimização de Rotas]] - Roteamento viário OSRM, Geofencing e Heurística Greedy TSP.
*   [[docs/motorista/produtividade_e_combustivel|Produtividade e Custo de Combustível]] - Estimativas de combustível/elétrico do motoboy por Km rodado.

## 🛠️ Área do Integrador (Desenvolvedor)
Guias de engenharia e infraestrutura:
*   [[docs/integrador/arquitetura_e_sincronizacao|Arquitetura de Sincronização Híbrida]] - Sincronização local em tempo real via BroadcastChannel/LocalStorage e Supabase Layer.
*   [[docs/integrador/build_e_deploy|Guia de Builds, Compilação e Deploy Contínuo]] - Compilação de pacotes Desktop (Electron) e Mobile (Capacitor/Android) e Deploy com Google Jules no Render.com.

---

## 📅 Central de Planejamento (Acesso Rápido)
*   [[todo/README|Visualizar Kanban de Tarefas e Backlog de Implementações]]
