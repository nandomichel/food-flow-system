# 📈 Painel Administrativo do Dono (`owner.html`)

O painel administrativo do proprietário consolidará as informações financeiras, tributárias e operacionais do restaurante, fornecendo ferramentas analíticas inteligentes baseadas em IA para auxiliar na tomada de decisão.

---

## 1. Visão Geral e Indicadores do Painel

A interface do Dono exibe gráficos reativos desenvolvidos com **Chart.js** alimentados pelo LocalStorage ou Supabase:
*   **Faturamento Realtime:** Histórico diário comparativo do mês atual.
*   **Distribuição de Pagamentos:** Gráfico de pizza que divide as transações entre PIX, Cartão de Crédito/Débito e Dinheiro.
*   **Produtividade da Equipe:** Pontuação de eficiência do terminal da cozinha e da equipe de entregas.

---

## 2. IA Predictor de Demanda e Escala

Utilizando a inteligência integrada no `AIEngine` (`js/ai-engine.js`), o painel analisa o volume histórico das vendas dos últimos 30 dias para prever a necessidade operacional do dia seguinte:
*   **Heurística de Previsão:** O motor identifica o dia da semana atual, busca a média das vendas de amanhã no histórico recente e aplica uma flutuação estatística baseada em picos de demanda.
*   **Sugestão de Freelancers:**
    *   **Altíssimo Fluxo:** Recomenda a chamada imediata de motoboys e ajudantes de cozinha extras para o horário de pico (19:30 - 21:30).
    *   **Fluxo Moderado / Normal:** Alerta que a equipe fixa dá conta da demanda, evitando desperdício de caixa com diárias extras.

---

## 3. Módulo Fiscal e Fechamento Contábil Geral

O painel consolida os relatórios fiscais mensais automaticamente:
*   **Tributação Estimada:** Calcula o imposto de **6%** referente ao imposto do *Simples Nacional* para empresas de alimentação.
*   **Custos de Plataforma:** Calcula a comissão simulada de **12%** referente à taxa de uso do sistema FoodFlow sobre as vendas eletrônicas.
*   **Lançamentos Fiscais:** Totaliza as notas fiscais de venda simplificadas emitidas (NFC-e) e as saídas (sangrias) lançadas no PDV.

---

## 4. Exportação Estruturada para Contabilidade

Ao clicar em **"Exportar Relatório Geral"**, o sistema executa as seguintes etapas:
1.  Consolida todas as entradas, saídas, impostos e taxas em uma string estruturada.
2.  Dispara o alerta nativo `"Relatório salvo"` na tela.
3.  Inicia o download de um arquivo de texto `.txt` estruturado (ex: `relatorio_contabil_junho_2026.txt`) contendo o fechamento fiscal limpo para ser enviado diretamente por e-mail ou WhatsApp para a contabilidade do restaurante.

---

## 🔗 Links Relacionados
*   [[docs/README|Voltar ao Portal de Documentação]]
*   [[docs/restaurante/fechamento_de_caixa|Como as sangrias e turnos são computados]]
*   [[docs/cliente/foody_ai|Motor de IA Central do Ecossistema]]
