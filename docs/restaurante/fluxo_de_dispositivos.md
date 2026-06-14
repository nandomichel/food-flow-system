# 🔒 Sistema de Pareamento e Filiação de Dispositivos por QR Code

Para mitigar acessos indesejados de redes externas ou funcionários não cadastrados, o FoodFlow adota um fluxo estrito de provisionamento e filiação de novos aparelhos baseado em criptografia e assinatura de tokens.

---

## 1. Funcionamento do Bloqueio de Acesso

Ao abrir as interfaces operacionais (`waiter.html`, `kitchen.html`, `cashier.html`, `driver.html`), a biblioteca de autenticação [js/auth.js](file:///C:/Users/Usuário/.gemini/antigravity/scratch/food-flow-system/js/auth.js) intercepta o acesso e executa as seguintes validações:

```mermaid
flowchart TD
    Start[Acesso à Página do Funcionário] --> SessionCheck{Possui Sessão no SessionStorage?}
    SessionCheck -- Não --> LockScreen[Exibe Tela de Aparelho Não Filiado]
    SessionCheck -- Sim --> DeviceCheck{Aparelho Filiado no LocalDB?}
    
    DeviceCheck -- Não/Inativo --> LockScreen
    DeviceCheck -- Sim/Ativo --> RoleCheck{Cargo do Aparelho coincide com Página?}
    
    RoleCheck -- Sim --> PageAccess[Acesso Permitido]
    RoleCheck -- Não --> DeniedScreen[Exibe Tela de Acesso Negado]
```

### Identificação Unívoca:
Cada navegador gera e armazena uma chave única persistente chamada `ff_device_id` em seu `LocalStorage`. Esta chave atua como a identificação digital do dispositivo físico.

---

## 2. Fluxo de Pareamento por QR Code (Passo a Passo)

```
[Painel do Dono (owner.html)]                       [Dispositivo do Funcionário (waiter.html...)]
       |                                                              |
 1. Clicar em "Gerar Acesso"                                           |
       |                                                              |
 2. Autenticação 2FA (Facial/PIN/Digital)                             |
       |                                                              |
 3. Exibição de QR Code Temporário (10 min)                            |
       |                                                              |
 4. Ler QR Code ----------------------------------------------------->|
                                                                       |
                                                          5. Validar Assinatura e Expiração
                                                                       |
                                                          6. Cadastrar Perfil de Funcionário
                                                                       |
                                                          7. Vincular Device ID no Banco
```

### Detalhes Técnicos dos Passos:
1.  **Duplo Fator de Autenticação (MFA):** No painel de administração (`owner.html`), o proprietário precisa autenticar sua identidade via PIN, simulação de leitura digital, reconhecimento facial ou desenho de padrão na tela antes de ter acesso à geração de chaves.
2.  **Geração do Token Temporário:** O sistema cria um payload contendo o ID do restaurante, o cargo associado, um timestamp de expiração (10 minutos) e uma assinatura única gerada dinamicamente:
    ```json
    {
       "rId": "rest-001",
       "role": "waiter",
       "tok": "tok-a2b8c9d1",
       "sig": "ff_signed_xyz12"
     }
    ```
3.  **Leitura e Validação:** O dispositivo do funcionário lê o QR Code (ou digita o token), extrai o JSON e envia o payload ao `Auth.validateQRToken()`. O sistema verifica a assinatura no LocalDB/Supabase. Se o token for válido e não estiver expirado, permite o preenchimento do cadastro.
4.  **Associação de Acesso:** O sistema exclui o token usado (Single Use Policy), cadastra o novo funcionário no banco e registra o `deviceId` associando-o ao cargo específico.

---

## 3. Monitoramento em Segundo Plano e Revogação Remota

A segurança ativa contra vazamento de sessões e dispositivos roubados é garantida por dois componentes:

### A. Monitoramento Frequente (*Google Security Engine*)
No aplicativo de cada funcionário, ao carregar a interface, inicia-se um monitor em segundo plano que roda a cada **15 segundos** e escuta eventos via broadcast:
```javascript
startSecurityMonitoring(onRevokedCallback) {
    const verify = () => {
        const user = this.getCurrentUser();
        if (user && user.role !== 'owner') {
            if (!this.isCurrentDeviceAffiliated()) {
                this.logout();
                if (typeof onRevokedCallback === 'function') onRevokedCallback();
            }
        }
    };

    window.DB.subscribe('device_revoked', (revokedId) => {
        if (revokedId === this.deviceId) verify();
    });

    window.DB.subscribe('devices_changed', () => {
        verify();
    });

    setInterval(verify, 15000);
}
```

### B. Revogação de Acesso Remoto
No painel do dono (`owner.html`), a aba **Dispositivos** exibe a lista de todos os aparelhos vinculados. O dono pode clicar em **"Revogar Acesso"** a qualquer momento.
Isso altera o status do dispositivo no banco para `'revoked'` e envia uma mensagem de broadcast `device_revoked` com o respectivo ID. O dispositivo correspondente intercepta este broadcast instantaneamente, destrói a sessão local e redireciona o funcionário para a tela de bloqueio, invalidando seu acesso em tempo real.

---

## 🔗 Links Relacionados
*   [[docs/README|Voltar ao Portal de Documentação]]
*   [[docs/restaurante/painel_do_dono|Painel do Dono (Gerenciamento de Acessos)]]
*   [[docs/integrador/arquitetura_e_sincronizacao|Mecanismo de BroadcastChannel]]
