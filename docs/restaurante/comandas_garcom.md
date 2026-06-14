# 📱 Aplicativo de Comandas do Garçom (`waiter.html`)

O aplicativo do garçom é otimizado para celulares e tablets de serviço rápido, permitindo que a equipe de salão lance comandas diretamente da mesa do cliente para a cozinha sem deslocamento físico.

---

## 1. Mapa Dinâmico de Mesas

A tela inicial do garçom exibe um layout reativo representando o salão do restaurante:
*   **Estados das Mesas:**
    *   🟢 **Livre (Verde):** Pronta para acomodar novos clientes.
    *   🔴 **Consumindo (Vermelho):** Mesa ocupada com pedidos ativos na cozinha ou entregues. Exibe o subtotal acumulado em tempo real.
    *   🟡 **A Pagar (Amarelo):** O cliente solicitou a conta. O sistema bloqueia novos lançamentos na mesa e avisa o terminal do caixa (`cashier.html`) para preparar a maquininha ou fechar o faturamento.
*   **Lançamento Rápido:** Ao tocar na mesa, abre-se uma gaveta onde o garçom seleciona os itens do menu, insere observações e envia à produção em um clique.

---

## 2. Alertas Reativos de Pratos Prontos

Quando a cozinha conclui um item ou comanda associada a uma mesa:
*   O sistema envia um broadcast específico para o garçom responsável.
*   O dispositivo móvel do garçom emite um **alerta sonoro** e uma **vibração de alta intensidade (Haptic Feedback)** via API nativa de vibração do navegador. Isso garante que o funcionário sinta o aviso mesmo com o celular no bolso e o barulho do salão de atendimento.

---

## 3. Assistente de Anotação Rápida por Voz/Texto (Foody AI)

O garçom conta com o assistente virtual Foody integrado diretamente na janela de comandos:
*   O garçom pode falar ou digitar o pedido de forma natural e coloquial (ex: *"Mesa 5 quer dois smash sem picles, uma batata rústica e duas cocas"*).
*   A IA traduz a fala em itens estruturados no carrinho e preenche a mesa automaticamente, agilizando drasticamente o atendimento em horários de pico.

---

## 🔗 Links Relacionados
*   [[docs/README|Voltar ao Portal de Documentação]]
*   [[docs/restaurante/kanban_cozinha|Como a Cozinha notifica a mesa]]
*   [[docs/cliente/foody_ai|Lógica de Processamento de Linguagem Natural]]
