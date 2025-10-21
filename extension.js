const vscode = require('vscode');
const Tracker = require('./src/tracker');

function activate(context) {
    console.log('PiperCode Tracker is now active!');
    
    const tracker = new Tracker();
    
    // Start tracking when extension activates
    tracker.startTracking();
    
    // Show stats command
    let showStatsCommand = vscode.commands.registerCommand('pipercode.showStats', () => {
        tracker.showStats();
    });
    
    // Show today's time in terminal
    let showTodayCommand = vscode.commands.registerCommand('pipercode.showToday', () => {
        tracker.showTodayInTerminal();
    });
    
    // Open dashboard command
    let openDashboardCommand = vscode.commands.registerCommand('pipercode.openDashboard', () => {
        tracker.openDashboard();
    });
    
    // Push to context subscriptions
    context.subscriptions.push(tracker);
    context.subscriptions.push(showStatsCommand);
    context.subscriptions.push(showTodayCommand);
    context.subscriptions.push(openDashboardCommand);
}

function deactivate() {
    console.log('PiperCode Tracker is now deactivated!');
}

module.exports = {
    activate,
    deactivate
};