# 🚗 GPS, Geofencing e Otimização de Rotas de Entrega

O aplicativo de entregas do motoboy (`driver.html`) é um subsistema crítico projetado em alto contraste para facilitar a leitura noturna e em movimento, incorporando mapas interativos e algoritmos de roteirização geográfica automatizada.

---

## 1. Mapeamento GPS e Camadas de Roteamento

O painel de navegação integra mapas dinâmicos e desenha caminhos otimizados sem depender de APIs pagas de mapas:
*   **Leaflet.js:** Biblioteca JavaScript open-source para mapas interativos e marcadores no navegador.
*   **CartoDB Dark Tiles:** Camada visual de mapa em tons escuros de alta performance (evita ofuscamento do motorista durante a noite).
*   **OSRM (Open Source Routing Machine):** Motor de cálculo de caminhos viários baseado em OpenStreetMap, responsável por calcular a rota geométrica viária exata ligando as coordenadas do restaurante ao destino final do cliente.

---

## 2. Geofencing e Automação de Trajetos

Para reduzir a necessidade de interação manual do entregador enquanto está pilotando, o sistema adota regras geográficas inteligentes baseadas em geofencing:
*   **Ponto de Referência:** A coordenada central fixa do restaurante é mapeada em `[-23.5615, -46.6620]` (Avenida Paulista).
*   **Detecção de Saída:** Quando o motoboy retira as entregas no caixa e inicia o movimento, o sistema monitora continuamente sua posição utilizando a **Geolocation API** do dispositivo.
*   **Transição Automática:** Se o motoboy se distanciar por mais de **80 metros** em relação à coordenada de referência do restaurante, o sistema reconhece que ele iniciou o trajeto físico. A entrega transiciona automaticamente do status `waiting_departure` (Aguardando Saída) para o status `delivering` (Em Rota) por geofencing, disparando notificações de broadcast aos outros aplicativos.

---

## 3. Algoritmo de Roteamento TSP e Fórmula de Haversine

O arquivo [js/ai-engine.js](file:///C:/Users/Usuário/.gemini/antigravity/scratch/food-flow-system/js/ai-engine.js) contém os métodos matemáticos para ordenar a fila de entregas.

### A. Cálculo de Distância Geodésica (Haversine)
Diferente da distância euclidiana reta tradicional, o sistema utiliza a **Fórmula de Haversine** para calcular distâncias sobre a curvatura esférica da Terra a partir de coordenadas de latitude e longitude:

$$d = 2 R \arcsin \left( \sqrt{\sin^2\left(\frac{\Delta \text{lat}}{2}\right) + \cos(\text{lat}_1) \cos(\text{lat}_2) \sin^2\left(\frac{\Delta \text{lon}}{2}\right)} \right)$$

Onde $R$ é o raio médio da Terra (6.371 km).

### B. Otimização de Rota (Greedy TSP - Vizinho Mais Próximo)
Para organizar a sequência mais rápida de múltiplas entregas no mesmo despacho (Problema do Caixeiro Viajante), a inteligência do sistema aplica uma heurística gulosa:
1.  Assume a coordenada atual do entregador (ou restaurante) como ponto inicial.
2.  Busca dentre todas as entregas pendentes no lote qual é a geograficamente mais próxima utilizando a distância Haversine.
3.  Adiciona esta entrega como a primeira parada da rota e move a coordenada de referência para o destino desta entrega.
4.  Repete o processo recursivamente para as entregas restantes, gerando a rota ótima encadeada.
5.  Calcula a estimativa de tempo total de viagem assumindo uma velocidade média urbana de 25 km/h e adicionando um buffer fixo de 5 minutos para o desembarque em cada parada.

---

## 4. Fluxo de Estados Operacionais

O motoboy segue um fluxo de trabalho estruturado e seguro:

```
[Fila de Corridas Disponíveis]
             |
      (Aceitar Corrida)
             v
[Aguardando Retirada de Pedidos]
             |
     (Confirmar Retirada)
             v
[Aguardando Saída (Base)]  === (Afastamento > 80m detectado) ===> [Em Rota (Trânsito)]
                                                                            |
                                                                    (Cheguei ao Destino)
                                                                            v
                                                                    [No Local de Entrega]
                                                                            |
                                                                       (Entrega OK)
                                                                            v
                                                                       [Concluída]
```

### Banner Informativo de Trânsito:
Quando o entregador estiver nos estados ativos `delivering` (Em Rota) ou `arrived` (No Local), o sistema oculta a listagem de novas corridas disponíveis. Isso evita distrações visuais e garante que o motoboy se concentre exclusivamente no trânsito e na entrega atual até que retorne à base e conclua o fluxo.

---

## 🔗 Links Relacionados
*   [[docs/README|Voltar ao Portal de Documentação]]
*   [[docs/motorista/produtividade_e_combustivel|Cálculos de combustível e produtividade do motoboy]]
*   [[docs/cliente/geocodificacao_endereco|Como as coordenadas do cliente são geradas]]
