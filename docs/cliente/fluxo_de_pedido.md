# 🛍️ Fluxo de Checkout e Pedidos do Cliente (`client.html`)

O aplicativo do cliente funciona como o cardápio digital de venda direta do restaurante, projetado para operar com alta fluidez visual (Glassmorphism e transições dinâmicas) e sem fricção técnica.

---

## 1. Catálogo de Vendas e Filtros Reativos

O menu de vendas exibe itens organizados em categorias (Hambúrgueres, Acompanhamentos, Bebidas e Sobremesas).
*   **Filtros Rápidos:** Navegação por botões reativos que rolam a tela suavemente para a seção correspondente.
*   **Customização de Itens:** Ao selecionar um hambúrguer, o cliente pode acessar as opções de ingredientes (exclusão de cebola/picles/tomate/alface sem alteração no preço ou adição de bacon/queijo extra com preço acrescido dinamicamente ao subtotal do item).

---

## 2. Modalidades Universais de Pedido

O checkout suporta três tipos de consumo distintos, ocultando ou exibindo campos dinamicamente:

1.  **Tele-Entrega (Delivery):** Exige preenchimento de endereço e telefone. O sistema calcula a taxa de entrega e exibe o mapa e tempo estimado.
2.  **Retirada no Balcão (Takeaway):** Oculta os campos de endereço de entrega. O cliente apenas informa seu nome e telefone e retira o pedido no caixa quando receber a notificação de pronto.
3.  **Consumir no Local (Mesa - Checkout Local):**
    *   **Check-in Seguro:** O cliente só pode selecionar esta opção se estiver fisicamente conectado ao Wi-Fi local do estabelecimento (ou via geolocalização próxima).
    *   Exige apenas o preenchimento do número da mesa física. Oculta taxas de entrega e campos de troco para dinheiro, enviando a comanda direto para o Kanban.

---

## 3. Formas de Pagamento no Checkout

*   **Pagamento Eletrônico (Online):** PIX ou Cartão de Crédito/Débito. O sistema simula um pop-up com QR Code Pix dinâmico ou campos de cartão e valida o faturamento antes de enviar o pedido à cozinha.
*   **Dinheiro:** Habilitado de forma universal. Se o cliente selecionar esta opção para tele-entrega, o sistema exibe o campo "Precisa de troco para quanto?", calculando o troco exato a ser levado pelo motoboy.

---

## 🔗 Links Relacionados
*   [[docs/README|Voltar ao Portal de Documentação]]
*   [[docs/cliente/geocodificacao_endereco|Nominatim e Autocomplete de Endereço]]
*   [[docs/cliente/foody_ai|Adicionar itens ao carrinho via Linguagem Natural]]
