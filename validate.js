const fs = require('fs');
const vm = require('vm');

try {
    const html = fs.readFileSync('client.html', 'utf8');
    const scriptRegex = /<script>([\s\S]*?)<\/script>/gi;
    let match;
    let index = 1;
    
    while ((match = scriptRegex.exec(html)) !== null) {
        const scriptContent = match[1];
        if (scriptContent.trim().length > 0) {
            console.log(`Analyzing script block ${index}...`);
            try {
                new vm.Script(scriptContent);
                console.log(`Script block ${index} parsed successfully!`);
            } catch (e) {
                console.error(`❌ Syntax Error in script block ${index}:`, e);
                console.error(e.stack);
            }
            index++;
        }
    }
} catch (err) {
    console.error("Error reading client.html:", err);
}
