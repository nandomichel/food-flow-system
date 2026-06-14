# 📍 Localização e Geocodificação Nominatim

Para automatizar a digitação e capturar coordenadas geográficas precisas para o cálculo de frete e roteamento do motoboy, o FoodFlow integra serviços de geocodificação abertos.

---

## 1. Integração com a API Nominatim (OpenStreetMap)

Quando o cliente digita o endereço no checkout (`client.html`), o sistema realiza chamadas assíncronas para a API pública do **Nominatim OpenStreetMap**:
*   **Consulta Estruturada:** O endereço digitado é limpo e enviado com parâmetros de restrição geográfica (ex: restringindo resultados para o Brasil/cidade do restaurante) para aumentar a relevância dos dados de autocomplete.
*   **Tratamento de Vias (Fallbacks):** A API Nominatim classifica vias públicas sob diferentes chaves JSON (ex: `pedestrian`, `footway`, `avenue`, `road`, `suburb`). O sistema realiza um mapeamento iterativo destas chaves para reconstruir o nome da rua de forma legível na sacola do cliente.

---

## 2. Correção Ativa de Inputs e Prevenção de Popups

Para otimizar a usabilidade em dispositivos móveis, o formulário de endereço conta com duas proteções ativas:

1.  **Seleção Automática do Número:** Ao selecionar uma rua sugerida pela lista de autocomplete, o sistema preenche o campo de endereço e insere automaticamente a string `, [NÚMERO]` ao final do texto, deixando este trecho selecionado (focado). Isso força visualmente o usuário a digitar o número do seu imóvel sem ter que apagar ou reordenar o texto.
2.  **Flag `addressSelected`:** Para evitar que o menu suspenso de sugestões de endereço reabra inconvenientemente após o cliente clicar em uma opção válida (o que costuma ocorrer em celulares devido ao lag de fechamento do teclado), o sistema aciona uma flag boleana temporária que desabilita novos popups de pesquisa até que o foco do input seja resetado.

---

## 3. Captura e Armazenamento de Coordenadas

Ao confirmar o endereço:
*   A API retorna o par `[latitude, longitude]`.
*   Esses dados são armazenados no `LocalStorage` sob a chave `ff_cust_coords`.
*   As coordenadas são anexadas ao payload do pedido e enviadas ao banco. Serão utilizadas pelo motor de rotas do motoboy (`driver.html`) para calcular a distância e traçar o caminho ótimo.

---

## 🔗 Links Relacionados
*   [[docs/README|Voltar ao Portal de Documentação]]
*   [[docs/motorista/rastreamento_gps_e_rotas|Como o motoboy consome estas coordenadas no mapa]]
*   [[docs/cliente/fluxo_de_pedido|Formulário de Checkout]]
