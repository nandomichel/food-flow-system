# Plano de Implementação de Temas e Layout Mobile (theme-implementation.md)

Este plano descreve a estratégia de implementação do Modo Claro/Escuro universal, a paleta de cores de apetite (vermelho e amarelo) para a interface do cliente e melhorias ergonômicas de usabilidade no Android (regras de scrollbar e tap targets).

## 1. Modo Claro/Escuro
- Script `js/theme-toggle.js` carregado no head de cada página para aplicar a classe `.light-mode` e evitar FOUC (flash de conteúdo não estilizado).
- Adicionado botão de toggle (`.theme-toggle-btn`) nos cabeçalhos de todas as 7 telas do ecossistema:
  - `client.html`
  - `waiter.html`
  - `kitchen.html`
  - `cashier.html`
  - `driver.html`
  - `owner.html`
  - `index.html`
- Sincronização entre abas abertas em tempo real utilizando BroadcastChannel.

## 2. Paleta Fome / Consumo
- Identidade visual modificada na folha de estilos `css/theme.css` para a classe `body.client-page`.
- Utiliza tons harmoniosos de vermelho vibrante (`#dc2626`) e amarelo ouro (`#eab308`) para instigar o consumo e apetite do cliente.

## 3. Ergonomia Android & Usabilidade
- Forçado visualizador de scrollbar em contêineres de scroll lateral e vertical (`::-webkit-scrollbar`) para dar dica visual clara aos operadores de que existem mais itens abaixo.
- Alvos de toque ajustados para no mínimo 40px no mobile para facilitar o toque em aparelhos de garçom e motoboy.
