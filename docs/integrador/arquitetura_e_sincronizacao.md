# 🏗️ Arquitetura e Sincronização em Tempo Real (Zero-Server Sync)

O FoodFlow foi projetado para funcionar de forma descentralizada e resiliente, utilizando uma estratégia de sincronização híbrida. Isso permite testar e demonstrar o sistema completo localmente a custo zero, enquanto mantém a facilidade de acionar uma retaguarda na nuvem.

---

## 1. Funcionamento do Barramento Local (Realtime Local Sync)

O motor central de sincronização local do ecossistema reside no arquivo [js/database.js](file:///C:/Users/Usuário/.gemini/antigravity/scratch/food-flow-system/js/database.js).

### Tecnologia Utilizada:
*   **`BroadcastChannel` API:** Canal de comunicação nativo dos navegadores modernos que permite a troca de mensagens bidirecional em tempo real entre contextos com a mesma origem (abas, janelas, iframe, etc.).
*   **`LocalStorage`:** Persistência síncrona dos dados estruturados no formato JSON na máquina local.

```mermaid
graph TD
    Client[client.html - App Cliente] <--> DB_Local[(LocalStorage ff_orders)]
    Waiter[waiter.html - App Garçom] <--> DB_Local
    Cashier[cashier.html - Frente de Caixa] <--> DB_Local
    Kitchen[kitchen.html - Kanban Cozinha] <--> DB_Local
    Driver[driver.html - App Motoboy] <--> DB_Local
    Owner[owner.html - Dashboard Dono] <--> DB_Local

    Client -- Eventos de Broadcast --> BC[BroadcastChannel: foodflow_realtime]
    Waiter -- Eventos de Broadcast --> BC
    Cashier -- Eventos de Broadcast --> BC
    Kitchen -- Eventos de Broadcast --> BC
    Driver -- Eventos de Broadcast --> BC
    Owner -- Eventos de Broadcast --> BC
```

### Mecanismo de Propagação:
1.  **Escrita local:** Quando qualquer subsistema atualiza um dado (ex.: `DB.saveOrder(order)`), o sistema grava o novo array em formato stringificado no `LocalStorage`.
2.  **Broadcast de saída:** O método `broadcast(type, data)` envia um payload de atualização através do canal `'foodflow_realtime'`.
3.  **Captura de entrada:** Todas as outras abas registradas recebem o evento no manipulador `broadcastChannel.onmessage` e disparam seus respectivos callbacks registrados com `DB.subscribe(eventType, callback)`. Isso força a renderização reativa das interfaces na tela.

---

## 2. Integração com a Nuvem (Supabase Real-Time Layer)

O arquivo [js/supabase-service.js](file:///C:/Users/Usuário/.gemini/antigravity/scratch/food-flow-system/js/supabase-service.js) é o adaptador responsável por gerenciar a comunicação com o Supabase.

### Arquitetura de Conexão Híbrida:
*   Caso o administrador defina chaves de conexão globais (`SUPABASE_URL` e `SUPABASE_KEY`) e a biblioteca do Supabase esteja carregada no escopo global (`window.supabase`), o sistema desvia as chamadas de banco de dados para a nuvem.
*   Se as chaves de conexão não estiverem configuradas, o sistema emite um alerta informativo no console e opera exclusivamente no **Modo de Simulação Local**.

### Sincronização em Nuvem (PostgreSQL Listeners):
```javascript
subscribeToOrders(callback) {
    if (this.isCloudActive) {
        return this.client
            .channel('realtime:orders')
            .on('postgres_changes', { event: '*', filter: `restaurant_id=eq.rest-001`, schema: 'public', table: 'orders' }, payload => {
                console.log('Alteração de Pedido recebida na Nuvem:', payload);
                callback(payload);
            })
            .subscribe();
    }
    window.DB.subscribe('orders_changed', callback);
}
```

A modelagem do banco relacional de produção está mapeada em [js/supabase-migration.sql](file:///C:/Users/Usuário/.gemini/antigravity/scratch/food-flow-system/js/supabase-migration.sql), contendo as tabelas `orders`, `order_items`, `menu_items`, `deliveries`, `affiliated_devices` e `shifts`.

---

## 💡 Diretrizes para Evolução de Código
Qualquer adição de novos recursos de banco de dados deve manter a estrutura simétrica:
1.  Adicionar o método de escrita local no Singleton `DB` em `js/database.js` e realizar o broadcast correspondente.
2.  Adicionar o método de escrita na nuvem correspondente na classe `SupabaseService` em `js/supabase-service.js` aplicando o fallback local caso a variável `isCloudActive` seja falsa.

---

## 🔗 Links Relacionados
*   [[docs/README|Voltar ao Portal de Documentação]]
*   [[docs/restaurante/fluxo_de_dispositivos|Segurança de Pareamento com local e nuvem]]
*   [[docs/restaurante/kanban_cozinha|Diagrama de Integração Modular]]
