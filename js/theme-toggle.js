/**
 * ============================================================================
 * FoodFlow - theme-toggle.js
 * ============================================================================
 * Gerencia a troca reativa entre Modo Claro e Modo Escuro, persistindo a escolha
 * do usuário em LocalStorage e prevenindo o efeito visual de flash (FOUC).
 * ============================================================================
 */

(function () {
    // Executa imediatamente para aplicar o tema antes que o body seja renderizado
    const theme = localStorage.getItem('ff_theme') || 'dark';
    if (theme === 'light') {
        document.documentElement.classList.add('light-mode');
    } else {
        document.documentElement.classList.remove('light-mode');
    }
})();

function toggleTheme() {
    const isLight = document.documentElement.classList.toggle('light-mode');
    const newTheme = isLight ? 'light' : 'dark';
    localStorage.setItem('ff_theme', newTheme);
    
    // Sincroniza a mudança com outras abas abertas pelo BroadcastChannel (se disponível)
    if (window.DB && typeof window.DB.broadcast === 'function') {
        window.DB.broadcast('theme_changed', newTheme);
    }
    
    updateThemeIcons();
}

function updateThemeIcons() {
    const isLight = document.documentElement.classList.contains('light-mode');
    const toggleButtons = document.querySelectorAll('.theme-toggle-btn');
    
    toggleButtons.forEach(button => {
        // Encontra o elemento de ícone interno
        const icon = button.querySelector('i');
        if (icon) {
            if (isLight) {
                icon.setAttribute('data-lucide', 'moon');
                button.setAttribute('title', 'Alternar para Modo Escuro');
            } else {
                icon.setAttribute('data-lucide', 'sun');
                button.setAttribute('title', 'Alternar para Modo Claro');
            }
        }
    });

    // Se a biblioteca Lucide estiver carregada, redesenha os ícones na tela
    if (window.lucide && typeof window.lucide.createIcons === 'function') {
        window.lucide.createIcons();
    }
}

// Escuta a sincronização entre abas
document.addEventListener('DOMContentLoaded', () => {
    updateThemeIcons();
    
    if (window.DB) {
        window.DB.subscribe('theme_changed', (newTheme) => {
            if (newTheme === 'light') {
                document.documentElement.classList.add('light-mode');
            } else {
                document.documentElement.classList.remove('light-mode');
            }
            updateThemeIcons();
        });
    }
});
