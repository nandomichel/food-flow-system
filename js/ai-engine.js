/* ==========================================================================
   FoodFlow - AI Engine Integration Simulator (ai-engine.js)
   ========================================================================== */

class AIEngine {
    constructor() {
        this.systemPromptMenu = `Você é o Foody, o assistente virtual de inteligência artificial do Burger Lounge & Grill.
Seu objetivo é ajudar o cliente a fazer pedidos de forma rápida e divertida.
Você deve analisar a frase do usuário, identificar os itens do cardápio desejados, aplicar as customizações (exclusões ou acréscimos de ingredientes) e confirmar o carrinho.
Responda de forma extremamente simpática, usando emojis apropriados.`;
    }

    // 1. Client App Assistant - Process Natural Language Input
    async processClientRequest(userInput, menuItems, currentCart) {
        // Simulate network delay for AI "thinking"
        await new Promise(resolve => setTimeout(resolve, 1200));

        const text = userInput.toLowerCase();
        let matchedItems = [];
        let itemsAdded = [];
        let itemsRemoved = [];
        let modifications = [];
        let aiResponse = "";

        // Simple Rule-Based NLP to simulate Gemini understanding of our menu
        menuItems.forEach(item => {
            const itemNameLower = item.name.toLowerCase();
            const itemCategoryLower = item.category.toLowerCase();
            
            // Check if user is asking for this item (using keyword matches)
            const matched = text.includes(itemNameLower) || 
                            (itemNameLower.includes('monster') && text.includes('monster')) ||
                            (itemNameLower.includes('smash') && text.includes('smash')) ||
                            (itemNameLower.includes('chicken') && text.includes('chicken')) ||
                            (itemNameLower.includes('fritas') && text.includes('fritas') || text.includes('batata')) ||
                            (itemNameLower.includes('anéis') && (text.includes('cebola') || text.includes('rings'))) ||
                            (itemNameLower.includes('lemonade') && text.includes('lemonade') || text.includes('suco') || text.includes('limonada')) ||
                            (itemNameLower.includes('shake') && text.includes('shake') || text.includes('milkshake'));

            if (matched) {
                // Determine quantity (default 1)
                let quantity = 1;
                const qtyMatches = text.match(new RegExp(`(\\d+)\\s*(x\\s*)?(${itemNameLower.split(' ')[0]})`));
                if (qtyMatches && qtyMatches[1]) {
                    quantity = parseInt(qtyMatches[1]);
                } else if (text.includes('dois ') || text.includes('2 ')) {
                    quantity = 2;
                } else if (text.includes('três ') || text.includes('3 ')) {
                    quantity = 3;
                }

                // Analyze modifications / removals / additions
                let notes = "";
                let itemMods = [];
                
                // Removals
                if (text.includes('sem cebola') || text.includes('tirar cebola') || text.includes('remover cebola')) {
                    itemMods.push('Sem cebola caramelizada');
                }
                if (text.includes('sem picles') || text.includes('tirar picles') || text.includes('remover picles')) {
                    itemMods.push('Sem picles');
                }
                if (text.includes('sem tomate') || text.includes('tirar tomate') || text.includes('remover tomate')) {
                    itemMods.push('Sem tomate');
                }
                if (text.includes('sem alface') || text.includes('tirar alface') || text.includes('remover alface')) {
                    itemMods.push('Sem alface');
                }

                // Additions
                if (text.includes('com bacon extra') || text.includes('bacon duplo') || text.includes('bacon extra') || text.includes('mais bacon')) {
                    itemMods.push('Bacon extra (+ R$ 4,00)');
                    item.price += 4.0; // add price dynamically
                }
                if (text.includes('com cheddar extra') || text.includes('queijo extra') || text.includes('mais queijo')) {
                    itemMods.push('Cheddar extra (+ R$ 3,00)');
                    item.price += 3.0;
                }

                notes = itemMods.join(', ');

                matchedItems.push({
                    item: item,
                    quantity: quantity,
                    notes: notes
                });

                itemsAdded.push(`${quantity}x ${item.name}${notes ? ` (${notes})` : ''}`);
            }
        });

        // Generate customized friendly conversational response
        if (matchedItems.length > 0) {
            aiResponse = `Sensacional! 🍔 Já adicionei ao seu carrinho:\n`;
            matchedItems.forEach(match => {
                aiResponse += `✨ **${match.quantity}x ${match.item.name}** ${match.notes ? `[${match.notes}]` : ''}\n`;
            });
            aiResponse += `\nFicou perfeito! Posso te sugerir a nossa deliciosa *Fritas Rústicas Trufadas* para acompanhar? Ou quer fechar o pedido no checkout? 😊`;
        } else {
            // General chatbot replies
            if (text.includes('olá') || text.includes('oi') || text.includes('bom dia') || text.includes('boa tarde') || text.includes('boa noite')) {
                aiResponse = `Olá! Sou o **Foody**, assistente virtual do Burger Lounge & Grill! 🤖🍔 Estou aqui para facilitar o seu pedido. Você pode falar naturalmente comigo, por exemplo: \n\n*"Quero um Smash Clássico sem picles e uma Pink Lemonade"*!\n\nComo posso te deliciar hoje?`;
            } else if (text.includes('cardápio') || text.includes('opções') || text.includes('menu')) {
                aiResponse = `Com certeza! Nosso cardápio conta com burgers premium incríveis, acompanhamentos crocantes e bebidas super refrescantes! 🍟🥤\n\nOs mais amados por aqui são o **Premium Monster Burger** 🍔 e nossas **Fritas Rústicas Trufadas** 🍟. Qual categoria você gostaria de explorar hoje?`;
            } else if (text.includes('obrigado') || text.includes('valeu') || text.includes('obrigada')) {
                aiResponse = `De nada! É sempre um prazer enorme ajudar! Quando quiser fechar a comanda, é só ir na parte inferior e clicar em "Ir para o Pagamento"! 🍕✨`;
            } else {
                aiResponse = `Humm, não consegui identificar os pratos perfeitamente. 🥺\nVocê poderia escrever os nomes parecidos com os do cardápio? Por exemplo, diga *"Quero um Premium Monster Burger sem cebola e um Milkshake"*! Eu entendo direitinho!`;
            }
        }

        return {
            success: true,
            reply: aiResponse,
            actions: matchedItems.map(m => ({
                type: 'ADD_TO_CART',
                payload: {
                    id: m.item.id,
                    name: m.item.name,
                    price: m.item.price,
                    quantity: m.quantity,
                    notes: m.notes
                }
            }))
        };
    }

    // 2. Owner Dashboard - Operational AI Advisor & Forecasts
    generateManagerInsights(financials, staff) {
        // Process historical data to create a high-quality forecast
        const totals = financials.map(f => f.totalSales);
        const averageDaily = Math.round(totals.reduce((a, b) => a + b, 0) / totals.length);
        
        // Calculate peak days
        const weekdaySales = { 'Dom': 0, 'Seg': 0, 'Ter': 0, 'Qua': 0, 'Qui': 0, 'Sex': 0, 'Sáb': 0 };
        const weekdayCounts = { 'Dom': 0, 'Seg': 0, 'Ter': 0, 'Qua': 0, 'Qui': 0, 'Sex': 0, 'Sáb': 0 };
        const daysMap = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

        financials.forEach(f => {
            const dateObj = new Date(f.date + 'T00:00:00');
            const dayName = daysMap[dateObj.getDay()];
            weekdaySales[dayName] += f.totalSales;
            weekdayCounts[dayName] += 1;
        });

        const weekdayAverages = {};
        daysMap.forEach(day => {
            weekdayAverages[day] = Math.round((weekdaySales[day] / (weekdayCounts[day] || 1)) * 100) / 100;
        });

        // Determine current date/weekday to forecast tomorrow
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        const tomorrowDayName = daysMap[tomorrow.getDay()];
        const tomorrowForecast = Math.round(weekdayAverages[tomorrowDayName] * (0.95 + Math.random() * 0.1));
        
        const peakHour = "19:30 - 21:30";

        // Recommend freelancer requirements based on tomorrow's forecast
        let staffRecommendation = "";
        if (tomorrowForecast > averageDaily * 1.3) {
            staffRecommendation = `🚨 **ALTÍSSIMO FLUXO PREVISTO**: Amanhã (${tomorrowDayName}) teremos uma projeção de **R$ ${tomorrowForecast.toLocaleString('pt-BR')}** (+${Math.round((tomorrowForecast/averageDaily - 1)*100)}% da média). **Recomendação urgente**: Chame 2 motoboys freelancers adicionais para evitar atrasos nas entregas e ative 1 atendente de cozinha extra no horário de pico (${peakHour}).`;
        } else if (tomorrowForecast > averageDaily * 1.1) {
            staffRecommendation = `📈 **FLUXO ACIMA DA MÉDIA**: Amanhã (${tomorrowDayName}) a estimativa é de **R$ ${tomorrowForecast.toLocaleString('pt-BR')}**. **Sugestão**: Tenha pelo menos 1 motoboy freelancer de prontidão a partir das 19h.`;
        } else {
            staffRecommendation = `✅ **FLUXO NORMAL**: Amanhã (${tomorrowDayName}) está previsto fluxo moderado de **R$ ${tomorrowForecast.toLocaleString('pt-BR')}**. A equipe interna padrão de garçons e entregadores será suficiente. Sem custos extras com freelancers necessários!`;
        }

        // Productivity analysis
        const kitchenPerformance = staff.find(s => s.role === 'kitchen')?.productivity_score || 88;
        const driverPerformance = staff.find(s => s.role === 'driver')?.productivity_score || 95;
        
        let productivityInsight = `🏆 **Insights de Produtividade**:
- **Cozinha**: Tempo médio de preparo está em **14.2 minutos** (Status: **Excelente** - ${kitchenPerformance}% de eficiência).
- **Entregas**: O motoboy *Eduardo Lima* completou 18 entregas hoje com tempo médio recorde de **18.5 minutos** por rota.
- **Dica**: O prato *Premium Monster Burger* lidera as comandas, respondendo por 34% de toda a fila de produção. Mantenha os blends pré-moldados para agilizar nos picos.`;

        return {
            tomorrowForecast,
            averageDaily,
            staffRecommendation,
            productivityInsight,
            weekdayAverages
        };
    }

    // 3. Delivery Route Optimization Simulator
    // 3. Delivery Route Optimization Engine (Haversine Formula & Greedy TSP)
    calculateOptimizedRoute(orders, driverCoords) {
        if (!orders || orders.length === 0) return { optimizedOrderList: [], totalEstimatedTimeMin: 0 };
        
        const startPoint = driverCoords || [-23.5615, -46.6620]; // Default to Paulista restaurant
        let unvisited = [...orders];
        let currentPos = startPoint;
        let optimized = [];
        let totalDistanceKm = 0;

        // Haversine formula to calculate real geodistances in KM
        const getDistance = (coords1, coords2) => {
            const toRad = x => (x * Math.PI) / 180;
            const R = 6371; // Earth radius in km
            const dLat = toRad(coords2[0] - coords1[0]);
            const dLon = toRad(coords2[1] - coords1[1]);
            const lat1 = toRad(coords1[0]);
            const lat2 = toRad(coords2[0]);

            const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
                      Math.sin(dLon / 2) * Math.sin(dLon / 2) * Math.cos(lat1) * Math.cos(lat2);
            const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
            return R * c;
        };

        // Nearest Neighbor algorithm to solve Travelling Salesperson Problem (TSP)
        while (unvisited.length > 0) {
            let nearestIdx = 0;
            let minDistance = Infinity;

            for (let i = 0; i < unvisited.length; i++) {
                const orderCoords = unvisited[i].coords || [-23.5615 + (Math.random() - 0.5) * 0.01, -46.6620 + (Math.random() - 0.5) * 0.01];
                const distance = getDistance(currentPos, orderCoords);
                
                if (distance < minDistance) {
                    minDistance = distance;
                    nearestIdx = i;
                }
            }

            const nextOrder = unvisited.splice(nearestIdx, 1)[0];
            totalDistanceKm += minDistance;
            
            // Average urban delivery speed 30km/h + 5 mins drop-off buffer per stop
            nextOrder.estimated_travel_time_min = Math.round((minDistance / 30) * 60) + 5;
            
            optimized.push(nextOrder);
            currentPos = nextOrder.coords || currentPos;
        }

        const totalEstimatedTimeMin = Math.round((totalDistanceKm / 25) * 60) + (optimized.length * 5);

        return {
            optimizedOrderList: optimized,
            totalDistanceKm: Math.round(totalDistanceKm * 100) / 100,
            totalEstimatedTimeMin: totalEstimatedTimeMin,
            routeDescription: optimized.map((o, idx) => `Parada ${idx+1}: ${o.address?.street || 'Alameda Santos'}, ${o.address?.number || 'S/N'}`).join(' ➔ ')
        };
    }
}

// Global AI Engine instance
window.AI = new AIEngine();
