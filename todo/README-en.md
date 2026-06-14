# 📌 Task and Planning Center - FoodFlow

This directory tracks the active backlog and sprint tasks for new developments on the FoodFlow ecosystem. It is optimized for visual graph exploration in Obsidian.

## 🗺️ Task Map

```mermaid
graph TD
    Index[[todo/README.md]] --> Plan[[todo/plans/food-flow-system.md]]
    Index --> PlanTheme[[todo/plans/theme-implementation.md]]
    Index --> Task1[[todo/tasks/tarefa1_docs.md]]
    Index --> Task2[[todo/tasks/tarefa2_cli.md]]
    Index --> Task3[[todo/tasks/tarefa3_gpay.md]]
    Index --> Task4[[todo/tasks/tarefa4_theme.md]]
    
    Task1 -.-> Docs[[docs/README.md]]
    Task3 -.-> GPayDoc[[docs/relatorio_executivo.md]]
```

## 📅 Active Execution Plan
*   [[todo/plans/food-flow-system|Approved Execution Plan - Docs, CLI, and Obsidian]]
*   [[todo/plans/theme-implementation|Approved Execution Plan - Themes and Mobile Layout]]

## 📋 Task Backlog & Current Sprint

1.  **Task 1:** [[todo/tasks/tarefa1_docs|Docs Restructuring and Obsidian setup]]
    *   *Goal:* Create folders and markdown files for each ecosystem role and test in Obsidian.
2.  **Task 2:** [[todo/tasks/tarefa2_cli|CLI Automation Tool (devtools_cli.py)]]
    *   *Goal:* Code the Python script integrating the `google-antigravity` agent SDK.
3.  **Task 3:** [[todo/tasks/tarefa3_gpay|Google Pay native checkout integration]]
    *   *Goal:* Map code changes needed to support GPay button and authorization inside `client.html`.
4.  **Task 4:** [[todo/tasks/tarefa4_theme|Light/Dark Mode and Android Mobile Layout]]
    *   *Goal:* Inject theme toggle buttons, hunger stimulation palette, and scroll/Android usability rules.

---

## 🔗 Links
*   [[todo/README-pt|Versão em Português]]
*   [[README|Home]]
