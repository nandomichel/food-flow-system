# 🛠️ Guia de Builds, Compilação e Deploy Contínuo

Este guia prático descreve como compilar as versões nativas desktop e mobile do FoodFlow, bem como o fluxo de implantação contínua na nuvem.

---

## 1. Compilação Desktop (Electron)
O Electron envelopa os arquivos estáticos em uma janela Chromium nativa para rodar no computador (focado em operadores de caixa e painéis administrativos).

### Comandos de Desenvolvimento:
*   Instalar dependências:
    ```bash
    npm install
    ```
*   Rodar versão desktop de testes localmente:
    ```bash
    npm run electron-dev
    ```

### Compilação de Executáveis:
Para gerar instaladores compactados e assinados de produção para Windows (`.exe` via NSIS) e Linux (`.AppImage` / `.deb` / `.rpm`):
```bash
npm run electron-build
```
Os arquivos serão gerados na pasta `/dist/` de acordo com a configuração de empacotamento descrita no `package.json`.

---

## 2. Compilação Mobile (CapacitorJS e Android)
O Capacitor traduz as chamadas de API Web do navegador para APIs nativas do celular, permitindo rodar o app do Garçom e Motoboy de forma integrada.

### Configuração Inicial:
*   Adicionar a plataforma nativa do Android ao repositório:
    ```bash
    npx cap add android
    ```

### Sincronização e Compilação do APK:
1.  Sincronizar modificações estáticas com a pasta do aplicativo nativo:
    ```bash
    npx cap sync
    ```
2.  Abrir o projeto no editor IDE oficial do Android Studio para compilar e depurar:
    ```bash
    npx cap open android
    ```
3.  No Android Studio, acesse **Build > Build Bundle(s) / APK(s) > Build APK(s)** para gerar o arquivo `.apk` final assinado pronto para distribuição na Google Play Store.

*Nota: As tarefas e automações inteligentes para empacotamento estão implementadas no assistente interativo [[devtools_cli|devtools_cli.py]].*

---

## 3. Hospedagem Estática (Vercel e Netlify)
Por ser composto de arquivos estáticos puros (HTML/CSS/JS), o site pode ser hospedado de forma rápida e segura:

*   **Vercel:** A raiz conta com o arquivo de configuração `vercel.json` configurado para rotas limpas. Instale a Vercel CLI com `npm install -g vercel` e execute o comando `vercel` na raiz do projeto.
*   **Netlify:** A raiz possui o arquivo `netlify.toml`. O deploy pode ser realizado arrastando a pasta do projeto diretamente no dashboard web do Netlify.

---

## 4. Deploy e Autocorreção de Infraestrutura (Render.com + Google Jules)
O FoodFlow está configurado para hospedagem no **Render.com** através do arquivo declarativo `render.yaml` na raiz do projeto:

### Mecanismo de Self-Healing Deploy (Google Jules):
1.  **Deploy Declarativo:** Ao conectar o repositório GitHub ao painel do Render, o servidor lê o `render.yaml` e configura o deploy estático com HTTPS e cabeçalhos CORS de forma transparente.
2.  **Integração de Autocorreção (Jules AI):** Caso ocorram falhas de compilação, pacotes desatualizados ou quebras em rotas no deploy de produção do Render, a integração nativa com o agente **Google Jules** monitora os logs em segundo plano.
3.  O Jules analisa a causa da quebra de build, redige o código corretivo correspondente de forma assíncrona e abre automaticamente um Pull Request no repositório do desenvolvedor, corrigindo o erro sem intervenção manual de infraestrutura.

---

## 🔗 Links Relacionados
*   [[docs/README|Voltar ao Portal de Documentação]]
*   [[docs/integrador/arquitetura_e_sincronizacao|Como configurar chaves de banco de dados no deploy]]
*   [[todo/tasks/tarefa2_cli|CLI de automação interativa em Python]]
