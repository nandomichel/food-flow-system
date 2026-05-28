const { app, BrowserWindow } = require('electron');
const path = require('path');

function createWindow() {
    // Create the browser window with premium configuration
    const mainWindow = new BrowserWindow({
        width: 1280,
        height: 800,
        minWidth: 1024,
        minHeight: 768,
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            sandbox: true
        },
        backgroundColor: '#0b0f19', // deep dark base matches theme
        icon: path.join(__dirname, '../icon.ico'),
        title: 'FoodFlow - Sistema Integrado de Gestão Comercial'
    });

    // Disable standard menu bar for custom premium dashboard feeling
    mainWindow.setMenuBarVisibility(false);

    // Load local landing launcher page
    mainWindow.loadFile(path.join(__dirname, '../index.html'));
}

app.whenReady().then(() => {
    createWindow();

    app.on('activate', function () {
        if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
});

app.on('window-all-closed', function () {
    if (process.platform !== 'darwin') app.quit();
});
