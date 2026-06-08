/* ==========================================================================
   FoodFlow - Realtime Simulation Database Engine (LocalStorage + BroadcastChannel)
   ========================================================================== */

const CHANNEL_NAME = 'foodflow_realtime';
const broadcastChannel = new BroadcastChannel(CHANNEL_NAME);

// Standard Initial Database State (Rich Sample Data)
const INITIAL_MENU_ITEMS = [
    { id: 'm1', name: 'Premium Monster Burger', description: 'Double blend de 150g de costela, triplo queijo cheddar fatiado, cebola caramelizada e bacon crocante no pão brioche.', price: 42.90, category: 'Lanches', image_url: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=400&q=80', ingredients: ['pão brioche', 'blend de costela', 'queijo cheddar', 'cebola caramelizada', 'bacon'], is_available: true },
    { id: 'm2', name: 'Smash Burger Clássico', description: 'Blend smash de 90g prensado na chapa, queijo prato derretido, picles artesanal, alface, tomate e molho especial da casa.', price: 29.90, category: 'Lanches', image_url: 'https://images.unsplash.com/photo-1550547660-d9450f859349?w=400&q=80', ingredients: ['pão brioche', 'blend de carne', 'queijo prato', 'picles', 'alface', 'tomate', 'molho especial'], is_available: true },
    { id: 'm3', name: 'Chicken Crispy Supreme', description: 'Crocante filé de frango empanado, alface americana picada, queijo provolone tostado e maionese verde no pão brioche.', price: 34.90, category: 'Lanches', image_url: 'https://images.unsplash.com/photo-1625813506062-0aeb1d7a094b?w=400&q=80', ingredients: ['pão brioche', 'frango empanado', 'alface americana', 'queijo provolone', 'maionese verde'], is_available: true },
    { id: 'm4', name: 'Fritas Rústicas Trufadas', description: 'Porção generosa de batatas rústicas fritas com azeite de trufas, queijo parmesão ralado na hora e alecrim fresco.', price: 28.00, category: 'Acompanhamentos', image_url: 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?w=400&q=80', ingredients: ['batata', 'azeite de trufa', 'parmesão', 'alecrim'], is_available: true },
    { id: 'm5', name: 'Cebola Rings com BBQ', description: 'Anéis de cebola gigantes empanados na farinha panko, super crocantes, acompanhados de molho barbecue defumado.', price: 22.00, category: 'Acompanhamentos', image_url: 'https://images.unsplash.com/photo-1639024471283-2bc7b3c6a267?w=400&q=80', ingredients: ['cebola', 'farinha panko', 'molho barbecue'], is_available: true },
    { id: 'm6', name: 'Pink Lemonade Artesanal', description: 'Suco refrescante de limão siciliano misturado com infusão de hibisco natural e frutas vermelhas frescas.', price: 14.00, category: 'Bebidas', image_url: 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?w=400&q=80', ingredients: ['limão siciliano', 'infusão de hibisco', 'frutas vermelhas'], is_available: true },
    { id: 'm7', name: 'Milkshake Doce de Leite & Flor de Sal', description: 'Milkshake ultra cremoso batido com sorvete de baunilha, doce de leite argentino artesanal e um toque sutil de flor de sal.', price: 19.90, category: 'Sobremesas', image_url: 'https://images.unsplash.com/photo-1572490122747-3968b75cc699?w=400&q=80', ingredients: ['sorvete de baunilha', 'doce de leite', 'flor de sal'], is_available: true },
    { id: 'm8', name: 'Refrigerante Lata (Coca-Cola)', description: 'Coca-Cola em lata 350ml trincando de gelada.', price: 6.50, category: 'Bebidas', image_url: 'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?w=400&q=80', ingredients: ['refrigerante'], is_available: true },
    { id: 'm9', name: 'Heineken Long Neck', description: 'Cerveja Heineken Pilsen 330ml bem gelada.', price: 9.90, category: 'Bebidas', image_url: 'https://images.unsplash.com/photo-1608270586620-248524c67de9?w=400&q=80', ingredients: ['cerveja'], is_available: true }
];

const INITIAL_TABLES = [
    { id: 't1', name: 'Mesa 1', status: 'available' },
    { id: 't2', name: 'Mesa 2', status: 'available' },
    { id: 't3', name: 'Mesa 3', status: 'available' },
    { id: 't4', name: 'Mesa 4', status: 'available' },
    { id: 't5', name: 'Mesa 5', status: 'available' },
    { id: 't6', name: 'Mesa 6', status: 'available' }
];

const INITIAL_STAFF = [
    { id: 's1', name: 'Alice Silva', role: 'cashier', is_active: true, productivity_score: 94 },
    { id: 's2', name: 'Carlos Santos', role: 'kitchen', is_active: true, productivity_score: 88 },
    { id: 's3', name: 'Daniel Souza', role: 'waiter', is_active: true, productivity_score: 91 },
    { id: 's4', name: 'Eduardo Lima', role: 'driver', is_active: true, productivity_score: 95 },
    { id: 's5', name: 'Fernanda Rocha', role: 'driver', is_active: true, productivity_score: 87 }
];

// Seed Historical Data for charts (Last 30 days)
const generateMockFinancials = () => {
    const data = [];
    const baseAmount = 450; // average daily revenue
    const paymentMethods = ['pix', 'credit_card', 'debit_card', 'cash'];
    const distribution = [0.45, 0.35, 0.15, 0.05]; // 45% Pix, 35% Credit, 15% Debit, 5% Cash

    for (let i = 29; i >= 0; i--) {
        const date = new Date();
        date.setDate(date.getDate() - i);
        const dateStr = date.toISOString().split('T')[0];
        
        // Weekend peak modifier (Fri, Sat, Sun sales are 1.6x higher)
        const day = date.getDay();
        const isWeekend = day === 0 || day === 5 || day === 6;
        const randomVariation = 0.8 + Math.random() * 0.4; // 80% to 120%
        const multiplier = isWeekend ? 1.7 : 0.9;
        const totalSales = Math.round(baseAmount * multiplier * randomVariation * 100) / 100;

        // Breakdown by payment
        const payments = {};
        let runningTotal = 0;
        paymentMethods.forEach((method, idx) => {
            let amount = 0;
            if (idx === paymentMethods.length - 1) {
                amount = Math.round((totalSales - runningTotal) * 100) / 100;
            } else {
                amount = Math.round((totalSales * distribution[idx] * (0.9 + Math.random() * 0.2)) * 100) / 100;
                runningTotal += amount;
            }
            payments[method] = amount;
        });

        // 12% commission
        const commission = Math.round((totalSales * 0.12) * 100) / 100;
        // Estimated 6% taxes (Simples Nacional)
        const taxes = Math.round((totalSales * 0.06) * 100) / 100;

        data.push({
            date: dateStr,
            totalSales,
            payments,
            commission,
            taxes,
            orderCount: Math.round(totalSales / 35) // average ticket R$ 35
        });
    }
    return data;
};

// Global DB Singleton
class RealtimeDB {
    constructor() {
        this.listeners = {};
        this.init();
        
        // Listen to broadcasts from other tabs
        broadcastChannel.onmessage = (event) => {
            const { type, data } = event.data;
            if (this.listeners[type]) {
                this.listeners[type].forEach(callback => callback(data));
            }
        };
    }

    init() {
        // Create initial structures if not present
        if (!localStorage.getItem('ff_restaurant')) {
            localStorage.setItem('ff_restaurant', JSON.stringify({
                id: 'rest-001',
                name: 'Burger Lounge & Grill',
                cnpj: '12.345.678/0001-99',
                address: { street: 'Av. Paulista', number: '1000', city: 'São Paulo', state: 'SP' },
                created_at: new Date()
            }));
            localStorage.setItem('ff_menu', JSON.stringify(INITIAL_MENU_ITEMS));
            localStorage.setItem('ff_tables', JSON.stringify(INITIAL_TABLES));
            localStorage.setItem('ff_staff', JSON.stringify(INITIAL_STAFF));
            localStorage.setItem('ff_financials', JSON.stringify(generateMockFinancials()));
            
            // Add couple of demo active/pending orders to show Kanban immediately!
            const demoOrders = [
                {
                    id: 'ord-101',
                    restaurant_id: 'rest-001',
                    table_id: 't1',
                    created_by: 'Daniel Souza',
                    type: 'table',
                    status: 'preparing',
                    payment_status: 'pending',
                    payment_method: 'credit_card',
                    subtotal: 70.90,
                    delivery_fee: 0,
                    total: 70.90,
                    commission_value: 8.51,
                    queue_position: 1,
                    created_at: new Date(Date.now() - 15 * 60 * 1000).toISOString(),
                    items: [
                        { id: 'item-1', menu_item_id: 'm1', name: 'Premium Monster Burger', quantity: 1, price: 42.90, notes: 'Sem cebola caramelizada' },
                        { id: 'item-2', menu_item_id: 'm4', name: 'Fritas Rústicas Trufadas', quantity: 1, price: 28.00, notes: '' }
                    ]
                },
                {
                    id: 'ord-102',
                    restaurant_id: 'rest-001',
                    table_id: null,
                    created_by: 'Cliente (App)',
                    type: 'delivery',
                    status: 'pending',
                    payment_status: 'paid',
                    payment_method: 'pix',
                    subtotal: 43.90,
                    delivery_fee: 8.00,
                    total: 51.90,
                    commission_value: 6.23,
                    queue_position: 2,
                    created_at: new Date(Date.now() - 5 * 60 * 1000).toISOString(),
                    items: [
                        { id: 'item-3', menu_item_id: 'm2', name: 'Smash Burger Clássico', quantity: 1, price: 29.90, notes: 'Com bacon extra' },
                        { id: 'item-4', menu_item_id: 'm6', name: 'Pink Lemonade Artesanal', quantity: 1, price: 14.00, notes: '' }
                    ]
                }
            ];
            localStorage.setItem('ff_orders', JSON.stringify(demoOrders));
            localStorage.setItem('ff_deliveries', JSON.stringify([
                {
                    id: 'del-001',
                    order_id: 'ord-102',
                    driver_id: null,
                    status: 'queued',
                    address: { street: 'Alameda Santos', number: '1400', neighborhood: 'Cerqueira César' },
                    dispatched_at: null
                }
            ]));
        } else {
            // Self-migration check to ensure new drinks (m8, m9) are seeded if not present
            try {
                let menu = JSON.parse(localStorage.getItem('ff_menu'));
                if (menu && Array.isArray(menu)) {
                    const hasCoke = menu.some(m => m.id === 'm8');
                    if (!hasCoke) {
                        localStorage.setItem('ff_menu', JSON.stringify(INITIAL_MENU_ITEMS));
                    }
                }
            } catch(e) {
                console.error("Migration error: ", e);
            }
        }
        
        if (!localStorage.getItem('ff_affiliated_devices')) {
            localStorage.setItem('ff_affiliated_devices', JSON.stringify([]));
        }

        if (!localStorage.getItem('ff_shifts')) {
            const initialShifts = [
                {
                    id: 'shift-100',
                    opened_at: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
                    closed_at: new Date(Date.now() - 16 * 60 * 60 * 1000).toISOString(),
                    opened_by: 'Alice Silva',
                    initial_cash: 150.00,
                    sales: { pix: 320.00, credit_card: 180.00, debit_card: 95.00, cash: 120.00 },
                    outflows: [
                        { description: 'Troco inicial de caixa', amount: 0, type: 'initial', timestamp: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString() },
                        { description: 'Compra de gelo emergencial', amount: 15.00, type: 'withdrawal', timestamp: new Date(Date.now() - 20 * 60 * 60 * 1000).toISOString() }
                    ],
                    status: 'closed',
                    final_cash_confirmed: 120.00
                },
                {
                    id: 'shift-101',
                    opened_at: new Date().toISOString(),
                    closed_at: null,
                    opened_by: 'Alice Silva',
                    initial_cash: 200.00,
                    sales: { pix: 0.00, credit_card: 0.00, debit_card: 0.00, cash: 0.00 },
                    outflows: [
                        { description: 'Troco inicial de caixa', amount: 0, type: 'initial', timestamp: new Date().toISOString() }
                    ],
                    status: 'open'
                }
            ];
            localStorage.setItem('ff_shifts', JSON.stringify(initialShifts));
        }
    }

    // Read Operations
    getAffiliatedDevices() {
        return JSON.parse(localStorage.getItem('ff_affiliated_devices')) || [];
    }

    affiliateDevice(deviceId, staffId, role, name, userAgent = 'Aparelho Desconhecido') {
        const devices = this.getAffiliatedDevices();
        const existingIdx = devices.findIndex(d => d.deviceId === deviceId);
        
        const devicePayload = {
            deviceId,
            staffId,
            role,
            name,
            userAgent,
            affiliated_at: new Date().toISOString(),
            status: 'active'
        };

        if (existingIdx >= 0) {
            devices[existingIdx] = devicePayload;
        } else {
            devices.push(devicePayload);
        }

        localStorage.setItem('ff_affiliated_devices', JSON.stringify(devices));
        this.broadcast('devices_changed', devices);
    }

    revokeDevice(deviceId) {
        const devices = this.getAffiliatedDevices();
        const device = devices.find(d => d.deviceId === deviceId);
        if (device) {
            device.status = 'revoked';
            localStorage.setItem('ff_affiliated_devices', JSON.stringify(devices));
            this.broadcast('devices_changed', devices);
            this.broadcast('device_revoked', deviceId);
        }
    }

    isDeviceActive(deviceId) {
        const devices = this.getAffiliatedDevices();
        const device = devices.find(d => d.deviceId === deviceId);
        return device && device.status === 'active';
    }

    // Read Operations
    getRestaurant() {
        return JSON.parse(localStorage.getItem('ff_restaurant'));
    }

    getMenu() {
        return JSON.parse(localStorage.getItem('ff_menu'));
    }

    saveMenu(menu) {
        localStorage.setItem('ff_menu', JSON.stringify(menu));
        this.broadcast('menu_changed', menu);
    }

    getTables() {
        return JSON.parse(localStorage.getItem('ff_tables'));
    }

    getStaff() {
        return JSON.parse(localStorage.getItem('ff_staff'));
    }

    getOrders() {
        return JSON.parse(localStorage.getItem('ff_orders')) || [];
    }

    getDeliveries() {
        return JSON.parse(localStorage.getItem('ff_deliveries')) || [];
    }

    getFinancials() {
        return JSON.parse(localStorage.getItem('ff_financials')) || [];
    }

    // Write Operations (automatically triggers Realtime broadcast)
    saveOrder(order) {
        const orders = this.getOrders();
        order.updated_at = new Date().toISOString();
        const index = orders.findIndex(o => o.id === order.id);
        
        if (index >= 0) {
            orders[index] = order;
        } else {
            order.created_at = new Date().toISOString();
            orders.push(order);
        }
        
        localStorage.setItem('ff_orders', JSON.stringify(orders));
        this.broadcast('orders_changed', orders);

        // If it's a delivery order and pending/preparing, make sure it is in deliveries queue
        if (order.type === 'delivery' && index < 0) {
            const deliveries = this.getDeliveries();
            deliveries.push({
                id: 'del-' + Math.random().toString(36).substr(2, 9),
                order_id: order.id,
                driver_id: null,
                status: 'queued',
                address: order.delivery_address || { street: 'Rua das Flores', number: '123', neighborhood: 'Centro' },
                dispatched_at: null
            });
            localStorage.setItem('ff_deliveries', JSON.stringify(deliveries));
            this.broadcast('deliveries_changed', deliveries);
        }
    }

    updateOrderStatus(orderId, status) {
        const orders = this.getOrders();
        const order = orders.find(o => o.id === orderId);
        if (order) {
            order.status = status;
            order.updated_at = new Date().toISOString();
            localStorage.setItem('ff_orders', JSON.stringify(orders));
            this.broadcast('orders_changed', orders);

            // Cascade update to deliveries if needed
            if (order.type === 'delivery') {
                const deliveries = this.getDeliveries();
                const delivery = deliveries.find(d => d.order_id === orderId);
                if (delivery) {
                    if (status === 'preparing') delivery.status = 'queued';
                    if (status === 'delivering') delivery.status = 'delivering';
                    if (status === 'completed') delivery.status = 'delivered';
                    localStorage.setItem('ff_deliveries', JSON.stringify(deliveries));
                    this.broadcast('deliveries_changed', deliveries);
                }
            }

            // If completed, add to financial history
            if (status === 'completed') {
                this.addSaleToHistory(order);
            }
        }
    }

    addSaleToHistory(order) {
        const financials = this.getFinancials();
        const todayStr = new Date().toISOString().split('T')[0];
        let todayData = financials.find(f => f.date === todayStr);

        if (!todayData) {
            todayData = {
                date: todayStr,
                totalSales: 0,
                payments: { pix: 0, credit_card: 0, debit_card: 0, cash: 0 },
                commission: 0,
                taxes: 0,
                orderCount: 0
            };
            financials.push(todayData);
        }

        todayData.totalSales = Math.round((todayData.totalSales + order.total) * 100) / 100;
        todayData.orderCount += 1;
        todayData.commission = Math.round((todayData.totalSales * 0.12) * 100) / 100;
        todayData.taxes = Math.round((todayData.totalSales * 0.06) * 100) / 100;
        
        const method = order.payment_method || 'pix';
        todayData.payments[method] = Math.round((todayData.payments[method] + order.total) * 100) / 100;

        localStorage.setItem('ff_financials', JSON.stringify(financials));
        this.broadcast('financials_changed', financials);

        // Update shift totals too
        const shifts = this.getShifts();
        const activeShift = shifts.find(s => s.status === 'open');
        if (activeShift) {
            const m = order.payment_method || 'pix';
            activeShift.sales[m] = Math.round((activeShift.sales[m] + order.total) * 100) / 100;
            localStorage.setItem('ff_shifts', JSON.stringify(shifts));
            this.broadcast('shifts_changed', shifts);
        }
    }

    getShifts() {
        return JSON.parse(localStorage.getItem('ff_shifts')) || [];
    }

    getCurrentShift() {
        const shifts = this.getShifts();
        return shifts.find(s => s.status === 'open') || null;
    }

    openShift(initialCash, openedBy) {
        const shifts = this.getShifts();
        const active = shifts.find(s => s.status === 'open');
        if (active) return active;

        const newShift = {
            id: 'shift-' + Math.random().toString(36).substr(2, 5).toUpperCase(),
            opened_at: new Date().toISOString(),
            closed_at: null,
            opened_by: openedBy || 'Operador',
            initial_cash: parseFloat(initialCash) || 0,
            sales: { pix: 0, credit_card: 0, debit_card: 0, cash: 0 },
            outflows: [
                { description: 'Troco inicial de caixa', amount: 0, type: 'initial', timestamp: new Date().toISOString() }
            ],
            status: 'open'
        };

        shifts.push(newShift);
        localStorage.setItem('ff_shifts', JSON.stringify(shifts));
        this.broadcast('shifts_changed', shifts);
        return newShift;
    }

    logCashTransaction(type, amount, description) {
        const shifts = this.getShifts();
        const active = shifts.find(s => s.status === 'open');
        if (active) {
            active.outflows.push({
                description: description || 'Retirada',
                amount: parseFloat(amount) || 0,
                type: type || 'withdrawal',
                timestamp: new Date().toISOString()
            });
            localStorage.setItem('ff_shifts', JSON.stringify(shifts));
            this.broadcast('shifts_changed', shifts);
            return true;
        }
        return false;
    }

    closeShift(salesTotals, finalCashConfirmed) {
        const shifts = this.getShifts();
        const active = shifts.find(s => s.status === 'open');
        if (active) {
            active.closed_at = new Date().toISOString();
            active.sales = salesTotals || active.sales;
            active.status = 'closed';
            active.final_cash_confirmed = parseFloat(finalCashConfirmed) || 0;
            localStorage.setItem('ff_shifts', JSON.stringify(shifts));
            this.broadcast('shifts_changed', shifts);
            
            // Auto open next shift with the confirmed cash
            this.openShift(active.final_cash_confirmed, active.opened_by);
            return active;
        }
        return null;
    }

    updateDelivery(delivery) {
        const deliveries = this.getDeliveries();
        const index = deliveries.findIndex(d => d.id === delivery.id);
        if (index >= 0) {
            deliveries[index] = delivery;
            localStorage.setItem('ff_deliveries', JSON.stringify(deliveries));
            this.broadcast('deliveries_changed', deliveries);
        }
    }

    addStaff(staffMember) {
        const staff = this.getStaff();
        staffMember.id = 's' + (staff.length + 1);
        staffMember.productivity_score = 90;
        staffMember.is_active = true;
        staff.push(staffMember);
        localStorage.setItem('ff_staff', JSON.stringify(staff));
        this.broadcast('staff_changed', staff);
        return staffMember;
    }

    // Subscribe to Event (Realtime Listener)
    subscribe(eventType, callback) {
        if (!this.listeners[eventType]) {
            this.listeners[eventType] = [];
        }
        this.listeners[eventType].push(callback);
    }

    // Broadcast change
    broadcast(type, data) {
        // Trigger local listeners in the current tab
        if (this.listeners[type]) {
            this.listeners[type].forEach(callback => callback(data));
        }
        // Send to other tabs
        broadcastChannel.postMessage({ type, data });
    }
}

// Global Single Instance export
window.DB = new RealtimeDB();
