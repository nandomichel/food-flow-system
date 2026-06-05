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
        await new Promise(resolve => setTimeout(resolve, 1000));

        const text = userInput.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); // remove accents
        
        let actions = [];
        let identifiedItemsList = [];
        let missingDetails = [];
        let orderType = null;
        let paymentMethod = null;

        // 1. Identify Order Type (Delivery, Takeaway, Table)
        if (/\b(tele|entrega|entregar|delivery|em casa|levar)\b/.test(text)) {
            orderType = 'delivery';
            actions.push({ type: 'SET_ORDER_TYPE', payload: 'delivery' });
        } else if (/\b(retirar|retirada|balcao|levar|pegar)\b/.test(text)) {
            orderType = 'takeaway';
            actions.push({ type: 'SET_ORDER_TYPE', payload: 'takeaway' });
        } else if (/\b(mesa|comer aqui|local|aqui)\b/.test(text)) {
            orderType = 'table';
            actions.push({ type: 'SET_ORDER_TYPE', payload: 'table' });
        }

        // 2. Identify Payment Method
        if (/\b(pix|transferencia)\b/.test(text)) {
            paymentMethod = 'pix';
            actions.push({ type: 'SET_PAYMENT_METHOD', payload: 'pix' });
        } else if (/\b(cartao|credito|debito|visa|master|elo|maquininha)\b/.test(text)) {
            paymentMethod = 'credit_card'; // default to credit
            actions.push({ type: 'SET_PAYMENT_METHOD', payload: 'credit_card' });
        } else if (/\b(dinheiro|troco|cash|fisico)\b/.test(text)) {
            paymentMethod = 'cash';
            actions.push({ type: 'SET_PAYMENT_METHOD', payload: 'cash' });
        }

        // 3. Clause Splitting for Products
        const clauses = text.split(/,|\be\b|\boutro\b|\boutra\b|\btambem\b|\balem\b/);
        let lastMatchedBurger = null;

        clauses.forEach(clause => {
            let cleanClause = clause.trim();
            if (!cleanClause) return;

            // Quantity detection
            let quantity = 1;
            const qtyWordMap = {
                'um': 1, 'uma': 1, '1': 1,
                'dois': 2, 'duas': 2, '2': 2,
                'tres': 3, '3': 3,
                'quatro': 4, '4': 4,
                'cinco': 5, '5': 5
            };
            
            for (let [word, val] of Object.entries(qtyWordMap)) {
                if (new RegExp(`\\b${word}\\b`).test(cleanClause)) {
                    quantity = val;
                    break;
                }
            }

            // Find matching item from menu
            let matchedItem = null;
            
            if (/\b(monster|bruto|monstro|completo|tudo|especial)\b/.test(cleanClause)) {
                matchedItem = menuItems.find(m => m.id === 'm1');
            } else if (/\b(smash|simples|classico|barato|comum)\b/.test(cleanClause)) {
                matchedItem = menuItems.find(m => m.id === 'm2');
            } else if (/\b(frango|chicken|crispy|empanado)\b/.test(cleanClause)) {
                matchedItem = menuItems.find(m => m.id === 'm3');
            } else if (/\b(batata|fritas|frita|trufada|porcao)\b/.test(cleanClause)) {
                matchedItem = menuItems.find(m => m.id === 'm4');
            } else if (/\b(aneis|rings|cebola rings)\b/.test(cleanClause) && !/\b(sem cebola|tirar cebola)\b/.test(cleanClause)) {
                matchedItem = menuItems.find(m => m.id === 'm5');
            } else if (/\b(pink|lemonade|limonada|suco)\b/.test(cleanClause)) {
                matchedItem = menuItems.find(m => m.id === 'm6');
            } else if (/\b(shake|milkshake|doce de leite|sobremesa)\b/.test(cleanClause) && !/\b(bis|chocolate)\b/.test(cleanClause)) {
                matchedItem = menuItems.find(m => m.id === 'm7');
            } else if (/\b(coca|refrigerante|refri|lata)\b/.test(cleanClause)) {
                matchedItem = menuItems.find(m => m.name.toLowerCase().includes('coca'));
            } else if (/\b(bis|chocolate|lacta)\b/.test(cleanClause)) {
                matchedItem = menuItems.find(m => m.name.toLowerCase().includes('bis'));
            } else if (/\b(heineken|cerveja|breja|gelada)\b/.test(cleanClause)) {
                matchedItem = menuItems.find(m => m.name.toLowerCase().includes('heineken'));
            } else if (/\b(hamburguer|burguer|lanche|comida|misto)\b/.test(cleanClause)) {
                if (cleanClause.includes('sem cebola') && lastMatchedBurger) {
                    matchedItem = lastMatchedBurger;
                } else {
                    matchedItem = menuItems.find(m => m.id === 'm2');
                }
            }

            if (!matchedItem && (cleanClause.includes('sem cebola') || cleanClause.includes('sem picles')) && lastMatchedBurger) {
                matchedItem = lastMatchedBurger;
            }

            if (matchedItem) {
                if (matchedItem.category === 'Lanches') {
                    lastMatchedBurger = matchedItem;
                }

                // Analyze modifications
                let itemMods = [];
                if (/\b(sem cebola|tirar cebola|remover cebola)\b/.test(cleanClause)) {
                    itemMods.push('Sem cebola caramelizada');
                }
                if (/\b(sem picles|tirar picles|remover picles)\b/.test(cleanClause)) {
                    itemMods.push('Sem picles');
                }
                if (/\b(sem tomate|tirar tomate|remover tomate)\b/.test(cleanClause)) {
                    itemMods.push('Sem tomate');
                }
                if (/\b(sem alface|tirar alface|remover alface)\b/.test(cleanClause)) {
                    itemMods.push('Sem alface');
                }
                if (/\b(bacon extra|bacon duplo|mais bacon)\b/.test(cleanClause)) {
                    itemMods.push('Bacon extra (+ R$ 4,00)');
                }
                if (/\b(cheddar extra|queijo extra|mais queijo)\b/.test(cleanClause)) {
                    itemMods.push('Cheddar extra (+ R$ 3,00)');
                }

                const notes = itemMods.join(', ');

                identifiedItemsList.push({
                    item: matchedItem,
                    quantity: quantity,
                    notes: notes
                });

                actions.push({
                    type: 'ADD_TO_CART',
                    payload: {
                        id: matchedItem.id,
                        name: matchedItem.name,
                        price: matchedItem.price,
                        quantity: quantity,
                        notes: notes
                    }
                });
            }
        });

        // 4. Construct response
        let reply = "";
        if (identifiedItemsList.length > 0) {
            reply = `Entendi perfeitamente! 🚀 Aqui está o que eu montei para você:\n\n`;
            identifiedItemsList.forEach(m => {
                reply += `*   **${m.quantity}x ${m.item.name}** ${m.notes ? `(${m.notes})` : ''}\n`;
            });
            reply += `\n`;

            if (orderType) {
                reply += `📦 **Modo:** ${orderType === 'delivery' ? 'Tele-Entrega' : orderType === 'takeaway' ? 'Retirada no Balcão' : 'Consumir no Local (Mesa)'}\n`;
            } else {
                missingDetails.push("Se deseja **entrega em casa**, **retirada no balcão** ou **pedido na mesa**");
            }

            if (paymentMethod) {
                reply += `💳 **Pagamento:** ${paymentMethod === 'pix' ? 'PIX' : paymentMethod === 'credit_card' ? 'Cartão de Crédito' : 'Dinheiro'}\n`;
            } else {
                missingDetails.push("A **forma de pagamento** desejada");
            }

            if (orderType === 'delivery') {
                missingDetails.push("O seu **endereço completo de entrega** e **CPF** para emissão da nota fiscal");
            }

            if (missingDetails.length > 0) {
                reply += `\n⚠️ **Faltam alguns detalhes para concluir:**\n`;
                missingDetails.forEach((detail, i) => {
                    reply += `${i+1}. ${detail}\n`;
                });
                reply += `\n💡 **Dica:** Não se preocupe! Você pode preencher essas informações facilmente clicando no botão **'Ir para o Pagamento'** no seu carrinho logo abaixo, onde tudo está pré-configurado!`;
            } else {
                reply += `\nTudo pronto! Seu carrinho foi atualizado automaticamente. Clique no botão de pagamento abaixo para confirmar os dados e finalizar! 😊✨`;
            }
        } else {
            // General conversation fallback
            if (/\b(ola|oi|bom dia|boa tarde|boa noite|tudo bem)\b/.test(text)) {
                reply = `Olá! Sou o **Foody**, atendente inteligente do Burger Lounge & Grill! 🤖🍔\n\nEstou pronto para anotar seu pedido. Você pode falar naturalmente comigo, usando gírias ou tudo em uma única frase! Por exemplo:\n\n*"Quero dois Monster com bacon extra, uma coca lata e fritas, pagar com pix pra entregar"*.\n\nComo posso te ajudar hoje?`;
            } else if (/\b(cardapio|menu|opcoes|lanches|sobremesa)\b/.test(text)) {
                reply = `Com certeza! Nosso menu conta com burgers premium (como o **Premium Monster** 🍔), acompanhamentos crocantes (como as **Fritas Trufadas** 🍟), refrigerantes/sucos gelados 🥤 e sobremesas incríveis. \n\nVocê pode simplesmente me dizer o que quer comer e beber, que eu adiciono no seu carrinho na hora!`;
            } else if (/\b(limpar|esvaziar|apagar)\b/.test(text)) {
                reply = `Carrinho limpo! Quando quiser, é só me dizer o seu novo pedido. 🧹`;
            } else {
                reply = `Hmm, não entendi muito bem. 🥺 Poderia repetir ou me dizer o que gostaria de comer? Lembre-se que você pode pedir por gírias ou falar tudo de uma vez, por exemplo: *"Quero um completo sem cebola e uma coca para tele-entrega"*!`;
            }
        }

        return {
            success: true,
            reply: reply,
            actions: actions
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
