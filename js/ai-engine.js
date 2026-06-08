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
        await new Promise(resolve => setTimeout(resolve, 800));

        const text = userInput.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); // remove accents
        
        let actions = [];
        let identifiedItemsList = [];
        let itemsToRemove = [];
        let reply = "";
        
        // --- 1. DETECT INTENTS ---
        let isFinalizeIntent = /\b(fechar|finalizar|concluir|checkout|pagar|so isso|isso e tudo|encerrar|terminar|enviar para a cozinha|enviar o pedido|fechar o pedido|pode fechar|esta pronto)\b/.test(text);
        let isPriceIntent = /\b(quanto custa|valor|preco|qual o valor|quanto e|quanto ta|tabela de precos)\b/.test(text);
        let isMenuIntent = /\b(cardapio|menu|opcoes|comida|bebida|oque tem|escolher|mostrar|ver as opcoes|que tem para comer)\b/.test(text);
        let isClearIntent = /\b(limpar|esvaziar|apagar|zerar|cancelar tudo)\b/.test(text);
        let isGreetingIntent = /\b(oi|ola|bom dia|boa tarde|boa noite|eae|fala|opa|tudo bem|tudo bom|como vai|olaola|oii|oiii)\b/.test(text);
        let isThanksIntent = /\b(obrigado|obrigada|valeu|agradecido|show|massa|perfeito|certo|ok|obg|valeuo|obrigadão)\b/.test(text);

        // --- 2. EXTRACT PERSISTENT METADATA (PAYMENT & DELIVERY) ---
        let orderType = null;
        let paymentMethod = null;

        if (/\b(tele|entrega|entregar|delivery|em casa|levar para casa|enviar em casa)\b/.test(text)) {
            orderType = 'delivery';
            actions.push({ type: 'SET_ORDER_TYPE', payload: 'delivery' });
        } else if (/\b(retirar|retirada|balcao|pegar no balcao|levar)\b/.test(text) && !/\b(levar para casa|enviar)\b/.test(text)) {
            orderType = 'takeaway';
            actions.push({ type: 'SET_ORDER_TYPE', payload: 'takeaway' });
        } else if (/\b(mesa|comer aqui|local|consumir aqui)\b/.test(text)) {
            orderType = 'table';
            actions.push({ type: 'SET_ORDER_TYPE', payload: 'table' });
        }

        if (/\b(pix|transferencia|chave pix)\b/.test(text)) {
            paymentMethod = 'pix';
            actions.push({ type: 'SET_PAYMENT_METHOD', payload: 'pix' });
        } else if (/\b(cartao|credito|debito|visa|master|elo|maquininha)\b/.test(text)) {
            paymentMethod = 'credit_card';
            actions.push({ type: 'SET_PAYMENT_METHOD', payload: 'credit_card' });
        } else if (/\b(dinheiro|troco|cash)\b/.test(text)) {
            paymentMethod = 'cash';
            actions.push({ type: 'SET_PAYMENT_METHOD', payload: 'cash' });
        }

        // --- 3. PARSE CLAUSES FOR PRODUCTS & QUANTITIES & MODIFICATIONS ---
        // Split by clauses so we can handle lists and referential terms
        const clauses = text.split(/,|\be\b|\boutro\b|\boutra\b|\btambem\b|\balem\b|\bmais\b|\bmais um\b|\bmais uma\b/);
        let lastMatchedBurger = null;
        let lastMatchedItemGeneral = null;

        clauses.forEach(clause => {
            let cleanClause = clause.trim();
            if (!cleanClause) return;

            // Check if this clause is a removal action
            let isRemoval = /\b(remover|tira|tirar|cancela|cancelar|retira|retirar|excluir|sem)\b/.test(cleanClause) && 
                            !/\b(sem cebola|sem picles|sem tomate|sem alface|sem molho)\b/.test(cleanClause); // excluding item modifications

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

            let matchedItem = null;
            
            // Rich colloquial synonyms for matching
            if (/\b(monster|bruto|monstro|completo|tudo|especial|grandao|costela)\b/.test(cleanClause)) {
                matchedItem = menuItems.find(m => m.id === 'm1');
            } else if (/\b(smash|simples|classico|barato|comum|tradicional|burguinho)\b/.test(cleanClause)) {
                matchedItem = menuItems.find(m => m.id === 'm2');
            } else if (/\b(frango|chicken|crispy|empanado|supreme|frangao)\b/.test(cleanClause)) {
                matchedItem = menuItems.find(m => m.id === 'm3');
            } else if (/\b(batata|fritas|frita|trufada|porcao|batatinha)\b/.test(cleanClause)) {
                matchedItem = menuItems.find(m => m.id === 'm4');
            } else if (/\b(aneis|rings|cebola rings|anel de cebola|cebola frita)\b/.test(cleanClause) && !/\b(sem cebola|tirar cebola)\b/.test(cleanClause)) {
                matchedItem = menuItems.find(m => m.id === 'm5');
            } else if (/\b(pink|lemonade|limonada|suco|hibisco)\b/.test(cleanClause)) {
                matchedItem = menuItems.find(m => m.id === 'm6');
            } else if (/\b(shake|milkshake|doce de leite|sobremesa|sorvete)\b/.test(cleanClause)) {
                matchedItem = menuItems.find(m => m.id === 'm7');
            } else if (/\b(coca|coca-cola|refri|refrigerante|lata|guarana)\b/.test(cleanClause)) {
                matchedItem = menuItems.find(m => m.id === 'm8') || menuItems.find(m => m.name.toLowerCase().includes('coca'));
            } else if (/\b(heineken|cerveja|breja|gelada|long neck)\b/.test(cleanClause)) {
                matchedItem = menuItems.find(m => m.id === 'm9') || menuItems.find(m => m.name.toLowerCase().includes('heineken'));
            } else if (/\b(hamburguer|burguer|lanche|comida|misto|x-tudo|burgao)\b/.test(cleanClause)) {
                if (cleanClause.includes('sem cebola') && lastMatchedBurger) {
                    matchedItem = lastMatchedBurger;
                } else {
                    matchedItem = menuItems.find(m => m.id === 'm2'); // Default to Smash Classic
                }
            }

            // Reference resolution (e.g. "outro sem cebola")
            if (!matchedItem && (cleanClause.includes('sem cebola') || cleanClause.includes('sem picles') || cleanClause.includes('sem tomate') || cleanClause.includes('bacon extra')) && lastMatchedItemGeneral) {
                matchedItem = lastMatchedItemGeneral;
            }

            if (matchedItem) {
                lastMatchedItemGeneral = matchedItem;
                if (matchedItem.category === 'Lanches') {
                    lastMatchedBurger = matchedItem;
                }

                // Parse ingredients exclusions and extras
                let itemMods = [];
                if (/\b(sem cebola|tirar cebola|remover cebola|sem cebola caramelizada)\b/.test(cleanClause)) {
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
                if (/\b(bacon extra|bacon duplo|mais bacon|com bacon)\b/.test(cleanClause)) {
                    itemMods.push('Bacon extra (+ R$ 4,00)');
                }
                if (/\b(cheddar extra|queijo extra|mais queijo|com queijo)\b/.test(cleanClause)) {
                    itemMods.push('Cheddar extra (+ R$ 3,00)');
                }

                const notes = itemMods.join(', ');

                if (isRemoval) {
                    itemsToRemove.push({ item: matchedItem, quantity: quantity });
                    actions.push({
                        type: 'REMOVE_FROM_CART',
                        payload: { id: matchedItem.id }
                    });
                } else {
                    identifiedItemsList.push({
                        item: matchedItem,
                        quantity: quantity,
                        notes: notes
                    });
                    
                    if (!isPriceIntent) {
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
                }
            }
        });

        // --- 4. DIALOG DECISION TREE ---
        
        // Phase: Greetings (Genuinely Human)
        if (isGreetingIntent && identifiedItemsList.length === 0 && itemsToRemove.length === 0) {
            reply = `Olá! Que alegria falar com você! 😊\n\nSou o **Foody**, o atendente virtual aqui do Burger Lounge & Grill. Estou pronto para te ajudar a montar o pedido perfeito!\n\nVocê gostaria de ver o nosso **cardápio** completo ou já sabe o que vai querer hoje? Pode pedir do seu jeito! 🍔🍟🥤`;
        }
        
        // Phase: Clear Cart
        else if (isClearIntent) {
            reply = `Tudo bem! Acabei de esvaziar o seu carrinho todinho. 🧹\n\nFique à vontade! Quando estiver pronto para recomeçar o seu pedido ou escolher algo novo, é só me mandar uma mensagem! 😉`;
            actions.push({ type: 'CLEAR_CART_ACTION' });
        } 
        
        // Phase: Cardapio
        else if (isMenuIntent) {
            reply = `Com certeza! Preparei uma lista rápida com as nossas delícias para você: 😋📜\n\n`;
            reply += `🍔 **Smash & Burgers Premium:**\n`;
            reply += `*   **Premium Monster Burger** (Costela, queijo cheddar e bacon crocante) - *R$ 42,90*\n`;
            reply += `*   **Smash Burger Clássico** (Prensado com picles artesanal) - *R$ 29,90*\n`;
            reply += `*   **Chicken Crispy Supreme** (Frango crocante de dar água na boca) - *R$ 34,90*\n\n`;
            reply += `🍟 **Para Acompanhar:**\n`;
            reply += `*   **Fritas Rústicas Trufadas** (Com azeite de trufas e parmesão) - *R$ 28,00*\n`;
            reply += `*   **Cebola Rings com BBQ** (Super sequinhos e crocantes) - *R$ 22,00*\n\n`;
            reply += `🥤 **Bebidas & Sobremesas:**\n`;
            reply += `*   **Refri Lata (Coca-Cola)** - *R$ 6,50* | **Heineken Long Neck** - *R$ 9,90*\n`;
            reply += `*   **Pink Lemonade Artesanal** - *R$ 14,00* | **Milkshake Doce de Leite** - *R$ 19,90*\n\n`;
            reply += `E aí, o que te deu mais água na boca? Pode me pedir que eu já coloco aqui no seu carrinho! 🍔🥤`;
        } 
        
        // Phase: Check Prices
        else if (isPriceIntent) {
            if (identifiedItemsList.length > 0) {
                reply = `Claro! Olha só os valores:\n\n`;
                identifiedItemsList.forEach(m => {
                    reply += `*   O **${m.item.name}** sai por **R$ ${m.item.price.toFixed(2).replace('.', ',')}**.\n`;
                });
                reply += `\nQuer que eu adicione algum deles no seu carrinho agora? 😊`;
            } else {
                reply = `Qual item do cardápio você quer consultar? Temos burgers a partir de R$ 29,90, acompanhamentos deliciosos e bebidas super geladas! 🍟🥤`;
            }
        } 

        // Phase: Add or Remove Items (Conversational Ordering)
        else if (identifiedItemsList.length > 0 || itemsToRemove.length > 0) {
            let addMsg = "";
            let removeMsg = "";

            if (identifiedItemsList.length > 0) {
                addMsg = `Excelente escolha! Já coloquei no seu carrinho:\n`;
                identifiedItemsList.forEach(m => {
                    addMsg += `*   **${m.quantity}x ${m.item.name}** ${m.notes ? `(${m.notes})` : ''} ➔ R$ ${(m.item.price * m.quantity).toFixed(2).replace('.', ',')}\n`;
                });
            }

            if (itemsToRemove.length > 0) {
                removeMsg = `Sem problemas! Já retirei do carrinho:\n`;
                itemsToRemove.forEach(m => {
                    removeMsg += `*   **${m.quantity}x ${m.item.name}** ➔ Removido\n`;
                });
            }

            reply = `${addMsg}${addMsg && removeMsg ? '\n' : ''}${removeMsg}\n`;

            // Acknowledge delivery / payment methods if present
            if (orderType || paymentMethod) {
                reply += `Ah, e deixei salvo aqui: `;
                if (orderType) {
                    reply += `vamos mandar via **${orderType === 'delivery' ? 'Tele-Entrega 📦' : orderType === 'takeaway' ? 'Retirada no Balcão' : 'Mesa/Local'}**`;
                }
                if (paymentMethod) {
                    reply += `${orderType ? ' com pagamento em ' : 'pagamento em '}**${paymentMethod.toUpperCase()} 💳**`;
                }
                reply += `.\n\n`;
            }

            // Stateful Upselling Recommendation based on Category gaps
            let cartCategories = currentCart.map(c => {
                const found = menuItems.find(m => m.name === c.name);
                return found ? found.category : 'Lanches';
            });
            // Update temporary list for stateful matching
            identifiedItemsList.forEach(m => cartCategories.push(m.item.category));
            itemsToRemove.forEach(m => {
                const idx = cartCategories.indexOf(m.item.category);
                if (idx >= 0) cartCategories.splice(idx, 1);
            });

            const hasBurgers = cartCategories.includes('Lanches');
            const hasSides = cartCategories.includes('Acompanhamentos');
            const hasDrinks = cartCategories.includes('Bebidas');

            if (hasBurgers && !hasSides && !hasDrinks) {
                reply += `🍟 *Dica do Foody:* Que tal levar uma porção de **Fritas Rústicas Trufadas** bem quentinha ou uma Coca gelada para acompanhar?`;
            } else if (hasBurgers && hasSides && !hasDrinks) {
                reply += `🥤 *Para acompanhar:* Deseja um refrigerante ou uma **Pink Lemonade** artesanal bem refrescante para acompanhar seu lanche e porção?`;
            } else if (hasDrinks && !hasBurgers) {
                reply += `🍔 *Bateu aquela fome?* Adicionei a sua bebida! Qual dos nossos burgers premium (como o **Premium Monster Burger**) você vai querer hoje?`;
            } else {
                reply += `Tudo certinho. Deseja acrescentar mais alguma coisa no seu pedido ou quer que eu te ajude a **finalizar**? 😊`;
            }
        }

        // Phase: Checkout Request OR explicitly requesting to finalize order
        else if (isFinalizeIntent) {
            const finalCart = currentCart;
            if (finalCart.length === 0) {
                reply = `Seu carrinho ainda está vazio! 🥺 Que tal escolher alguma das nossas delícias antes de finalizar? O que você quer comer hoje?`;
            } else {
                reply = `Maravilha! Vamos preparar tudo para mandar para a chapa. 🚀\n\n`;
                let total = 0;
                
                reply += `📋 **Dá uma olhadinha no resumo do seu pedido:**\n`;
                finalCart.forEach(item => {
                    reply += `*   ${item.quantity}x ${item.name} (${item.notes || 'Sem observações'}) - R$ ${(item.price * item.quantity).toFixed(2).replace('.', ',')}\n`;
                    total += item.price * item.quantity;
                });
                
                reply += `\n`;
                if (orderType) {
                    reply += `📦 **Forma de Entrega:** ${orderType === 'delivery' ? 'Tele-Entrega 🏠' : orderType === 'takeaway' ? 'Retirada no Balcão 🏃' : 'Consumir no Local (Mesa) 🍽️'}\n`;
                }
                if (paymentMethod) {
                    reply += `💳 **Forma de Pagamento:** ${paymentMethod === 'pix' ? 'PIX ⚡' : paymentMethod === 'credit_card' ? 'Cartão de Crédito/Débito 💳' : 'Dinheiro 💵'}\n`;
                }

                let missing = [];
                if (!orderType) missing.push("escolher o modo de entrega (Mesa, Retirada ou Tele)");
                if (!paymentMethod) missing.push("definir a forma de pagamento (PIX, Cartão ou Dinheiro)");
                if (orderType === 'delivery' && !localStorage.getItem('ff_cust_address')) {
                    missing.push("preencher seu endereço para entrega");
                }

                if (missing.length > 0) {
                    reply += `⚠️ **Falta bem pouquinho!** Por favor, **feche esta janela de chat (clicando no 'X' no topo direito)** para preencher os dados restantes e clicar no botão **'Ir para o Pagamento'** no rodapé do carrinho:\n`;
                    missing.forEach((m, idx) => {
                        reply += `${idx + 1}. ${m}\n`;
                    });
                } else {
                    reply += `✨ Está tudo perfeito! Por favor, **feche esta janela de chat (clicando no 'X' no topo direito)** e clique no botão **'Ir para o Pagamento'** no rodapé do seu carrinho para enviar o pedido direto para a nossa cozinha!`;
                }
            }
        }

        // Phase: Gratitude (Genuinely Human)
        else if (isThanksIntent) {
            reply = `Imagina, eu que agradeço! 😊 É um prazer te ajudar. Fique super à vontade para adicionar mais alguma coisa ou tirar do carrinho se mudar de ideia. Quando quiser finalizar, é só me falar! 🍔✨`;
        }

        // Fallback fallback / general conversational response
        else {
            reply = `Puxa, não consegui entender direitinho qual item você quer. 🥺\n\nMas olha só, você pode falar comigo de forma bem natural, por exemplo:\n` +
                    `🔹 *"Adiciona dois Smash Clássicos sem cebola e um guaraná"* \n` +
                    `🔹 *"Me manda um Monster Burger com bacon extra, batata frita e traz via Pix"* \n\n` +
                    `O que você quer pedir hoje? Conta pra mim! 🍔🥤`;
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
