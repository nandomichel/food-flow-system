# 📌 Central de Tarefas e Planejamento - FoodFlow

Este diretório gerencia o planejamento e a execução de novas funcionalidades no ecossistema FoodFlow. É estruturado para navegação visual em formato de gráfico no Obsidian.

## 🗺️ Mapa de Tarefas

```mermaid
graph TD
    Index[[todo/README.md]] --> Plan[[todo/plans/food-flow-system.md]]
    Index --> PlanTheme[[todo/plans/theme-implementation.md]]
    Index --> Task1[[todo/tasks/tarefa1_docs.md]]
    Index --> Task2[[todo/tasks/tarefa2_cli.md]]
    Index --> Task3[[todo/tasks/tarefa3_gpay.md]]
    Index --> Task4[[todo/tasks/tarefa4_theme.md]]
    Index --> PlanMkt[[todo/plans/marketplace-frota-propria.md]]
    Index --> Task5[[todo/tasks/tarefa5_marketplace.md]]

    Task1 -.-> Docs[[docs/README.md]]
    Task3 -.-> GPayDoc[[docs/relatorio_executivo.md]]
    PlanMkt -.-> ADR[[docs/integrador/adr-0001-marketplace-frota-propria.md]]
    Task5 -.-> ADR
```

## 📅 Plano de Execução Ativo
*   [[todo/plans/marketplace-frota-propria|Plano de Execução - Marketplace com Frota Própria (v2.x)]] ⭐ **novo**
*   [[todo/plans/food-flow-system|Plano de Execução - Documentação e Automação]]
*   [[todo/plans/theme-implementation|Plano de Execução - Temas e Visual Mobile]]

## 📋 Lista de Tarefas (Backlog & Sprint)

1.  **Tarefa 1:** [[todo/tasks/tarefa1_docs|Reestruturação da Documentação e Obsidian]]
    *   *Foco:* Criar os novos arquivos Markdown no repositório organizados por papéis do ecossistema e montar a visualização no Obsidian.
2.  **Tarefa 2:** [[todo/tasks/tarefa2_cli|CLI de Automação (devtools_cli.py)]]
    *   *Foco:* Criar o script Python interativo utilizando a biblioteca `antigravity-sdk` para automação integrada de builds e IA.
3.  **Tarefa 3:** [[todo/tasks/tarefa3_gpay|Integração de Google Pay no Checkout]]
    *   *Foco:* Planejamento e checklist de alterações de código necessárias para incluir o Google Pay nativo no checkout do cliente.
4.  **Tarefa 4:** [[todo/tasks/tarefa4_theme|Modo Claro/Escuro e Layout Mobile Android]]
    *   *Foco:* Injetar botões de alternância de tema, paleta de estimulação de fome e regras de scroll/usabilidade no Android.
5.  **Tarefa 5:** [[todo/tasks/tarefa5_marketplace|Marketplace Multi-Loja com Frota Própria]] ⭐ **novo**
    *   *Foco:* Evoluir o ecossistema para marketplace estilo iFood com nuvem primária (Supabase), descoberta de lojas, despacho restrito à frota do próprio lojista, rastreio ao vivo e pagamentos. Decisão em [[docs/integrador/adr-0001-marketplace-frota-propria|ADR-0001]].
