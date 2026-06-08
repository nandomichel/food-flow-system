/* ==========================================================================
   FoodFlow - Cloud Sync Service (Supabase Real-Time Client)
   ========================================================================== */

// ⚠️ NOTA DE CUSTO: O Supabase possui um plano gratuito extremamente generoso
// (Free Tier) que inclui até 2 bancos de dados Postgres, escuta realtime 
// e até 50.000 usuários ativos por mês sem custo algum. 
// O ecossistema FoodFlow foi otimizado para rodar 100% dentro do plano grátis!

class SupabaseService {
    constructor() {
        // Chaves de conexão vazias por padrão para evitar quebra no modo simulação.
        // O administrador pode preencher essas variáveis após criar o projeto grátis no supabase.com
        this.supabaseUrl = window.SUPABASE_URL || '';
        this.supabaseKey = window.SUPABASE_KEY || '';
        this.client = null;
        this.isCloudActive = false;

        this.init();
    }

    init() {
        // Verifica se as chaves da nuvem foram fornecidas
        if (this.supabaseUrl && this.supabaseKey && window.supabase) {
            try {
                this.client = window.supabase.createClient(this.supabaseUrl, this.supabaseKey);
                this.isCloudActive = true;
                console.log("⚡ FoodFlow conectado com sucesso ao banco de dados Supabase na Nuvem!");
            } catch (error) {
                console.error("Falha ao inicializar cliente Supabase:", error);
                this.isCloudActive = false;
            }
        } else {
            console.log("ℹ️ FoodFlow operando no Modo de Simulação Local Realtime (Custo R$ 0,00).");
        }
    }

    // --- LEITURA DE DADOS ---

    async getMenu() {
        if (this.isCloudActive) {
            const { data, error } = await this.client
                .from('menu_items')
                .select('*')
                .eq('is_available', true);
            if (!error) return data;
            console.error("Erro ao buscar menu no Supabase:", error);
        }
        return window.DB.getMenu();
    }

    async getActiveOrders() {
        if (this.isCloudActive) {
            const { data, error } = await this.client
                .from('orders')
                .select('*, items:order_items(*)')
                .neq('status', 'completed')
                .neq('status', 'cancelled');
            if (!error) return data;
            console.error("Erro ao buscar pedidos no Supabase:", error);
        }
        return window.DB.getOrders();
    }

    // --- GRAVAÇÃO DE DADOS ---

    async createOrder(order) {
        if (this.isCloudActive) {
            try {
                // 1. Grava o cabeçalho do pedido
                const { data: orderData, error: orderError } = await this.client
                    .from('orders')
                    .insert([{
                        id: order.id,
                        restaurant_id: order.restaurant_id,
                        table_id: order.table_id,
                        created_by: order.created_by,
                        type: order.type,
                        status: order.status,
                        payment_status: order.payment_status,
                        payment_method: order.payment_method,
                        subtotal: order.subtotal,
                        delivery_fee: order.delivery_fee,
                        total: order.total,
                        commission_value: order.commission_value,
                        estimated_tax: order.estimated_tax || (order.total * 0.06),
                        delivery_address: order.delivery_address
                    }])
                    .select();

                if (orderError) throw orderError;

                // 2. Grava os itens vinculados ao pedido
                const itemsToInsert = order.items.map(item => ({
                    order_id: order.id,
                    menu_item_id: item.menu_item_id,
                    name: item.name,
                    quantity: item.quantity,
                    price: item.price,
                    notes: item.notes
                }));

                const { error: itemsError } = await this.client
                    .from('order_items')
                    .insert(itemsToInsert);

                if (itemsError) throw itemsError;

                return { success: true, order: orderData[0] };
            } catch (err) {
                console.error("Erro ao gravar pedido no Supabase:", err);
                return { success: false, error: err };
            }
        }

        // Fallback local
        window.DB.saveOrder(order);
        return { success: true, local: true };
    }

    async updateOrderStatus(orderId, status) {
        if (this.isCloudActive) {
            const { data, error } = await this.client
                .from('orders')
                .update({ status: status, updated_at: new Date().toISOString() })
                .eq('id', orderId);
            if (error) console.error("Erro ao atualizar status no Supabase:", error);
            return !error;
        }
        window.DB.updateOrderStatus(orderId, status);
        return true;
    }

    async getActiveDeliveries() {
        if (this.isCloudActive) {
            const { data, error } = await this.client
                .from('deliveries')
                .select('*, order:orders(*)')
                .neq('status', 'delivered');
            if (!error) {
                return data.map(d => ({
                    id: d.id,
                    order_id: d.order_id,
                    driver_id: d.driver_id,
                    status: d.status,
                    address: d.order?.delivery_address || { street: 'Rua das Flores', number: '123', neighborhood: 'Centro' },
                    dispatched_at: d.updated_at
                }));
            }
            console.error("Erro ao buscar entregas no Supabase:", error);
        }
        return window.DB.getDeliveries().filter(d => d.status !== 'delivered');
    }

    async updateDelivery(delivery) {
        if (this.isCloudActive) {
            const { error } = await this.client
                .from('deliveries')
                .update({
                    driver_id: delivery.driver_id,
                    status: delivery.status,
                    updated_at: new Date().toISOString()
                })
                .eq('id', delivery.id);
            if (error) console.error("Erro ao atualizar entrega no Supabase:", error);
            return !error;
        }
        window.DB.updateDelivery(delivery);
        return true;
    }

    // --- REALTIME SUBSCRIPTIONS (Escuta ativa de novos dados na Nuvem) ---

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
        // Fallback local
        window.DB.subscribe('orders_changed', callback);
    }

    subscribeToDeliveries(callback) {
        if (this.isCloudActive) {
            return this.client
                .channel('realtime:deliveries')
                .on('postgres_changes', { event: '*', schema: 'public', table: 'deliveries' }, payload => {
                    console.log('Alteração de Entrega recebida na Nuvem:', payload);
                    callback(payload);
                })
                .subscribe();
        }
        // Fallback local
        window.DB.subscribe('deliveries_changed', callback);
    }
}

// Global Cloud Sync Singleton
window.Cloud = new SupabaseService();
