# 🍳 Painel da Cozinha (`kitchen.html`) e Integração Modular

O painel de produção da cozinha funciona como o coração logístico da fabricação de pedidos, operando através de um quadro Kanban reativo em tempo real com notificações áudio-visuais e emulação de impressão térmica industrial.

---

## 1. Funcionamento do Kanban de Produção

Os pedidos recebidos entram em uma fila ordenada de forma cronológica estrita (FIFO - First In, First Out) distribuídos em três raias operacionais:

1.  **Aguardando Produção (Pendente):** Fila de entrada. Ao receber um pedido, a interface aciona um alerta sonoro de campainha eletrônica de dois toques suaves para notificar o chapeiro.
2.  **Em Preparo (Produção):** Indica que a chapa está ativa para aquele blend ou montagem de produto.
3.  **Pronto (Despacho):** Ao ser marcado como "Concluído", o sistema remove do Kanban e dispara duas ações:
    *   Sinaliza a entrega para distribuição (motoboy em tele-entrega ou garçom em mesa).
    *   Dispara o comando de impressão física do ticket do pedido.

---

## 2. Emulação de Impressora Térmica Bluetooth (ESC/POS)

A cozinha conta com um simulador virtual integrado de impressora serial térmica Bluetooth:
*   **Protocolo ESC/POS:** O sistema converte os dados do pedido em comandos padrão de impressão (ex: `GS V 0` para corte de papel/guilhotina, `ESC a 1` para alinhamento centralizado, `ESC ! 16` para texto em tamanho duplo).
*   **Simulador Visual:** Exibe na tela do Kanban uma representação gráfica realista do cupom fiscal e das etiquetas adesivas a serem coladas na embalagem de entrega ou bandeja de consumo local.

---

## 3. Diagrama ASCII de Integração Modular

Abaixo é descrito o fluxo completo e reativo de dados que ocorre no ecossistema quando um pedido é criado e processado:

```
========================================================================================
                       FLUXO DE INTEGRAÇÃO MODULAR - FOODFLOW
========================================================================================

    [ CLIENTE ]             [ GARÇOM ]              [ CAIXA ]
    (client.html)         (waiter.html)          (cashier.html)
          |                      |                      |
    Novo Pedido            Lançamento             Lançamento
    (Checkout/PIX)          (Mesa/Comanda)         (PDV Balcão)
          |                      |                      |
          +----------+-----------+----------------------+
                     |
                     v
             [ BANCO DE DADOS ] <-----------------+
         (js/database.js - LocalDB)               | Sincronização
                     |                            | Híbrida
                     |                            v
                     |                 [ NUVEM (SUPABASE) ]
                     v                (js/supabase-service.js)
        DB.saveOrder(order)
                     |
                     v
         [ BROADCAST CHANNEL (realtime) ]
            (foodflow_realtime)
                     |
                     v
         [ PAINEL DA COZINHA (kitchen.html) ]
                     |
                     +---> 1. Toca Alerta Sonoro (Double Chime)
                     |
                     +---> 2. Insere na coluna "Aguardando" do Kanban
                     |
                     v   (Clique em "Iniciar Produção")
         [ COLUNA EM PREPARO (Produção) ]
                     |
                     v   (Clique em "Concluir")
         [ EMISSÃO DE ETIQUETA (ESC/POS) ]
                     |
                     +---> 1. Imprime Cupom (Simulador Térmico)
                     |
                     +---> 2. Dispara Broadcast de status 'ready'
                     |
                     v
          +----------+--------------------------+
          |                                     |
          v                                     v
     [ MOTOBOY ]                           [ GARÇOM ]
    (driver.html)                        (waiter.html)
  (IA roteia viagem)                 (Alerta vibratório/Som)
          |                                     |
          v                                     v
   Entrega Física                          Leva à Mesa
========================================================================================
```

---

## 🔗 Links Relacionados
*   [[docs/README|Voltar ao Portal de Documentação]]
*   [[docs/integrador/arquitetura_e_sincronizacao|Como o BroadcastChannel propaga o status 'ready']]
*   [[docs/restaurante/fechamento_de_caixa|Importação de XML de Nota Fiscal no Caixa]]
