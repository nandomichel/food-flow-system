# 🧠 Assistente Conversacional Foody AI (`js/ai-engine.js`)

O assistente virtual **Foody** permite que o usuário interaja e monte seu pedido por meio de mensagens em linguagem natural (voz ou texto), oferecendo uma experiência de compra humanizada e eficiente.

---

## 1. Processamento e Reconhecimento de Intenções

O motor da inteligência artificial roda localmente no arquivo [js/ai-engine.js](file:///C:/Users/Usuário/.gemini/antigravity/scratch/food-flow-system/js/ai-engine.js) e realiza a normalização de texto (remoção de acentos, caracteres especiais e caixa baixa) para identificar intenções operacionais através de regex robusto e correspondência de palavras-chave:

*   **Identificação de Comandos:**
    *   `GreetingIntent`: Saudações amigáveis e boas-vindas.
    *   `MenuIntent`: Solicitação de visualização do cardápio.
    *   `PriceIntent`: Consulta de valores de produtos específicos.
    *   `ClearIntent`: Ação de limpar/esvaziar a sacola.
    *   `FinalizeIntent`: Solicitação de checkout e fechamento de pedido.
    *   `ThanksIntent`: Mensagens de agradecimento.

---

## 2. Correspondência Colloquial e Modificadores de Produtos

Para lidar com a grande variação linguística de pedidos regionais, a IA mapeia sinônimos coloquiais:
*   *"Premium Monster"* ➔ Mapeado via regex: `monster`, `bruto`, `monstro`, `completo`, `tudo`, `especial`.
*   *"Smash Clássico"* ➔ Mapeado via: `smash`, `simples`, `classico`, `barato`, `burguinho`.

### Resolução de Referências e Ingredientes:
*   A IA analisa frases complexas como *"Quero um smash com bacon extra e outro sem cebola"*. Ela identifica as cláusulas dividindo-as por vírgula ou conectivos e associa o modificador correspondente ao item correto no carrinho.
*   **Modificadores Suportados:**
    *   "Sem cebola caramelizada", "Sem picles", "Sem tomate", "Sem alface".
    *   "Bacon extra (+ R$ 4,00)", "Cheddar extra (+ R$ 3,00)" (com acréscimo dinâmico de valor no subtotal).

---

## 3. Algoritmo de Upsell Inteligente (Recomendação Contextual)

Após o cliente adicionar um item ao carrinho, a IA avalia a composição da sacola atual para fazer recomendações sugestivas personalizadas, aumentando o Ticket Médio:

```
[Cliente adicionou item]
           |
           v
[A IA varre as categorias do carrinho]
           |
           +---> Contém Lanche, mas NÃO Bebida ou Acompanhamento?
           |     ➔ Sugere: "Fritas Rústicas Trufadas bem quentinhas"
           |
           +---> Contém Lanche e Acompanhamento, mas NÃO Bebida?
           |     ➔ Sugere: "Pink Lemonade artesanal refrescante"
           |
           +---> Contém Bebida, mas NÃO Lanche?
                 ➔ Sugere: "Premium Monster Burger para saciar a fome"
```

---

## 🔗 Links Relacionados
*   [[docs/README|Voltar ao Portal de Documentação]]
*   [[docs/cliente/fluxo_de_pedido|Como os itens são renderizados no carrinho]]
*   [[docs/restaurante/comandas_garcom|Como o Garçom usa o Foody AI no salão]]
