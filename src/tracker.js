const vscode = require('vscode');
const axios = require('axios');
const path = require('path');

class Tracker {
    constructor() {
        this.isTracking = false;
        this.currentSession = null;
        this.statusBarItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
        this.todayTime = 0;
        this.setupStatusBar();
    }
    
    setupStatusBar() {
        this.statusBarItem.text = "$(watch) PiperCode";
        this.statusBarItem.tooltip = "Click to show today's coding time";
        this.statusBarItem.command = 'pipercode.showToday';
        this.statusBarItem.show();
    }
    
    startTracking() {
        if (this.isTracking) return;
        
        this.isTracking = true;
        console.log('PiperCode: Starting code tracking...');
        
        // Load today's time
        this.loadTodaysTime();
        
        // Track editor changes
        const changeDisposable = vscode.workspace.onDidChangeTextDocument((event) => {
            if (event.document.languageId !== 'log') {
                this.handleActivity(event.document);
            }
        });
        
        // Track active editor changes
        const editorDisposable = vscode.window.onDidChangeActiveTextEditor((editor) => {
            if (editor && editor.document) {
                this.handleActivity(editor.document);
            }
        });
        
        // Track file saves
        const saveDisposable = vscode.workspace.onDidSaveTextDocument((document) => {
            this.handleActivity(document, true);
        });
        
        // Store disposables for cleanup
        this.disposables = [changeDisposable, editorDisposable, saveDisposable];
        
        // If there's already an active editor, track it
        if (vscode.window.activeTextEditor) {
            this.handleActivity(vscode.window.activeTextEditor.document);
        }
    }
    
    async handleActivity(document, isSave = false) {
        if (!document || document.languageId === 'log') return;
        
        const language = this.getLanguageFromDocument(document);
        const project = this.getProjectName();
        
        if (!language || language === 'plaintext') return;
        
        const config = vscode.workspace.getConfiguration('pipercode');
        const apiUrl = config.get('apiUrl') || 'http://localhost:8000/api/analytics';
        const userId = config.get('userId') || '1';
        
        try {
            await axios.post(`${apiUrl}/heartbeat`, {
                user_id: userId,
                language: language,
                project: project,
                activity: isSave ? 'save' : 'edit',
                timestamp: new Date().toISOString()
            });
            
            // Update today's time (estimate 10 seconds per activity)
            this.todayTime += 10;
            this.updateStatusBar();
            
            console.log(`PiperCode: Heartbeat sent - ${language} in ${project}`);
            
        } catch (error) {
            console.error('PiperCode: Failed to send heartbeat:', error.message);
            this.statusBarItem.text = "$(error) PiperCode: Offline";
        }
    }
    
    async loadTodaysTime() {
        const config = vscode.workspace.getConfiguration('pipercode');
        const apiUrl = config.get('apiUrl') || 'http://localhost:8000/api/analytics';
        const userId = config.get('userId') || '1';
        
        try {
            const response = await axios.get(`${apiUrl}/today/${userId}`);
            this.todayTime = response.data.today_time || 0;
            this.updateStatusBar();
        } catch (error) {
            console.log('PiperCode: Could not load today\'s time, using local estimate');
        }
    }
    
    updateStatusBar() {
        const hours = Math.floor(this.todayTime / 3600);
        const minutes = Math.floor((this.todayTime % 3600) / 60);
        
        if (hours > 0) {
            this.statusBarItem.text = `$(code) ${hours}h ${minutes}m`;
        } else {
            this.statusBarItem.text = `$(code) ${minutes}m`;
        }
        
        this.statusBarItem.tooltip = `PiperCode: ${this.formatTime(this.todayTime)} coded today`;
    }
    
    formatTime(seconds) {
        const hours = Math.floor(seconds / 3600);
        const minutes = Math.floor((seconds % 3600) / 60);
        
        if (hours > 0) {
            return `${hours}h ${minutes}m`;
        }
        return `${minutes}m`;
    }
    
    async showTodayInTerminal() {
        const terminal = vscode.window.createTerminal('PiperCode Stats');
        terminal.show();
        
        const config = vscode.workspace.getConfiguration('pipercode');
        const apiUrl = config.get('apiUrl') || 'http://localhost:8000/api/analytics';
        const userId = config.get('userId') || '1';
        
        try {
            const response = await axios.get(`${apiUrl}/today/${userId}`);
            const todayData = response.data;
            
            const timeDisplay = this.formatTime(todayData.today_time || 0);
            const streak = todayData.streak || 0;
            const languages = todayData.languages.join(', ') || 'None yet';
            
            // Simple, reliable terminal output
            terminal.sendText(`echo "╭──────────────────────────────╮"`);
            terminal.sendText(`echo "│         PIPERCODE STATS       │"`);
            terminal.sendText(`echo "├──────────────────────────────┤"`);
            terminal.sendText(`echo "│ 📊 Today: ${timeDisplay.padEnd(16)} │"`);
            terminal.sendText(`echo "│ 🔥 Streak: ${streak} days${''.padEnd(11)} │"`);
            terminal.sendText(`echo "│ 💻 Languages: ${languages.substring(0, 12).padEnd(13)} │"`);
            terminal.sendText(`echo "╰──────────────────────────────╯"`);
            
        } catch (error) {
            terminal.sendText(`echo "PiperCode: Backend not running?"`);
            terminal.sendText(`echo "Start: cd ~/pipercode-backend && python manage.py runserver"`);
        }
    }
    
    async showStats() {
        const config = vscode.workspace.getConfiguration('pipercode');
        const apiUrl = config.get('apiUrl') || 'http://localhost:8000/api/analytics';
        const userId = config.get('userId') || '1';
        
        try {
            const response = await axios.get(`${apiUrl}/stats/${userId}`);
            const stats = response.data;
            
            const message = `
📊 **Your PiperCode Stats**

⏱️ **Total Time**: ${this.formatTime(stats.total_time)}
🔥 **Streak**: ${stats.streak} days
📈 **Productivity**: ${stats.productivity || '100%'}
💻 **Top Languages**: ${Object.keys(stats.languages).slice(0, 3).join(', ')}

Keep coding! 🚀
            `;
            
            vscode.window.showInformationMessage(message, { modal: true });
            
        } catch (error) {
            vscode.window.showErrorMessage('PiperCode: Failed to fetch stats. Make sure backend is running.');
        }
    }
    
    openDashboard() {
        const config = vscode.workspace.getConfiguration('pipercode');
        const apiUrl = config.get('apiUrl') || 'http://localhost:8000';
        
        vscode.env.openExternal(vscode.Uri.parse(apiUrl));
    }
    
    getLanguageFromDocument(document) {
        const languageMap = {
            'javascript': 'JavaScript', 'typescript': 'TypeScript', 'python': 'Python',
            'java': 'Java', 'cpp': 'C++', 'c': 'C', 'csharp': 'C#', 'php': 'PHP',
            'ruby': 'Ruby', 'go': 'Go', 'rust': 'Rust', 'html': 'HTML', 'css': 'CSS',
            'json': 'JSON', 'markdown': 'Markdown', 'shellscript': 'Shell'
        };
        
        return languageMap[document.languageId] || document.languageId;
    }
    
    getProjectName() {
        try {
            if (vscode.workspace.workspaceFolders && vscode.workspace.workspaceFolders.length > 0) {
                return path.basename(vscode.workspace.workspaceFolders[0].uri.fsPath);
            }
        } catch (error) {
            console.log('PiperCode: No workspace folder found');
        }
        return 'Unknown Project';
    }
    
    dispose() {
        this.statusBarItem.dispose();
        this.isTracking = false;
        
        if (this.disposables) {
            this.disposables.forEach(disposable => disposable.dispose());
        }
    }
}

module.exports = Tracker;