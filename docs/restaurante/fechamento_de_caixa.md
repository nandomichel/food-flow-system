# 💵 Módulo de Frente de Caixa, Fechamento de Turno e Auditoria

O módulo de caixa e Ponto de Venda (PDV) do FoodFlow centraliza a gestão financeira imediata da operação diária, oferecendo controles de gaveta de dinheiro, conciliação e auditoria para gerentes.

---

## 1. Registro de Despesas e Sangrias de Caixa

Para gerenciar o fluxo físico de dinheiro em espécie na gaveta do caixa, o sistema permite lançar saídas de valores a qualquer momento.

### Casos de Uso Comuns:
*   Compras emergenciais de insumos (ex.: gelo, hortifrúti).
*   Adiantamentos ou vales rápidos a funcionários.
*   Repasses de taxas de entrega para motoboys em dinheiro.

### Funcionamento Técnico:
Ao clicar em **"Lançar Saída"** no PDV (`cashier.html`), o operador insere o valor e a descrição. O sistema chama o método `DB.logCashTransaction(type, amount, description)`.
Este método adiciona o registro de saída ao turno de caixa ativo (`ff_shifts` no local storage). O total estimado de dinheiro em caixa é reduzido de forma automática e reativa na tela de auditoria.

---

## 2. Fluxo de Fechamento de Turno (Conciliação)

O processo de fechamento de turno exige uma conferência física de valores, garantindo transparência operacional e rastreabilidade para auditorias financeiras.

```
[Operador clica em "Fechar Turno"]
                |
                v
[Exibição da Ficha de Fechamento Detalhada]
- Total faturado em PIX (Automático)
- Total faturado em Cartão de Crédito/Débito (Automático)
- Total faturado em Dinheiro (Automático)
- Total de Sangrias lançadas (Automático)
- Saldo Final Estimado em Dinheiro (Saldo Inicial + Vendas Dinheiro - Sangrias)
                |
                v
[Operador realiza contagem física do dinheiro em caixa]
- Insere o valor físico real contado no campo correspondente
                |
                v
[Finalização]
- O sistema calcula a diferença (Divergência de Caixa)
- Salva o relatório do turno atual como "closed"
- Abre automaticamente o novo turno do dia seguinte, definindo
  o saldo físico confirmado anterior como o novo saldo inicial
```

---

## 3. Painel de Auditoria de Caixa

Desenvolvido para gerentes e supervisores de operação, a aba **Auditoria Caixa** no cabeçalho do PDV fornece um histórico conciso e estruturado:

*   **Turno Atual (Em Aberto):** Exibe o saldo inicial com o qual o caixa foi aberto, o volume de vendas por meio de pagamento consolidado até o momento, a listagem cronológica de sangrias efetuadas e o saldo estimado atual na gaveta.
*   **Turno Anterior (Fechado):** Exibe a ficha técnica consolidada do turno que acabou de ser encerrado, incluindo a data e hora exatas de abertura e fechamento, o operador responsável, o saldo físico informado pelo operador e a divergência calculada entre o estimado e o real.

---

## 4. Gestão e Sincronização em Tempo Real do Cardápio

O operador de caixa possui controle administrativo sobre o catálogo do cardápio através do modal **"Gerar / Gerenciar Cardápio"**:

*   **Funcionalidades:** Possibilidade de adicionar novos hambúrgueres/acompanhamentos/bebidas, editar preços, modificar fotos (URLs) ou ingredientes, deletar itens obsoletos e importar itens em lote via XML de notas fiscais.
*   **Propagação em Tempo Real (Broadcast Sync):** Ao salvar qualquer alteração no menu, o PDV grava as modificações no banco de dados e dispara o broadcast `menu_changed`. A página do cliente (`client.html`), caso esteja aberta, captura esse evento instantaneamente e redesenha o catálogo de vendas do menu dinâmico sem a necessidade de recarregar a aba ou perder o carrinho de compras atual do usuário.

---

## 🔗 Links Relacionados
*   [[docs/README|Voltar ao Portal de Documentação]]
*   [[docs/restaurante/painel_do_dono|Painel do Dono (Consolidação Contábil)]]
*   [[docs/integrador/arquitetura_e_sincronizacao|Sincronização Local Realtime]]
