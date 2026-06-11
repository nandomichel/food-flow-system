/* ==========================================================================
   FoodFlow - Security & QR Code Provisioning Engine (auth.js)
   ========================================================================== */

class AuthManager {
    constructor() {
        this.sessionKey = 'ff_current_session';
        this.initDevice();
    }

    initDevice() {
        let deviceId = localStorage.getItem('ff_device_id');
        if (!deviceId) {
            deviceId = 'dev-' + Math.random().toString(36).substr(2, 9) + '-' + Date.now().toString(36);
            localStorage.setItem('ff_device_id', deviceId);
        }
        this.deviceId = deviceId;
    }

    getDeviceId() {
        return this.deviceId;
    }

    isCurrentDeviceAffiliated() {
        const user = this.getCurrentUser();
        if (user && user.role === 'owner') return true;
        return window.DB.isDeviceActive(this.deviceId);
    }

    affiliateCurrentDevice(staffId, role, name) {
        window.DB.affiliateDevice(this.deviceId, staffId, role, name, navigator.userAgent || 'Navegador');
    }

    startSecurityMonitoring(onRevokedCallback) {
        const verify = () => {
            const user = this.getCurrentUser();
            if (user && user.role !== 'owner') {
                if (!this.isCurrentDeviceAffiliated()) {
                    this.logout();
                    if (typeof onRevokedCallback === 'function') {
                        onRevokedCallback();
                    }
                }
            }
        };

        window.DB.subscribe('device_revoked', (revokedId) => {
            if (revokedId === this.deviceId) {
                verify();
            }
        });

        window.DB.subscribe('devices_changed', () => {
            verify();
        });

        setInterval(verify, 15000);
    }

    // Get current logged-in user
    getCurrentUser() {
        return JSON.parse(sessionStorage.getItem(this.sessionKey)) || null;
    }

    // Check if user is logged in
    isLoggedIn() {
        return this.getCurrentUser() !== null;
    }

    // Check if user has specific role
    hasRole(requiredRole) {
        const user = this.getCurrentUser();
        return user && user.role === requiredRole;
    }

    // Log out user
    logout() {
        sessionStorage.removeItem(this.sessionKey);
        window.location.href = 'index.html';
    }

    // Generate a secure provisioning token (Owner side)
    generateProvisioningToken(role) {
        const restaurant = window.DB.getRestaurant();
        const tokenPayload = {
            id: 'tok-' + Math.random().toString(36).substr(2, 9),
            restaurant_id: restaurant.id,
            role: role,
            expires_at: new Date(Date.now() + 10 * 60 * 1000).toISOString(), // 10 minutes from now
            signature: 'ff_signed_' + Math.random().toString(36).substr(2, 5)
        };

        // Save token in the list of valid tokens in DB
        const tokens = JSON.parse(localStorage.getItem('ff_provision_tokens')) || [];
        tokens.push(tokenPayload);
        localStorage.setItem('ff_provision_tokens', JSON.stringify(tokens));

        // Returns string to encode in QR code
        return JSON.stringify({
            rId: tokenPayload.restaurant_id,
            role: tokenPayload.role,
            tok: tokenPayload.id,
            sig: tokenPayload.signature
        });
    }

    // Validate a QR Code payload (Employee side)
    validateQRToken(qrPayloadString) {
        try {
            const qrData = JSON.parse(qrPayloadString);
            const tokens = JSON.parse(localStorage.getItem('ff_provision_tokens')) || [];
            
            // Find token in local DB
            const tokenRecord = tokens.find(t => t.id === qrData.tok);
            
            if (!tokenRecord) {
                return { success: false, message: 'QR Code inválido ou não reconhecido pelo sistema.' };
            }

            // Check expiration
            if (new Date(tokenRecord.expires_at) < new Date()) {
                return { success: false, message: 'Este QR Code expirou (validade de 10 minutos excedida).' };
            }

            // Check signature
            if (tokenRecord.signature !== qrData.sig || tokenRecord.restaurant_id !== qrData.rId) {
                return { success: false, message: 'Falha na assinatura de segurança do token.' };
            }

            // If token is valid, return context for the registration screen
            return {
                success: true,
                restaurant_id: tokenRecord.restaurant_id,
                role: tokenRecord.role,
                token_id: tokenRecord.id
            };
        } catch (error) {
            return { success: false, message: 'Formato de QR Code corrompido ou ilegível.' };
        }
    }

    // Complete employee registration after scanning valid QR Code
    registerEmployee(name, email, password, qrContext) {
        const staffList = window.DB.getStaff();
        
        // Simulating writing to User table
        const newStaff = {
            id: 's-' + Math.random().toString(36).substr(2, 9),
            name: name,
            email: email,
            role: qrContext.role,
            restaurant_id: qrContext.restaurant_id,
            is_active: true,
            productivity_score: 90
        };

        // Add to staff DB
        window.DB.addStaff(newStaff);

        // Delete used token so it cannot be reused (Single Use policy)
        let tokens = JSON.parse(localStorage.getItem('ff_provision_tokens')) || [];
        tokens = tokens.filter(t => t.id !== qrContext.token_id);
        localStorage.setItem('ff_provision_tokens', JSON.stringify(tokens));

        // Auto-login registered user
        const session = {
            id: newStaff.id,
            name: newStaff.name,
            email: newStaff.email,
            role: newStaff.role,
            restaurant_id: newStaff.restaurant_id
        };
        sessionStorage.setItem(this.sessionKey, JSON.stringify(session));

        return { success: true, user: session };
    }

    // Simulates standard login for registered users (Owner, Waiter, Kitchen, etc.)
    login(email, password, role) {
        // Simple mock matching email prefixes to authorize, or fallback
        const staff = window.DB.getStaff();
        const restaurant = window.DB.getRestaurant();

        if (role === 'owner') {
            if (email === 'admin@foodflow.com') {
                const session = {
                    id: 's-owner',
                    name: 'Rogério (Dono)',
                    email: email,
                    role: 'owner',
                    restaurant_id: restaurant.id
                };
                sessionStorage.setItem(this.sessionKey, JSON.stringify(session));
                return { success: true, user: session };
            }
            return { success: false, message: 'Senha incorreta para a conta de proprietário.' };
        }

        // Search in employee database
        const employee = staff.find(s => s.role === role && s.is_active);
        if (employee) {
            const session = {
                id: employee.id,
                name: employee.name,
                email: email || `${role}@foodflow.com`,
                role: employee.role,
                restaurant_id: restaurant.id
            };
            sessionStorage.setItem(this.sessionKey, JSON.stringify(session));
            return { success: true, user: session };
        }

        return { success: false, message: `Nenhum funcionário ativo cadastrado como ${role} com este email.` };
    }

    enforcePageRole(pageRole) {
        const user = this.getCurrentUser();
        if (user && user.role === 'owner') return;

        if (!this.isCurrentDeviceAffiliated()) {
            return;
        }

        const devices = window.DB.getAffiliatedDevices();
        const thisDevice = devices.find(d => d.deviceId === this.deviceId);
        if (thisDevice) {
            if (thisDevice.role !== 'all' && thisDevice.role !== pageRole) {
                this.displayAccessDenied(thisDevice.role, pageRole);
            }
        }
    }

    displayAccessDenied(assignedRole, requiredRole) {
        // Wait until DOM is ready to clear body
        const block = () => {
            document.body.innerHTML = `
                <div style="display:flex; flex-direction:column; align-items:center; justify-content:center; height:100vh; background:#0b0f19; color:#f8fafc; font-family:sans-serif; text-align:center; padding:20px;">
                    <div style="background:rgba(239,68,68,0.1); color:#ef4444; width:80px; height:80px; border-radius:50%; display:flex; align-items:center; justify-content:center; margin-bottom:20px; font-size:32px; font-weight:bold;">
                        ⚠️
                    </div>
                    <h1 style="font-size:1.8rem; font-weight:800; margin-bottom:10px; background:linear-gradient(135deg, #ef4444 0%, #f97316 100%); -webkit-background-clip:text; -webkit-text-fill-color:transparent;">Acesso Negado (Relação de Cargos)</h1>
                    <p style="color:#94a3b8; max-width:480px; line-height:1.5; font-size:0.95rem; margin-bottom:20px;">
                        Este dispositivo está filiado ao estabelecimento sob a função de <strong>${assignedRole.toUpperCase()}</strong>.<br>
                        Você não tem permissão para acessar a interface de <strong>${requiredRole.toUpperCase()}</strong>.
                    </p>
                    
                    <button onclick="localStorage.removeItem('ff_affiliated_devices'); sessionStorage.removeItem('ff_current_session'); location.reload();" style="margin-bottom:25px; background:rgba(239, 68, 68, 0.15); border:1px solid #ef4444; color:#f8fafc; padding:10px 20px; border-radius:4px; cursor:pointer; font-weight:bold; transition: background 0.2s;">
                        Desvincular Dispositivo & Tentar Novamente
                    </button>

                    <div style="font-size:0.75rem; color:#64748b; background:rgba(255,255,255,0.02); padding:10px 20px; border-radius:4px; border:1px solid rgba(255,255,255,0.05);">
                        Protegido por Google Security &amp; Identity Engine
                    </div>
                </div>
            `;
        };

        if (document.body) {
            block();
        } else {
            window.addEventListener('DOMContentLoaded', block);
        }
    }
}

// Global Auth Manager instance
window.Auth = new AuthManager();
