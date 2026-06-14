# 🛵 Produtividade e Custos de Combustível/Energia do Motoboy

O aplicativo do motoboy (`driver.html`) possui ferramentas para acompanhamento de ganhos pessoais e estimativas de gastos de consumo energético do veículo por rota.

---

## 1. Módulo de Produtividade e Ganhos

O entregador acompanha seu desempenho acumulado em tempo real através do painel de produtividade:
*   **Total a Receber:** Acumula as taxas fixas de entrega configuradas (ex: R$ 7,00 por entrega) mais gorjetas opcionais fornecidas pelos clientes durante o checkout.
*   **Contador de Corridas:** Exibe a quantidade de entregas concluídas com sucesso no turno de trabalho atual.

---

## 2. Cálculo Inteligente de Consumo de Combustível / Eletricidade

Para auxiliar no planejamento contábil do entregador, o sistema deduz os custos operacionais de locomoção com base nas rotas geométricas voadas e rodadas via geolocalização:

### Parâmetros de Configuração:
O motoboy preenche as médias de consumo do seu veículo em um modal de configuração simples:
*   **Veículos a Combustão (Motos/Carros):** Média de quilômetros rodados por litro de gasolina (Km/L) e o preço atual do combustível por litro.
*   **Veículos Elétricos (Scooters/Motos Elétricas):** Média de consumo em quilowatts-hora por quilômetro (KWh/Km) e o preço médio do KWh de energia local.

### Algoritmo de Dedução:
A cada rota concluída, o sistema calcula a distância viária real percorrida em quilômetros ($d$ em Km) calculada via motor OSRM e Geolocation API:

*   **Para Combustão:**
    $$\text{Custo Consumo} = \left( \frac{d}{\text{Média Km/L}} \right) \times \text{Preço do Litro}$$
    
*   **Para Elétricos:**
    $$\text{Custo Consumo} = d \times \text{Média KWh/Km} \times \text{Preço do KWh}$$

Esse valor é subtraído automaticamente dos ganhos totais do dia para apresentar o **Lucro Líquido Real** estimado do motoboy no painel principal, ajudando-o a compreender a rentabilidade real de suas entregas.

---

## 🔗 Links Relacionados
*   [[docs/README|Voltar ao Portal de Documentação]]
*   [[docs/motorista/rastreamento_gps_e_rotas|Como as rotas geodésicas e tempos de viagem são calculados]]
*   [[docs/restaurante/fechamento_de_caixa|Repasses de taxas de entrega em dinheiro lançadas no Caixa]]
