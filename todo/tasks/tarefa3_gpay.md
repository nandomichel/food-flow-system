# Tarefa 3: Integração do Google Pay no Checkout (Futuro)

Esta tarefa descreve os passos técnicos necessários para implementar o pagamento nativo com o **Google Pay** no checkout do aplicativo do cliente (`client.html`), aproveitando o ecossistema Google para reduzir as taxas de intermediação financeira e melhorar a experiência do usuário.

## 📋 Checklist de Alterações no Código

- [ ] **Importação do SDK do Google Pay:**
  - Adicionar o script do Google Pay no final do cabeçalho de `client.html`:
    ```html
    <script async src="https://pay.google.com/gp/p/js/pay.js" onload="onGooglePayLoaded()"></script>
    ```
- [ ] **Configuração da API (`js/gpay-service.js`):**
  - Criar um módulo JavaScript para encapsular a lógica do Google Pay:
    *   Definir versão da API: `{apiVersion: 2, apiVersionMinor: 0}`.
    *   Configurar métodos de pagamento permitidos (ex: `CARD`, `PAYMENT_GATEWAY`).
    *   Definir redes de cartões aceitas (Visa, Mastercard, Elo, Amex) e métodos de autenticação (`PAN_ONLY`, `CRYPTOGRAM_3DS`).
    *   Configurar os dados do adquirente/gateway (ex: Stripe, Mercado Pago ou Rede) no campo `tokenizationSpecification`.
- [ ] **Validação de Disponibilidade:**
  - No callback `onGooglePayLoaded()`, chamar `paymentsClient.isReadyToPay()` para verificar se o dispositivo do cliente suporta o método de pagamento.
  - Exibir dinamicamente o botão oficial do Google Pay na sacola de compras apenas se o retorno for positivo.
- [ ] **Renderização do Botão Google Pay:**
  - Utilizar o método nativo `paymentsClient.createButton()` para desenhar o botão na interface do cliente (estilizado em dark/light de acordo com o tema do app).
- [ ] **Processamento da Transação:**
  - Capturar o clique no botão e acionar `paymentsClient.loadPaymentData()`.
  - Tratar a resposta contendo o token de pagamento criptografado no callback.
  - Enviar o token de forma segura para o processador de pagamento (simulado localmente em `js/database.js` e em produção na nuvem via Supabase).
  - Atualizar o status do pedido para `'paid'` e realizar o broadcast realtime para o Caixa (`cashier.html`) e Cozinha (`kitchen.html`).
- [ ] **Homologação e Produção:**
  - Configurar o ambiente para `'TEST'` durante o desenvolvimento.
  - Mapear a transição para `'PRODUCTION'` fornecendo o `merchantId` e o `merchantName` corretos cadastrados no console do Google Pay Business.

## 🔗 Links Relacionados
- [[docs/relatorio_executivo|Análise Estratégica do Google Pay]]
- [[todo/README|Voltar para Tarefas]]
- [[todo/plans/food-flow-system|Plano de Execução]]
