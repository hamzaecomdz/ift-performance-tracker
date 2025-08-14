// Main Application Module
console.log('🚀🚀🚀 APP-FIXED.JS V25 - AI EXPERT FIXES LOADED! 🚀🚀🚀');
console.log('🎯 This version has the Non-Trading Reasons fixes from AI expert');
console.log('✅ Constructor: Safe nonTradingReasons initialization');
console.log('✅ addNonTradingReason: Improved error handling & tab preservation');
console.log('✅ Button: Form submission prevention');

import { firebaseService } from './firebase-service.js';
import { dataProcessor } from './data-processor.js';
import { uiComponents } from './ui-components-v22.js';
import { defaultConfigs, APP_CONSTANTS } from './config.js';

class IFTTracker {
    constructor() {
        this.state = {
            userId: null,
            allTradingData: [],
            analytics: {},
            settings: {
                ...defaultConfigs,
                // Ensure nonTradingReasons is always an array
                nonTradingReasons: Array.isArray(defaultConfigs.nonTradingReasons) 
                    ? [...defaultConfigs.nonTradingReasons] 
                    : []
            },
            tradesToJournal: [],
            dailySummary: {},
            completedJournals: 0,
            daysToProcess: [],
            uploadedFiles: {},
            currentPage: 'dashboard',
            activeSettingsTab: 'capital' // Track active settings tab
        };
        
        this.charts = {};
        this.init();
    }

    async init() {
        try {
            console.log('🚀 Initializing IFT Tracker...');
            
            // Initialize Firebase
            await firebaseService.initialize();
            this.state.userId = firebaseService.userId;
            
            // Load user settings with proper defaults
            let userSettings = await firebaseService.loadUserSettings();
            
            // Ensure journaling config exists with defaults
            if (!userSettings.journalingConfig && defaultConfigs.journalingConfig) {
                console.log('📝 Adding default journaling config to settings');
                userSettings.journalingConfig = defaultConfigs.journalingConfig;
                
                // Save the updated settings
                await firebaseService.saveUserSettings(userSettings);
            }

            // Migrate settings to ensure Unknown setup type exists
            await this.migrateSettings(userSettings);
            
            this.state.settings = userSettings;
            console.log('✅ Settings loaded');
            
            // Load data and render dashboard
            await this.loadDataAndRender('dashboard');
            
            // Setup event listeners
            this.setupEventListeners();
            
            console.log('✅ IFT Tracker initialized successfully');
            
        } catch (error) {
            console.error('❌ Failed to initialize IFT Tracker:', error);
            this.showErrorState(error);
        }
    }

    async migrateSettings(userSettings) {
        let settingsUpdated = false;

        // Ensure journalingConfig exists
        if (!userSettings.journalingConfig) {
            userSettings.journalingConfig = {};
        }

        // Ensure setupTypes exists
        if (!userSettings.journalingConfig.setupTypes) {
            userSettings.journalingConfig.setupTypes = [];
        }

        // Check if No Event setup type exists
        const hasNoEventSetup = userSettings.journalingConfig.setupTypes.some(
            setup => setup.value === 'NoEvent'
        );

        // Add No Event setup type if it doesn't exist
        if (!hasNoEventSetup) {
            console.log('📝 Adding No Event setup type to user settings');
            userSettings.journalingConfig.setupTypes.push({
                value: 'NoEvent',
                label: '🚫 No Event',
                description: 'Entered without waiting for planned event'
            });
            settingsUpdated = true;
        }

        // Remove old Unknown setup type if it exists (migration from previous version)
        const unknownIndex = userSettings.journalingConfig.setupTypes.findIndex(
            setup => setup.value === 'Unknown'
        );
        if (unknownIndex !== -1) {
            console.log('📝 Migrating Unknown setup type to No Event');
            userSettings.journalingConfig.setupTypes.splice(unknownIndex, 1);
            settingsUpdated = true;
        }

        // Save settings if updated
        if (settingsUpdated) {
            await firebaseService.saveUserSettings(userSettings);
            console.log('✅ Settings migrated successfully');
        }
    }

    async loadDataAndRender(pageId) {
        try {
            // Show loading state
            uiComponents.showLoading('main-content', 'Loading your trading data...');
            
            // Fetch all trading data
            this.state.allTradingData = await firebaseService.fetchAllTradingData();
            
            // Calculate analytics with starting capital
            const startingCapital = this.state.settings.challengeConfig.startingCapital || 50000;
            this.state.analytics = dataProcessor.calculateAnalytics(this.state.allTradingData, startingCapital);
            
            // Render the requested page
            this.showPage(pageId);
            
        } catch (error) {
            console.error('Error loading data:', error);
            uiComponents.showToast('Failed to load data. Please try again.', 'error');
        }
    }

    showPage(pageId) {
        console.log('📄 Navigating to page:', pageId);
        this.state.currentPage = pageId;
        
        const pages = {
            'dashboard': () => this.renderDashboard(),
            'trade-log': () => this.renderTradeLog(),
            'analytics': () => this.renderAnalytics(),
            'settings': () => this.renderSettings(),
            'journal': () => this.renderJournalPage()
        };

        if (pages[pageId]) {
            console.log('✅ Page handler found, rendering...');
            pages[pageId]();
            this.updateActiveNavigation(pageId);
        } else {
            console.error('❌ Unknown page:', pageId);
        }
    }

    async renderDashboard() {
        const mainContent = document.getElementById('main-content');
        
        // Fetch completed journals to calculate real analytics
        console.log('📊 Dashboard: Fetching completed journals for analytics...');
        const journalsResult = await this.getCompletedJournalsDirectly();
        
        let realAnalytics = {
            totalTrades: 0,
            winRate: 0,
            profitFactor: 0,
            totalPL: 0,
            currentEquity: 50000, // Default starting capital
            tradingDays: 0
        };
        
        if (journalsResult.success && journalsResult.trades.length > 0) {
            console.log('📊 Calculating analytics from', journalsResult.trades.length, 'completed journals');
            
            const trades = journalsResult.trades;
            const totalTrades = trades.length;
            const winningTrades = trades.filter(t => parseFloat(t.pnl || 0) > 0);
            const losingTrades = trades.filter(t => parseFloat(t.pnl || 0) < 0);
            
            const totalPL = trades.reduce((sum, trade) => sum + parseFloat(trade.pnl || 0), 0);
            const grossWins = winningTrades.reduce((sum, trade) => sum + parseFloat(trade.pnl || 0), 0);
            const grossLosses = Math.abs(losingTrades.reduce((sum, trade) => sum + parseFloat(trade.pnl || 0), 0));
            
            // Get unique trading days
            const uniqueDates = [...new Set(trades.map(t => t.date))];
            const startingCapital = 50000;
            const currentCapital = startingCapital + totalPL;
            
            // Create analytics object with the exact field names expected by uiComponents.getDashboardHTML()
            realAnalytics = {
                // Fields expected by the dashboard
                totalNetPL: totalPL,
                currentCapital: currentCapital,
                totalReturn: ((currentCapital - startingCapital) / startingCapital * 100),
                
                // Performance stats fields
                winRate: totalTrades > 0 ? (winningTrades.length / totalTrades * 100) : 0,
                profitFactor: grossLosses > 0 ? (grossWins / grossLosses) : (grossWins > 0 ? 999 : 0),
                tradingDays: uniqueDates.length,
                totalTrades: totalTrades,
                
                // Additional fields for our use
                grossWins: grossWins,
                grossLosses: grossLosses,
                winningTrades: winningTrades.length,
                losingTrades: losingTrades.length,
                
                // No insights yet
                insights: []
            };
            
            console.log('📊 Real analytics calculated:', realAnalytics);
        } else {
            console.log('📊 No completed journals found, using default analytics');
            // Default analytics with correct field names
            realAnalytics = {
                totalNetPL: 0,
                currentCapital: 50000,
                totalReturn: 0,
                winRate: 0,
                profitFactor: 0,
                tradingDays: 0,
                totalTrades: 0,
                insights: []
            };
        }
        
        // Check for draft data with safety check
        let draftNotification = '';
        try {
            const draftInfo = this.getDraftInfo();
            
            if (draftInfo) {
                const draftDate = new Date(draftInfo.timestamp).toLocaleDateString();
                draftNotification = `
                    <div class="bg-amber-900/20 border border-amber-500/30 rounded-lg p-4 mb-6">
                        <div class="flex items-center justify-between">
                            <div class="flex items-center">
                                <svg class="w-5 h-5 text-amber-400 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path>
                                </svg>
                                <div>
                                    <p class="text-amber-400 font-medium">📄 Draft Available</p>
                                    <p class="text-sm text-gray-400">
                                        ${draftInfo.totalTrades} trades from ${draftInfo.totalDays} days (${draftDate})
                                    </p>
                                </div>
                            </div>
                            <div class="flex space-x-2">
                                <button onclick="app.continueDraft()" class="btn-primary text-sm">Continue Journaling</button>
                                <button onclick="app.clearDraft(); location.reload()" class="btn-secondary text-sm">Clear Draft</button>
                            </div>
                        </div>
                    </div>
                `;
            }
        } catch (error) {
            console.log('Draft check error (non-critical):', error);
        }
        
        // Use original dashboard HTML but with real analytics data
        const dashboardHTML = uiComponents.getDashboardHTML(realAnalytics, this.state.settings.challengeConfig);
        const calendarHTML = await this.getTradingCalendarHTML();
        
        mainContent.innerHTML = draftNotification + `
            
            ${dashboardHTML}
            
            
            <div class="mt-12 max-w-4xl mx-auto">
                <div class="mb-6">
                    <h2 class="text-2xl font-bold text-white mb-2">📅 Trading Calendar</h2>
                    <p class="text-gray-400">Track your trading days and journal progress</p>
                </div>
                <div class="calendar-bottom-container">
                    ${calendarHTML}
                </div>
            </div>
        `;
        
        // Render charts if data exists
        if (realAnalytics.totalTrades > 0) {
            setTimeout(() => this.renderDailyPLChart(journalsResult.trades), 100);
        }
    }

    // Direct function to get completed journals - bypasses firebase-service issues
    async getCompletedJournalsDirectly() {
        try {
            console.log('🔍 Direct fetch: Getting completed journals...');
            
            // Import Firebase directly
            const { collection, getDocs, getFirestore } = await import("https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js");
            
            // Get database and user ID
            const db = getFirestore();
            const userId = firebaseService.userId || 'anonymous';
            
            if (!userId || userId === 'anonymous') {
                console.log('❌ No valid user ID found');
                return { success: false, error: 'User not authenticated', trades: [] };
            }
            
            console.log('👤 Fetching journals for user:', userId);
            
            // Get the journals collection
            const journalsRef = collection(db, 'users', userId, 'completedJournals');
            const snapshot = await getDocs(journalsRef);
            
            const journals = [];
            snapshot.forEach(doc => {
                const data = doc.data();
                console.log('🔍 Document ID:', doc.id, 'vs Trade ID:', data.id || data.positionId);
                journals.push({ 
                    id: doc.id, // This is the actual Firebase document ID
                    firebaseDocId: doc.id, // Store both for debugging
                    tradeId: data.id || data.positionId, // This is the trade ID from the data
                    ...data,
                    // Ensure required fields exist
                    symbol: data.symbol || 'UNKNOWN',
                    date: data.date || 'Unknown',
                    pnl: data.pnl || 0,
                    entryTime: data.entryTime || '00:00:00'
                });
            });
            
            console.log(`✅ Direct fetch: Loaded ${journals.length} completed journals`);
            console.log('📋 All document IDs:', journals.map(j => ({ docId: j.firebaseDocId, tradeId: j.tradeId })));
            return { success: true, trades: journals };
            
        } catch (error) {
            console.error('❌ Direct fetch error:', error);
            return { success: false, error: error.message, trades: [] };
        }
    }

    async renderTradeLog() {
        const mainContent = document.getElementById('main-content');
        
        try {
            console.log('🔍 DEBUG: Starting Trade Log render...');
            
            // Use direct method instead of firebase-service
            const result = await this.getCompletedJournalsDirectly();
            
            if (!result.success) {
                throw new Error(result.error || 'Failed to fetch journals');
            }
            
            const trades = result.trades || [];
            console.log('📊 Retrieved trades for Trade Log:', trades.length);
            
            // Fallback if empty
            if (trades.length === 0) {
                mainContent.innerHTML = '<div class="card text-center py-12"><p class="text-gray-500 text-lg mb-4">No completed journals yet</p><p class="text-gray-400">Complete a journal entry to see trades appear here</p></div>';
                console.log('📭 No journals found for this user');
                return;
            }
            
            // Calculate stats
            const totalPL = trades.reduce((sum, trade) => sum + (parseFloat(trade.pnl) || 0), 0);
            const winningTrades = trades.filter(trade => (parseFloat(trade.pnl) || 0) > 0).length;
            const winRate = trades.length > 0 ? ((winningTrades / trades.length) * 100).toFixed(1) : 0;
            
            // Simple HTML structure
            const html = `
                <header class="mb-8">
                    <h1 class="text-3xl font-bold text-white">📊 Trade Log</h1>
                    <p class="text-gray-400">Your journaled trades database</p>
                </header>
                
                <div class="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
                    <div class="card">
                        <h3 class="text-gray-400 font-medium mb-2">Total Trades</h3>
                        <p class="text-3xl font-bold text-white">${trades.length}</p>
                    </div>
                    <div class="card">
                        <h3 class="text-gray-400 font-medium mb-2">Total P&L</h3>
                        <p class="text-3xl font-bold text-red-400">$${totalPL.toFixed(2)}</p>
                    </div>
                    <div class="card">
                        <h3 class="text-gray-400 font-medium mb-2">Win Rate</h3>
                        <p class="text-3xl font-bold text-blue-400">${winRate}%</p>
                    </div>
                    <div class="card">
                        <h3 class="text-gray-400 font-medium mb-2">Avg Trade</h3>
                        <p class="text-3xl font-bold text-gray-400">$${(totalPL / trades.length).toFixed(2)}</p>
                    </div>
                </div>
                
                <div class="card">
                    <div class="flex justify-between items-center mb-6">
                        <h3 class="text-xl font-bold text-white">Trade Database</h3>
                        <div class="text-sm text-gray-400">
                            ${trades.length} total trades
                        </div>
                    </div>
                    
                    
                    <div class="overflow-x-auto">
                        <table class="w-full text-left">
                            <thead>
                                <tr class="border-b border-gray-700">
                                    <th class="text-gray-400 font-medium py-3 px-4">Date</th>
                                    <th class="text-gray-400 font-medium py-3 px-4">Time</th>
                                    <th class="text-gray-400 font-medium py-3 px-4">Symbol</th>
                                    <th class="text-gray-400 font-medium py-3 px-4">Position ID</th>
                                    <th class="text-gray-400 font-medium py-3 px-4">Side</th>
                                    <th class="text-gray-400 font-medium py-3 px-4">Qty</th>
                                    <th class="text-gray-400 font-medium py-3 px-4">Entry</th>
                                    <th class="text-gray-400 font-medium py-3 px-4">Exit</th>
                                    <th class="text-gray-400 font-medium py-3 px-4">P&L</th>
                                    <th class="text-gray-400 font-medium py-3 px-4">Setup</th>
                                    <th class="text-gray-400 font-medium py-3 px-4">Strength</th>
                                    <th class="text-gray-400 font-medium py-3 px-4">Screenshot</th>
                                    <th class="text-gray-400 font-medium py-3 px-4">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${trades.map(trade => {
                                    const pnl = parseFloat(trade.pnl || 0);
                                    const pnlColor = pnl >= 0 ? 'text-green-400' : 'text-red-400';
                                    const pnlSign = pnl >= 0 ? '+' : '';
                                    const hasScreenshot = trade.journalScreenshot && trade.journalScreenshot.trim() !== '';
                                    
                                    // Debug screenshot data
                                    console.log('📷 Trade screenshot debug:', {
                                        tradeId: trade.id,
                                        symbol: trade.symbol,
                                        hasScreenshot: hasScreenshot,
                                        screenshotLength: trade.journalScreenshot?.length,
                                        screenshotPreview: trade.journalScreenshot?.substring(0, 50)
                                    });
                                    
                                    return `
                                        <tr class="border-b border-gray-800 hover:bg-gray-800/50 transition-colors">
                                            <td class="py-3 px-4 text-white">${trade.date || 'N/A'}</td>
                                            <td class="py-3 px-4 text-gray-300">${trade.entryTime || 'N/A'}</td>
                                            <td class="py-3 px-4 text-white font-bold">${trade.symbol || 'N/A'}</td>
                                            <td class="py-3 px-4 text-blue-400 font-mono">${trade.positionId || trade.tradeId || 'N/A'}</td>
                                            <td class="py-3 px-4 text-gray-300">${trade.side || 'N/A'}</td>
                                            <td class="py-3 px-4 text-gray-300">${trade.quantity || 'N/A'}</td>
                                            <td class="py-3 px-4 text-gray-300">$${parseFloat(trade.entryPrice || 0).toFixed(2)}</td>
                                            <td class="py-3 px-4 text-gray-300">$${parseFloat(trade.exitPrice || 0).toFixed(2)}</td>
                                            <td class="py-3 px-4 font-bold ${pnlColor}">${pnlSign}$${Math.abs(pnl).toFixed(2)}</td>
                                            <td class="py-3 px-4 text-gray-300">${trade.journalSetupType || 'N/A'}</td>
                                            <td class="py-3 px-4 text-gray-300">${trade.journalPositionStrength || 'N/A'}</td>
                                            <td class="py-3 px-4">
                                                ${hasScreenshot ? `
                                                    <div class="flex items-center space-x-2">
                                                        <img src="${trade.journalScreenshot}" 
                                                             alt="Trade Screenshot" 
                                                             class="w-12 h-8 object-cover rounded cursor-pointer hover:opacity-80"
                                                             onclick="app.viewScreenshot('${trade.journalScreenshot}', '${trade.symbol}')"
                                                             title="Click to view full size"
                                                             onerror="console.error('Failed to load image for trade ${trade.id}')">
                                                        <span class="text-green-400 text-xs">📸 Yes</span>
                                                    </div>
                                                ` : `
                                                    <div class="flex items-center space-x-2">
                                                        <span class="text-red-400 text-xs">📷 No</span>
                                                        <button onclick="app.uploadScreenshot('${trade.id}')" 
                                                                class="text-blue-400 hover:text-blue-300 text-xs underline"
                                                                title="Upload screenshot">
                                                            Upload
                                                        </button>
                                                    </div>
                                                `}
                                            </td>
                                            <td class="py-3 px-4">
                                                <div class="flex space-x-2">
                                                    <button 
                                                        onclick="app.openTrade('${trade.id}')"
                                                        class="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1 rounded text-sm transition-colors"
                                                        title="View Trade Details"
                                                    >
                                                        📖 Open
                                                    </button>
                                                    <button 
                                                        onclick="app.editTrade('${trade.id}')"
                                                        class="bg-yellow-600 hover:bg-yellow-700 text-white px-3 py-1 rounded text-sm transition-colors"
                                                        title="Edit Trade Journal"
                                                    >
                                                        ✏️ Edit
                                                    </button>
                                                    <button 
                                                        onclick="app.deleteTrade('${trade.id}')"
                                                        class="bg-red-600 hover:bg-red-700 text-white px-3 py-1 rounded text-sm transition-colors"
                                                        title="Delete Trade"
                                                    >
                                                        🗑️ Delete
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    `;
                                }).join('')}
                            </tbody>
                        </table>
                    </div>
                    
                    ${trades.length === 0 ? `
                        <div class="text-center py-12">
                            <p class="text-gray-500 text-lg mb-4">No completed journals yet</p>
                            <p class="text-gray-400">Complete a journal entry to see trades appear here</p>
                        </div>
                    ` : ''}
                </div>
            `;
            
            mainContent.innerHTML = html;
            console.log('✅ Trade Log rendered successfully');
            
        } catch (error) {
            console.error('❌ Error rendering trade log:', error);
            mainContent.innerHTML = '<div class="card text-center py-12"><p class="text-red-500 text-lg mb-4">Error loading trade log</p><p class="text-gray-400">' + error.message + '</p></div>';
        }
    }
    
    // Trade Log Management Functions
    async refreshTradeLog() {
        console.log('🔄 Refreshing trade log...');
        await this.renderTradeLog();
        console.log('✅ Trade log refreshed!');
    }
    
    async viewTradeDetails(tradeId) {
        console.log('👁️ Viewing trade details for:', tradeId);
        alert('View details functionality coming soon!');
    }
    
    async editTrade(tradeId) {
        console.log('✏️ Editing trade:', tradeId);
        alert('Edit functionality coming soon!');
    }
    
    async deleteTrade(tradeId) {
        console.log('🗑️ Deleting trade:', tradeId);
        const confirmed = confirm('Are you sure you want to delete this trade?');
        if (confirmed) {
            alert('Delete functionality coming soon!');
        }
    }
    
    async exportTradeLog() {
        console.log('📤 Exporting trade log...');
        alert('Export functionality coming soon!');
    }

    renderAnalytics() {
        const mainContent = document.getElementById('main-content');
        mainContent.innerHTML = uiComponents.getAnalyticsHTML(this.state.analytics);
        
        // Render charts
        setTimeout(() => {
            this.renderWinLossChart();
            if (this.state.analytics.cumulativePLSeries && this.state.analytics.cumulativePLSeries.length > 0) {
                this.renderCumulativePLChart();
            }
        }, 100);
    }

    renderSettings() {
        console.log('🔄 RENDER SETTINGS - Starting');
        console.log('🔄 Active tab before render:', this.state.activeSettingsTab);
        
        const mainContent = document.getElementById('main-content');
        console.log('🔄 Main content element found:', !!mainContent);
        
        const settingsHTML = this.getSettingsHTML();
        console.log('🔄 Settings HTML generated, length:', settingsHTML.length);
        
        mainContent.innerHTML = settingsHTML;
        console.log('🔄 HTML inserted into DOM');
        
        this.setupSettingsEventListeners();
        console.log('🔄 Event listeners setup completed');
        
        // Restore the active tab after re-rendering
        if (this.state.activeSettingsTab) {
            console.log('🔄 Restoring active tab:', this.state.activeSettingsTab);
            // Small delay to ensure DOM is ready
            setTimeout(() => {
                console.log('🔄 Calling switchSettingsTab with:', this.state.activeSettingsTab);
                this.switchSettingsTab(this.state.activeSettingsTab);
            }, 10);
        }
        
        console.log('🔄 RENDER SETTINGS - Completed');
    }

    // Chart Rendering
    renderDailyPLChart() {
        const ctx = document.getElementById('dailyPLChart');
        if (!ctx || !this.state.analytics.dailyPLSeries) return;

        if (this.charts.dailyPL) {
            this.charts.dailyPL.destroy();
        }

        const data = this.state.analytics.dailyPLSeries;
        
        this.charts.dailyPL = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: data.map(d => new Date(d.date).toLocaleDateString()),
                datasets: [{
                    label: 'Daily P/L',
                    data: data.map(d => d.pl),
                    backgroundColor: data.map(d => d.pl >= 0 ? '#10B981' : '#EF4444'),
                    borderColor: data.map(d => d.pl >= 0 ? '#059669' : '#DC2626'),
                    borderWidth: 1
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        labels: { color: '#D1D5DB' }
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: { color: '#9CA3AF' },
                        grid: { color: '#374151' }
                    },
                    x: {
                        ticks: { color: '#9CA3AF' },
                        grid: { color: '#374151' }
                    }
                }
            }
        });
    }

    renderWinLossChart() {
        const ctx = document.getElementById('winLossChart');
        if (!ctx || !this.state.analytics.winLossDistribution) return;

        if (this.charts.winLoss) {
            this.charts.winLoss.destroy();
        }

        const { wins, losses } = this.state.analytics.winLossDistribution;
        
        this.charts.winLoss = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: ['Wins', 'Losses'],
                datasets: [{
                    data: [wins, losses],
                    backgroundColor: ['#10B981', '#EF4444'],
                    borderColor: ['#059669', '#DC2626'],
                    borderWidth: 2
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        labels: { color: '#D1D5DB' }
                    }
                }
            }
        });
    }

    renderCumulativePLChart() {
        const ctx = document.getElementById('cumulativePLChart');
        if (!ctx || !this.state.analytics.cumulativePLSeries) return;

        if (this.charts.cumulative) {
            this.charts.cumulative.destroy();
        }

        const data = this.state.analytics.cumulativePLSeries;
        
        this.charts.cumulative = new Chart(ctx, {
            type: 'line',
            data: {
                labels: data.map(d => new Date(d.date).toLocaleDateString()),
                datasets: [{
                    label: 'Cumulative P/L',
                    data: data.map(d => d.cumulative),
                    borderColor: '#3B82F6',
                    backgroundColor: 'rgba(59, 130, 246, 0.1)',
                    fill: true,
                    tension: 0.4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        labels: { color: '#D1D5DB' }
                    }
                },
                scales: {
                    y: {
                        ticks: { color: '#9CA3AF' },
                        grid: { color: '#374151' }
                    },
                    x: {
                        ticks: { color: '#9CA3AF' },
                        grid: { color: '#374151' }
                    }
                }
            }
        });
    }

    // Event Listeners
    setupEventListeners() {
        // Navigation
        document.addEventListener('click', (e) => {
            if (e.target.closest('a[onclick*="showPage"]')) {
                e.preventDefault();
                const pageId = e.target.closest('a').getAttribute('onclick').match(/'([^']+)'/)[1];
                this.showPage(pageId);
            }
        });

        // Modal and upload handling
        document.addEventListener('click', (e) => {
            if (e.target.id === 'openModalBtn') this.openJournalModal();
            if (e.target.id === 'journalModal') uiComponents.closeModal();
            if (e.target.id === 'cancelBtn') uiComponents.closeModal();
            if (e.target.id === 'analyzeBtn') this.processFiles();
        });

        // File upload
        document.addEventListener('change', (e) => {
            if (e.target.id === 'file-input') this.handleFiles(e.target.files);
        });

        // Drag and drop
        document.addEventListener('dragover', (e) => { e.preventDefault(); });
        document.addEventListener('drop', (e) => {
            e.preventDefault();
            const dropZone = document.getElementById('drop-zone');
            if (dropZone && dropZone.contains(e.target)) {
                dropZone.classList.remove('border-blue-500', 'bg-gray-800');
                this.handleFiles(e.dataTransfer.files);
            }
        });

        document.addEventListener('dragenter', (e) => {
            const dropZone = document.getElementById('drop-zone');
            if (dropZone && dropZone.contains(e.target)) {
                dropZone.classList.add('border-blue-500', 'bg-gray-800');
            }
        });

        document.addEventListener('dragleave', (e) => {
            const dropZone = document.getElementById('drop-zone');
            if (dropZone && dropZone.contains(e.target)) {
                dropZone.classList.remove('border-blue-500', 'bg-gray-800');
            }
        });
    }

    setupSettingsEventListeners() {
        console.log('🔧 SETUP SETTINGS EVENT LISTENERS - Starting');
        
        // Settings form submission
        const settingsForm = document.getElementById('settings-form');
        console.log('🔧 Settings form found:', !!settingsForm);
        
        if (settingsForm) {
            settingsForm.addEventListener('submit', (e) => {
                console.log('🚨 FORM SUBMISSION DETECTED!');
                console.log('🚨 Event target:', e.target);
                console.log('🚨 Event type:', e.type);
                console.log('🚨 Preventing default and calling saveUserSettings');
                this.saveUserSettings(e);
            });
        }

        // Tab switching
        document.addEventListener('click', (e) => {
            if (e.target.classList.contains('tab-button')) {
                this.switchTab(e.target);
            }
        });

        // Accordion toggles
        document.addEventListener('click', (e) => {
            if (e.target.closest('.accordion-header')) {
                this.toggleAccordion(e.target.closest('.accordion-header'));
            }
        });
    }

    // File Upload and Processing
    openJournalModal() {
        uiComponents.openModal(uiComponents.getUploadStepHTML());
        this.state.uploadedFiles = {};
    }

    handleFiles(files) {
        for (const file of files) {
            // Accept any CSV file or specifically named Position History file
            if (file.name.includes('Position History Simplified') || 
                file.name.toLowerCase().endsWith('.csv')) {
                this.state.uploadedFiles.positionHistory = file;
            }
        }
        this.updateFileList();
    }

    updateFileList() {
        const fileList = document.getElementById('file-list');
        const analyzeBtn = document.getElementById('analyzeBtn');
        
        if (!fileList || !analyzeBtn) return;

        fileList.innerHTML = '';
        
        if (this.state.uploadedFiles.positionHistory) {
            fileList.innerHTML += `
                <p class="text-green-400 flex items-center">
                    <svg class="w-4 h-4 mr-2" fill="currentColor" viewBox="0 0 20 20">
                        <path fill-rule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clip-rule="evenodd"></path>
                    </svg>
                    ✅ CSV File Ready: ${this.state.uploadedFiles.positionHistory.name}
                </p>
            `;
            
            // Enable the analyze button when CSV is loaded
            analyzeBtn.disabled = false;
            analyzeBtn.classList.remove('opacity-50', 'cursor-not-allowed');
        } else {
            fileList.innerHTML += '<p class="text-gray-500">📁 Please upload your Position History CSV file</p>';
            
            // Keep button disabled if no file
            analyzeBtn.disabled = true;
            analyzeBtn.classList.add('opacity-50', 'cursor-not-allowed');
        }
    }

    async processFiles() {
        try {
            uiComponents.openModal('<div class="p-6 flex justify-center items-center"><div class="loader"></div><p class="ml-4 text-gray-400">Processing files...</p></div>');

            const positionReader = new FileReader();
            positionReader.onload = (e) => {
                let csvContent = e.target.result;
                
                // Handle the CSV format with title row
                const lines = csvContent.split('\n');
                console.log('📄 Total lines in CSV:', lines.length);
                console.log('📄 First line:', lines[0]);
                console.log('📄 Second line:', lines[1]);
                
                // Skip the title row if it exists
                if (lines[0] && (lines[0].includes('Position History') || !lines[0].includes(';'))) {
                    console.log('🔧 Removing title row:', lines[0]);
                    csvContent = lines.slice(1).join('\n');
                }
                
                Papa.parse(csvContent, {
                    header: true,
                    delimiter: ";",
                    skipEmptyLines: true,
                    transformHeader: header => header.trim(),
                    complete: (results) => {
                        console.log('📊 Papa Parse results:', results.data.length, 'rows');
                        console.log('📊 Headers found:', results.meta.fields);
                        console.log('📊 First parsed row:', results.data[0]);
                        this.handleParsedData(results.data);
                    },
                    error: (error) => {
                        console.error('CSV parsing error:', error);
                        uiComponents.showToast('Error parsing CSV file', 'error');
                    }
                });
            };
            
            positionReader.readAsText(this.state.uploadedFiles.positionHistory);
            
        } catch (error) {
            console.error('File processing error:', error);
            uiComponents.showToast('Error processing files', 'error');
        }
    }

    async handleParsedData(transactions) {
        try {
            console.log('🔍 Raw CSV data received:', transactions.length, 'rows');
            console.log('📋 First few rows:', transactions.slice(0, 3));
            
            // Check if this is a smart date upload
            if (this.targetDateForUpload) {
                console.log('🎯 Smart date upload detected for:', this.targetDateForUpload);
                return this.handleParsedDataForSpecificDate(transactions, this.targetDateForUpload);
            }
            
            // Log all available field names
            if (transactions.length > 0) {
                console.log('📋 Available fields:', Object.keys(transactions[0]));
            }
            
            // Filter out invalid rows with more flexible field checking
            const validTransactions = transactions.filter(row => {
                if (!row) return false;
                
                // Check for Position ID (key field)
                const hasPositionId = row['Position ID'] && 
                                     row['Position ID'] !== 'Position ID' && 
                                     row['Position ID'].toString().trim() !== '';
                
                // Check for Date field
                const hasDate = row['Date'] && 
                               row['Date'] !== 'Date' && 
                               !row['Date'].includes('Position History') &&
                               row['Date'].toString().trim() !== '';
                
                // Check for Position status (to identify opened/closed)
                const hasStatus = row['Position status'] && 
                                 row['Position status'].toString().trim() !== '';
                
                const isValid = hasPositionId && hasDate && hasStatus;
                
                if (!isValid) {
                    console.log('❌ Invalid row:', {
                        positionId: row['Position ID'],
                        date: row['Date'],
                        status: row['Position status'],
                        hasPositionId,
                        hasDate,
                        hasStatus
                    });
                }
                
                return isValid;
            });
            
            console.log('✅ Valid transactions after filtering:', validTransactions.length);
            if (validTransactions.length > 0) {
                console.log('📋 Sample valid transaction:', validTransactions[0]);
            }
            
            const allTrades = dataProcessor.buildCompleteTrades(validTransactions);
            console.log('🔨 Built trades:', allTrades.length);
            
            // Debug P&L calculations for new trades
            allTrades.forEach((trade, index) => {
                console.log(`💰 Trade ${index + 1} P&L Debug:`, {
                    symbol: trade.symbol,
                    grossPL: trade.grossPL,
                    netPL: trade.netPL,
                    totalFees: trade.totalFees,
                    totalTransactions: trade.totalTransactions
                });
            });
            
            // Check for already journaled trades
            console.log('🔍🔍🔍 STARTING DUPLICATE DETECTION PROCESS 🔍🔍🔍');
            const journalsResult = await this.getCompletedJournalsDirectly();
            const journaledTradeIds = new Set();
            
            console.log('📝 Journals result:', {
                success: journalsResult.success,
                tradesCount: journalsResult.trades?.length || 0,
                error: journalsResult.error
            });
            
            if (journalsResult.success && journalsResult.trades.length > 0) {
                console.log('📝 Raw journaled trades from Firebase:', journalsResult.trades);
                journalsResult.trades.forEach((trade, index) => {
                    console.log(`📝 Processing journaled trade ${index + 1}:`, {
                        tradeId: trade.tradeId,
                        positionId: trade.positionId,
                        symbol: trade.symbol,
                        date: trade.date,
                        allFields: Object.keys(trade),
                        fullTradeObject: trade
                    });
                    // Add both tradeId and positionId to the set (in case field names vary)
                    if (trade.tradeId) {
                        journaledTradeIds.add(trade.tradeId);
                        console.log(`✅ Added tradeId to set: ${trade.tradeId}`);
                    }
                    if (trade.positionId) {
                        journaledTradeIds.add(trade.positionId);
                        console.log(`✅ Added positionId to set: ${trade.positionId}`);
                    }
                });
                console.log('📝 Final journaled trades set:', Array.from(journaledTradeIds));
                console.log('📝 Set size:', journaledTradeIds.size);
            } else {
                console.log('📝 No journaled trades found or error occurred');
            }
            
            // Debug the new trades from CSV
            console.log('🆕🆕🆕 ANALYZING NEW TRADES FROM CSV 🆕🆕🆕');
            allTrades.forEach((trade, index) => {
                console.log(`🆕 CSV Trade ${index + 1}:`, {
                    positionId: trade.positionId,
                    id: trade.id,
                    symbol: trade.symbol,
                    date: trade.date,
                    allFields: Object.keys(trade),
                    fullTradeObject: trade
                });
            });
            
            // Filter out already journaled trades with detailed logging
            console.log('🔍🔍🔍 STARTING DUPLICATE FILTERING 🔍🔍🔍');
            const newTrades = allTrades.filter((trade, index) => {
                const positionId = trade.positionId;
                const tradeId = trade.id;
                
                console.log(`🔍 Checking CSV trade ${index + 1}:`, {
                    positionId: positionId,
                    tradeId: tradeId,
                    symbol: trade.symbol,
                    date: trade.date
                });
                
                const isAlreadyJournaledByPositionId = journaledTradeIds.has(positionId);
                const isAlreadyJournaledByTradeId = journaledTradeIds.has(tradeId);
                const isAlreadyJournaled = isAlreadyJournaledByPositionId || isAlreadyJournaledByTradeId;
                
                console.log(`🔍 Duplicate check results:`, {
                    positionId: positionId,
                    tradeId: tradeId,
                    isAlreadyJournaledByPositionId: isAlreadyJournaledByPositionId,
                    isAlreadyJournaledByTradeId: isAlreadyJournaledByTradeId,
                    isAlreadyJournaled: isAlreadyJournaled,
                    journaledIdsArray: Array.from(journaledTradeIds)
                });
                
                if (isAlreadyJournaled) {
                    console.log('⏭️ SKIPPING already journaled trade:', positionId || tradeId, trade.symbol, trade.date);
                } else {
                    console.log('✅ KEEPING new trade:', positionId || tradeId, trade.symbol, trade.date);
                }
                
                return !isAlreadyJournaled;
            });
            
            console.log('🆕 New trades to journal:', newTrades.length, '(filtered out', allTrades.length - newTrades.length, 'already journaled)');
            
            // Separate already journaled trades for display
            const alreadyJournaledTrades = allTrades.filter(trade => {
                const positionId = trade.positionId;
                const tradeId = trade.id;
                return journaledTradeIds.has(positionId) || journaledTradeIds.has(tradeId);
            });
            
            console.log('📝 Already journaled trades:', alreadyJournaledTrades.length);
            
            const newTradesByDate = dataProcessor.groupTradesByDate(newTrades);
            const journaledTradesByDate = dataProcessor.groupTradesByDate(alreadyJournaledTrades);
            
            console.log('📅 New trades grouped by date:', Object.keys(newTradesByDate));
            console.log('📝 Already journaled trades grouped by date:', Object.keys(journaledTradesByDate));
            
            const savedDates = this.state.allTradingData.map(day => day.id);
            
            this.state.daysToProcess = Object.entries(newTradesByDate).map(([date, trades]) => ({
                date: date,
                trades: trades,
                isNew: !savedDates.includes(date)
            }));
            
            // Store already journaled trades for display
            this.state.alreadyJournaledDays = Object.entries(journaledTradesByDate).map(([date, trades]) => ({
                date: date,
                trades: trades
            }));
            
            console.log('📊 Days to process:', this.state.daysToProcess.length);
            console.log('📝 Already journaled days:', this.state.alreadyJournaledDays?.length || 0);
            
            // Show message if no new trades but some were already journaled
            if (allTrades.length > 0 && newTrades.length === 0) {
                uiComponents.showToast('✅ All trades in this CSV have already been journaled!', 'info');
                // Still show the upload analysis to display the already journaled trades
            }
            
            // Save draft automatically
            this.saveDraft();
            
            // Update currentTradesByDate for calendar
            this.currentTradesByDate = newTradesByDate;
            
            // Refresh calendar if we're on dashboard
            if (document.getElementById('main-content').innerHTML.includes('Trading Calendar')) {
                this.renderDashboard();
            }
            
            this.showUploadAnalysisStep();
            
        } catch (error) {
            console.error('Data processing error:', error);
            uiComponents.showToast('Error processing trade data: ' + error.message, 'error');
        }
    }

    showUploadAnalysisStep() {
        const skippedDays = this.state.daysToProcess.filter(d => !d.isNew);
        const newDays = this.state.daysToProcess.filter(d => d.isNew);
        const alreadyJournaledDays = this.state.alreadyJournaledDays || [];

        const skippedHTML = skippedDays.length > 0 
            ? skippedDays.map(d => `
                <div class="flex items-center text-gray-500 p-2 bg-gray-800 rounded">
                    <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 mr-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                    <span>${d.date} (${d.trades.length} trades)</span>
                </div>
            `).join('')
            : '<p class="text-gray-500 text-center p-4">No previously logged days found in this upload.</p>';

        const newDaysHTML = newDays.length > 0 
            ? newDays.map(d => {
                const totalPL = d.trades.reduce((sum, t) => sum + (t.netPL || t.grossPL || 0), 0);
                return `
                    <div class="bg-gray-700 p-4 rounded-lg flex justify-between items-center">
                        <div>
                            <p class="font-bold text-white">${d.date}</p>
                            <p class="text-sm text-gray-400">${d.trades.length} Trades Found</p>
                            <p class="text-sm ${totalPL >= 0 ? 'text-green-400' : 'text-red-400'}">
                                Total P/L: ${totalPL >= 0 ? '+' : ''}$${totalPL.toFixed(2)}
                            </p>
                        </div>
                        <button onclick="console.log('Button clicked for date:', '${d.date}'); app.startJournalingForDay('${d.date}')" class="btn-primary">
                            📝 Journal Trades
                        </button>
                    </div>
                `;
            }).join('')
            : '<p class="text-gray-500 text-center p-4">No new trading days to journal in this upload.</p>';

        const alreadyJournaledHTML = alreadyJournaledDays.length > 0 
            ? alreadyJournaledDays.map(d => {
                const totalPL = d.trades.reduce((sum, t) => sum + (t.netPL || t.grossPL || 0), 0);
                return `
                    <div class="bg-blue-900/30 border border-blue-700/50 p-4 rounded-lg flex justify-between items-center">
                        <div>
                            <p class="font-bold text-white">${d.date}</p>
                            <p class="text-sm text-gray-400">${d.trades.length} Trades (Already Journaled)</p>
                            <p class="text-sm ${totalPL >= 0 ? 'text-green-400' : 'text-red-400'}">
                                Total P/L: ${totalPL >= 0 ? '+' : ''}$${totalPL.toFixed(2)}
                            </p>
                        </div>
                        <button onclick="app.showPage('trade-log')" class="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg transition-colors">
                            📊 View in Trade Log
                        </button>
                    </div>
                `;
            }).join('')
            : '';

        const modalContent = `
            <div class="p-6 border-b border-gray-700">
                <h2 class="text-2xl font-bold text-white">Upload Analysis Complete</h2>
                <p class="text-gray-400 mt-2">Found ${this.state.daysToProcess.length + alreadyJournaledDays.length} trading day(s) in your files</p>
            </div>
            <div class="p-6 max-h-96 overflow-y-auto">
                ${newDays.length > 0 ? `
                    <div class="mb-8">
                        <h3 class="text-lg font-semibold text-white mb-3 flex items-center">
                            <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 mr-2 text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                            New Days to Journal
                        </h3>
                        <div class="space-y-3">${newDaysHTML}</div>
                    </div>
                ` : ''}

                ${alreadyJournaledDays.length > 0 ? `
                    <div class="mb-8">
                        <h3 class="text-lg font-semibold text-blue-400 mb-3 flex items-center">
                            <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 mr-2 text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                            </svg>
                            Already Journaled Trades
                        </h3>
                        <div class="space-y-3">${alreadyJournaledHTML}</div>
                    </div>
                ` : ''}
                
                ${skippedDays.length > 0 ? `
                    <div class="mb-8">
                        <h3 class="text-lg font-semibold text-gray-400 mb-3 flex items-center">
                            <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 mr-2 text-yellow-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                            Skipped Days (Already Logged)
                        </h3>
                        <div class="space-y-2">${skippedHTML}</div>
                    </div>
                ` : ''}
            </div>
            <div class="p-6 bg-gray-900 rounded-b-lg text-right">
                <button id="cancelBtn" class="btn-secondary">Close</button>
            </div>
        `;

        uiComponents.openModal(modalContent);
    }

    // Settings Management
    async saveUserSettings(e) {
        e.preventDefault();
        
        try {
            // Collect form data including starting capital
            const newSettings = {
                challengeConfig: {
                    startingCapital: parseFloat(document.getElementById('startingCapital') && document.getElementById('startingCapital').value) || 50000,
                    profitTarget: parseFloat(document.getElementById('profitTarget') && document.getElementById('profitTarget').value) || 0,
                    maxDailyDrawdown: parseFloat(document.getElementById('maxDailyDrawdown') && document.getElementById('maxDailyDrawdown').value) || 0,
                    maxTotalDrawdown: parseFloat(document.getElementById('maxTotalDrawdown') && document.getElementById('maxTotalDrawdown').value) || 0,
                    minTradingDays: parseInt(document.getElementById('minTradingDays') && document.getElementById('minTradingDays').value) || 0,
                },
                feeConfig: {
                    commissionPerShare: parseFloat(document.getElementById('commissionPerShare') && document.getElementById('commissionPerShare').value) || 0.007,
                    minimumCommission: parseFloat(document.getElementById('minimumCommission') && document.getElementById('minimumCommission').value) || 1.5,
                },
                iftWatchlist: this.state.settings.iftWatchlist,
                strategyDefinitions: this.state.settings.strategyDefinitions,
                feedbackDefinitions: this.state.settings.feedbackDefinitions,
                journalingConfig: this.state.settings.journalingConfig,
                nonTradingReasons: this.state.settings.nonTradingReasons || [
                    { value: 'network', label: '🌐 Network Issue', description: 'Internet or platform connectivity problems' },
                    { value: 'forgot', label: '🤦 Forgot to Trade', description: 'Simply forgot to check the markets' },
                    { value: 'work', label: '💼 Couldn\'t Trade at Work', description: 'Work commitments prevented trading' },
                    { value: 'hesitation', label: '🤔 Hesitation', description: 'Uncertain about market conditions' },
                    { value: 'fear', label: '😰 Fear of Losing', description: 'Psychological barrier to entering trades' },
                    { value: 'no_setup', label: '❌ No Clear Setup', description: 'No trading opportunities met criteria' }
                ]
            };

            await firebaseService.saveUserSettings(newSettings);
            this.state.settings = newSettings;
            
            // Recalculate analytics with new starting capital
            const startingCapital = newSettings.challengeConfig.startingCapital;
            this.state.analytics = dataProcessor.calculateAnalytics(this.state.allTradingData, startingCapital);
            
            uiComponents.showToast('Settings saved successfully!', 'success');
            
        } catch (error) {
            console.error('Error saving settings:', error);
            uiComponents.showToast('Failed to save settings', 'error');
        }
    }

    // Utility Methods
    updateActiveNavigation(pageId) {
        document.querySelectorAll('.sidebar-icon').forEach(icon => {
            icon.classList.remove('bg-gray-700');
        });
        
        const activeLink = document.querySelector(`a[onclick*="'${pageId}'"]`);
        if (activeLink) {
            activeLink.classList.add('bg-gray-700');
        }
    }

    switchTab(tabButton) {
        const tabs = tabButton.parentElement.querySelectorAll('.tab-button');
        const tabContents = tabButton.closest('.bg-gray-800').querySelectorAll('.tab-content');
        const tabIndex = Array.from(tabs).indexOf(tabButton);

        tabs.forEach(t => t.classList.remove('active'));
        tabButton.classList.add('active');

        tabContents.forEach(c => c.classList.add('hidden'));
        if (tabContents[tabIndex]) {
            tabContents[tabIndex].classList.remove('hidden');
        }
    }

    toggleAccordion(header) {
        header.classList.toggle('open');
        const content = header.nextElementSibling;
        if (content) {
            content.classList.toggle('open');
        }
    }

    showErrorState(error) {
        const mainContent = document.getElementById('main-content');
        const errorMessage = firebaseService.handleError(error, 'initialization');
        
        mainContent.innerHTML = `
            <div class="flex items-center justify-center min-h-screen">
                <div class="text-center max-w-md">
                    <div class="text-6xl mb-4">⚠️</div>
                    <h2 class="text-2xl font-bold text-white mb-4">Connection Issue</h2>
                    <p class="text-gray-400 mb-6">${errorMessage}</p>
                    <button onclick="location.reload()" class="btn-primary">
                        🔄 Retry
                    </button>
                </div>
            </div>
        `;
    }

    // Public methods for global access
    startJournalingForDay(date) {
        console.log('🚀 Starting journaling for day:', date);
        
        // Close any open modals first
        uiComponents.closeModal();
        console.log('✅ Modal closed');
        
        const dayData = this.state.daysToProcess.find(d => d.date === date);
        if (!dayData) {
            console.error('❌ Day not found:', date);
            uiComponents.showToast('Day not found for journaling', 'error');
            return;
        }

        console.log('📊 Found day data:', dayData);

        // Set up journaling state for this specific day
        this.state.tradesToJournal = dayData.trades;
        this.state.dailySummary = { 
            date: date, 
            totalPL: dayData.trades.reduce((acc, t) => acc + (t.netPL || 0), 0) 
        };
        this.state.completedJournals = 0;
        
        // Set up the trades by date for the journal interface
        this.currentTradesByDate = {};
        this.currentTradesByDate[date] = dayData.trades.map(trade => ({
            ...trade,
            journalData: trade.journalData || {}
        }));
        
        console.log('✅ Journaling state set up, navigating to journal page...');
        
        // Navigate to journal page
        this.showPage('journal');
    }

    showTradeListStep() {
        if (!this.state.daysToProcess || this.state.daysToProcess.length === 0) {
            uiComponents.showToast('No trades to journal', 'warning');
            return;
        }

        // Navigate to journal page
        this.showPage('journal');
    }

    renderJournalPage() {
        // Always show all days, but track which day was specifically selected
        const tradesByDate = {};
        this.state.daysToProcess.forEach(day => {
            tradesByDate[day.date] = day.trades;
        });

        // Store for easy access
        this.currentTradesByDate = tradesByDate;
        
        // Determine which day should be expanded (from Journal Trades button)
        let selectedDate = null;
        if (this.state.dailySummary && this.state.dailySummary.date) {
            selectedDate = this.state.dailySummary.date;
            console.log('📅 Selected day for expansion:', selectedDate);
        }

        // Calculate totals
        const totalTrades = Object.values(tradesByDate).flat().length;
        const totalDays = Object.keys(tradesByDate).length;
        const totalPL = Object.values(tradesByDate).flat().reduce((sum, t) => sum + this.calculateNetPL(t.grossPL || 0, t.quantity), 0);

        const journalHTML = `
            
            <header class="bg-gray-800 border-b border-gray-700 px-6 py-4">
                <div class="flex items-center justify-between">
                    <div class="flex items-center space-x-4">
                        <h1 class="text-2xl font-bold text-white">🔥 IFT Tracker</h1>
                        <div class="text-amber-400 font-medium">📊 Journal Mode</div>
                    </div>
                    <div class="flex items-center space-x-4">
                        <div class="text-sm text-gray-400">
                            ${totalTrades} trades • ${totalDays} days • ${totalPL >= 0 ? '+' : ''}$${totalPL.toFixed(2)}
                        </div>
                        <button onclick="app.showPage('dashboard')" class="btn-secondary">
                            🏠 Dashboard
                        </button>
                    </div>
                </div>
            </header>

            
            <div class="flex h-screen-minus-header">
                
                <aside class="w-96 bg-gray-800 border-r border-gray-700 flex flex-col">
                    <div class="p-4 border-b border-gray-700">
                        <h2 class="font-semibold text-white mb-2">📅 Trading Days</h2>
                        <div class="text-sm text-gray-400">
                            Click any trade to journal it →
                        </div>
                    </div>
                    
                    <div id="trade-navigation" class="flex-1 overflow-y-auto p-4 space-y-4">
                        ${Object.entries(tradesByDate).map(([date, trades]) => {
                            const dayPL = trades.reduce((sum, t) => sum + this.calculateNetPL(t.grossPL || 0, t.quantity), 0);
                            const isSelected = date === selectedDate;
                            const isExpanded = isSelected || selectedDate === null; // Expand selected day or all if none selected
                            
                            return `
                                <div class="day-group">
                                    <div class="flex items-center justify-between mb-3 p-2 rounded cursor-pointer hover:bg-gray-600 transition-colors ${isSelected ? 'bg-blue-900 border-l-4 border-blue-400' : 'bg-gray-700'}" 
                                         onclick="app.toggleDayExpansion('${date}')">
                                        <div class="flex items-center space-x-2">
                                            <svg class="w-4 h-4 text-gray-400 transform transition-transform ${isExpanded ? 'rotate-90' : ''}" 
                                                 id="chevron-${date}" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"></path>
                                            </svg>
                                            <h4 class="font-medium ${isSelected ? 'text-blue-200' : 'text-white'}">${this.formatDate(date)}</h4>
                                        </div>
                                        <div class="flex items-center space-x-2">
                                            <span class="text-xs text-gray-400">${trades.length} trades</span>
                                            <span class="text-sm font-bold ${dayPL >= 0 ? 'text-green-400' : 'text-red-400'}">
                                                ${dayPL >= 0 ? '+' : ''}$${dayPL.toFixed(2)}
                                            </span>
                                        </div>
                                    </div>
                                    <div class="space-y-2 ml-2 ${isExpanded ? '' : 'hidden'}" id="trades-${date}">
                                        ${trades.map((trade, index) => `
                                            <div class="trade-item cursor-pointer p-3 rounded-lg hover:bg-gray-700 transition-colors ${trade.journalData ? 'bg-gray-750 border-l-4 border-green-500' : 'bg-gray-750 border-l-4 border-gray-600'}" 
                                                 data-date="${date}" data-index="${index}">
                                                <div class="flex items-center justify-between mb-2">
                                                    <div class="flex items-center space-x-2 flex-1 min-w-0">
                                                        <span class="font-medium text-white text-sm">${trade.symbol}</span>
                                                        <span class="text-xs px-1.5 py-0.5 rounded flex-shrink-0 ${trade.direction === 'Long' ? 'bg-green-900 text-green-300' : 'bg-red-900 text-red-300'}">
                                                            ${trade.direction.toUpperCase()}
                                                        </span>
                                                        <span class="text-xs text-gray-400 flex-shrink-0">${trade.quantity} shares</span>
                                                        <span class="text-xs text-gray-400 flex-shrink-0">${trade.holdDurationMinutes}min</span>
                                                    </div>
                                                    <span class="text-sm font-bold flex-shrink-0 ${trade.grossPL >= 0 ? 'text-green-400' : 'text-red-400'}">
                                                        ${(() => {
                                                            const netPL = this.calculateNetPL(trade.grossPL, trade.quantity);
                                                            return `${netPL >= 0 ? '+' : ''}$${netPL.toFixed(2)}`;
                                                        })()}
                                                    </span>
                                                </div>
                                                <div class="flex items-center justify-end">
                                                    ${trade.journalData ? '<span class="text-xs text-green-400">✓ Journaled</span>' : '<span class="text-xs text-yellow-400">○ Pending</span>'}
                                                </div>
                                            </div>
                                        `).join('')}
                                    </div>
                                </div>
                            `;
                        }).join('')}
                    </div>

                    
                    <div class="p-4 border-t border-gray-700 space-y-3">
                        <div class="bg-gray-700 rounded-lg p-3">
                            <div class="text-sm font-medium text-white mb-2">📊 Summary</div>
                            <div class="space-y-1 text-xs text-gray-400">
                                <div class="flex justify-between">
                                    <span>Total Trades:</span>
                                    <span class="text-white">${totalTrades}</span>
                                </div>
                                <div class="flex justify-between">
                                    <span>Trading Days:</span>
                                    <span class="text-white">${totalDays}</span>
                                </div>
                                <div class="flex justify-between">
                                    <span>Total P/L:</span>
                                    <span class="font-bold ${totalPL >= 0 ? 'text-green-400' : 'text-red-400'}">
                                        ${totalPL >= 0 ? '+' : ''}$${totalPL.toFixed(2)}
                                    </span>
                                </div>
                            </div>
                        </div>
                        <button id="saveAllJournalBtn" class="w-full btn-primary">
                            💾 Save All Changes
                        </button>
                        <div class="text-xs text-gray-500 text-center">
                            Changes auto-save as you type
                        </div>
                    </div>
                </aside>

                
                <main class="flex-1 flex flex-col bg-gray-900">
                    <div id="trade-details-panel" class="flex-1 p-8">
                        <div class="flex items-center justify-center h-full text-gray-500">
                            <div class="text-center">
                                <svg class="w-20 h-20 mx-auto mb-6 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path>
                                </svg>
                                <h3 class="text-xl font-medium text-gray-400 mb-2">Select a trade to start journaling</h3>
                                <p class="text-gray-500">Click any trade from the sidebar to begin adding your notes and analysis</p>
                            </div>
                        </div>
                    </div>
                </main>
            </div>
        `;

        // Update the main content
        document.getElementById('main-content').innerHTML = journalHTML;

        // Setup event listeners
        this.setupJournalEventListeners();
        
        // Auto-open the first trade for journaling
        setTimeout(() => {
            const firstTrade = document.querySelector('.trade-item[data-date][data-index]');
            if (firstTrade) {
                const date = firstTrade.getAttribute('data-date');
                const index = firstTrade.getAttribute('data-index');
                console.log('🎯 Auto-opening first trade:', date, 'index:', index);
                
                // Add active state to first trade
                firstTrade.classList.add('ring-2', 'ring-blue-500');
                
                // Load trade details
                this.loadTradeDetails(date, parseInt(index));
            }
        }, 100); // Small delay to ensure DOM is ready
    }

    toggleDayExpansion(date) {
        const tradesContainer = document.getElementById(`trades-${date}`);
        const chevron = document.getElementById(`chevron-${date}`);
        
        if (tradesContainer && chevron) {
            if (tradesContainer.classList.contains('hidden')) {
                tradesContainer.classList.remove('hidden');
                chevron.classList.add('rotate-90');
            } else {
                tradesContainer.classList.add('hidden');
                chevron.classList.remove('rotate-90');
            }
        }
    }

    setupJournalEventListeners() {
        // Trade item clicks
        document.querySelectorAll('.trade-item').forEach(item => {
            item.addEventListener('click', (e) => {
                // Remove active state from all items
                document.querySelectorAll('.trade-item').forEach(i => i.classList.remove('ring-2', 'ring-blue-500'));
                
                // Add active state to clicked item
                item.classList.add('ring-2', 'ring-blue-500');
                
                // Load trade details
                const date = item.dataset.date;
                const index = parseInt(item.dataset.index);
                this.loadTradeDetails(date, index);
            });
        });

        // Save all button
        const saveAllBtn = document.getElementById('saveAllJournalBtn');
        if (saveAllBtn) {
            saveAllBtn.addEventListener('click', () => {
                this.saveAllJournalData();
            });
        }
    }

    loadTradeDetails(date, tradeIndex) {
        const trade = this.currentTradesByDate[date][tradeIndex];
        if (!trade) return;

        const detailsPanel = document.getElementById('trade-details-panel');
        if (!detailsPanel) return;

        const journalData = trade.journalData || {};
        
        // Calculate P&L for display
        const pnl = parseFloat(trade.pnl) || parseFloat(trade.netPL) || 0;
        
        // Get all options from settings - NO HARDCODED VALUES
        const setupTypes = this.state.settings.journalingConfig?.setupTypes || [];
        const positionStrengths = this.state.settings.journalingConfig?.positionStrengths || [];
        const eventTypes = this.state.settings.journalingConfig?.eventTypes || [];
        const positionSizes = this.state.settings.journalingConfig?.positionSizes || [];
        const initialStops = this.state.settings.journalingConfig?.initialStops || [];
        const addCriteria = this.state.settings.journalingConfig?.addCriteria || [];
        const profitCriteria = this.state.settings.journalingConfig?.profitCriteria || [];
        const stopAdjustments = this.state.settings.journalingConfig?.stopAdjustments || [];

        detailsPanel.innerHTML = `
            <div class="max-w-5xl mx-auto">
                <div class="mb-8 p-6 bg-gray-800 rounded-xl border border-gray-700">
                    <div class="flex items-center justify-between mb-4">
                        <div>
                            <h3 class="text-xl font-bold text-white">${trade.symbol} - ${trade.direction || trade.side} ${trade.quantity} shares</h3>
                            <p class="text-gray-400">Entry: $${parseFloat(trade.openPrice || trade.entryPrice || 0).toFixed(2)} → Exit: $${parseFloat(trade.closePrice || trade.exitPrice || 0).toFixed(2)} | P&L: <span class="${pnl >= 0 ? 'text-green-400' : 'text-red-400'}">${pnl >= 0 ? '+' : ''}$${pnl.toFixed(2)}</span></p>
                        </div>
                        <div class="text-right">
                            <div class="text-sm text-gray-400">Progress</div>
                            <div class="text-lg font-bold text-white">${Math.round(this.calculateJournalProgress(journalData))}%</div>
                        </div>
                    </div>

                    <div class="mb-6 p-4 bg-gray-700 rounded-lg">
                        <div class="flex items-center justify-between mb-2">
                            <span class="text-sm font-medium text-white">Journal Progress</span>
                            <span id="progress-text-${date}-${tradeIndex}" class="text-sm font-bold text-blue-400">
                                ${this.calculateJournalProgress(journalData)}%
                            </span>
                        </div>
                        <div class="w-full bg-gray-600 rounded-full h-2">
                            <div id="progress-bar-${date}-${tradeIndex}" 
                                 class="bg-gradient-to-r from-blue-500 to-green-500 h-2 rounded-full transition-all duration-300" 
                                 style="width: ${this.calculateJournalProgress(journalData)}%">
                            </div>
                        </div>
                        <div class="text-xs text-gray-400 mt-1">
                            Complete all sections to reach 100%
                        </div>
                    </div>
                    
                    <div class="grid grid-cols-1 lg:grid-cols-2 gap-8">
                        <!-- Left Column: Button-based selections -->
                        <div class="space-y-6">
                            
                            <!-- 1. Setup Type -->
                            <div class="bg-gray-700 rounded-lg p-4">
                                <div class="flex items-center mb-3">
                                    <span class="text-lg">🎯</span>
                                    <span class="ml-2 font-medium text-white">Setup Type</span>
                                    ${journalData.setupType ? '<span class="ml-2 px-2 py-1 bg-green-600 text-green-100 text-xs rounded-full">✓</span>' : '<span class="ml-2 px-2 py-1 bg-red-600 text-red-100 text-xs rounded-full">Required</span>'}
                                </div>
                                <div class="grid grid-cols-2 md:grid-cols-3 gap-3">
                                    ${setupTypes.map(setup => `
                                        <button type="button" class="px-4 py-3 text-sm rounded-lg border-2 transition-all duration-200 font-medium ${
                                            journalData.setupType === setup.value
                                                ? 'bg-blue-600 border-blue-400 text-white shadow-lg transform scale-105' 
                                                : 'bg-gray-600 border-gray-500 text-gray-300 hover:bg-gray-500 hover:border-gray-400'
                                        }" 
                                                onclick="app.selectSetupType('${date}', ${tradeIndex}, '${setup.value}')"
                                                title="${setup.description}">
                                            ${setup.label}
                                        </button>
                                    `).join('')}
                                </div>
                            </div>

                            <!-- 2. Position Strength -->
                            <div class="bg-gray-700 rounded-lg p-4">
                                <div class="flex items-center mb-3">
                                    <span class="text-lg">💪</span>
                                    <span class="ml-2 font-medium text-white">Position Strength</span>
                                    ${journalData.positionStrength ? '<span class="ml-2 px-2 py-1 bg-green-600 text-green-100 text-xs rounded-full">✓</span>' : '<span class="ml-2 px-2 py-1 bg-red-600 text-red-100 text-xs rounded-full">Required</span>'}
                                </div>
                                <div class="grid grid-cols-5 gap-2">
                                    ${positionStrengths.map(strength => `
                                        <button type="button" class="px-3 py-2 text-sm rounded-lg border-2 transition-all duration-200 font-bold ${
                                            journalData.positionStrength === strength.value
                                                ? 'bg-blue-600 border-blue-400 text-white shadow-lg transform scale-105' 
                                                : 'bg-gray-600 border-gray-500 text-gray-300 hover:bg-gray-500 hover:border-gray-400'
                                        }" 
                                                onclick="app.selectPositionStrength('${date}', ${tradeIndex}, '${strength.value}')"
                                                title="${strength.description}">
                                            ${strength.label}
                                        </button>
                                    `).join('')}
                                </div>
                            </div>

                            <!-- 3. Event Type & Position Size -->
                            <div class="grid grid-cols-2 gap-4">
                                <div class="bg-gray-700 rounded-lg p-4">
                                    <div class="flex items-center mb-3">
                                        <span class="text-lg">⚡</span>
                                        <span class="ml-2 font-medium text-white">Event Type</span>
                                        ${journalData.eventType ? '<span class="ml-2 px-2 py-1 bg-green-600 text-green-100 text-xs rounded-full">✓</span>' : '<span class="ml-2 px-2 py-1 bg-red-600 text-red-100 text-xs rounded-full">Required</span>'}
                                    </div>
                                    <div class="grid grid-cols-2 gap-2">
                                        ${eventTypes.map(event => `
                                            <button type="button" class="px-3 py-2 text-xs rounded-lg border-2 transition-all duration-200 font-medium ${
                                                journalData.eventType === event.value
                                                    ? 'bg-blue-600 border-blue-400 text-white shadow-lg transform scale-105' 
                                                    : 'bg-gray-600 border-gray-500 text-gray-300 hover:bg-gray-500 hover:border-gray-400'
                                            }" 
                                                    onclick="app.selectEventType('${date}', ${tradeIndex}, '${event.value}')"
                                                    title="${event.description}">
                                                ${event.label}
                                            </button>
                                        `).join('')}
                                    </div>
                                </div>

                                <div class="bg-gray-700 rounded-lg p-4">
                                    <div class="flex items-center mb-3">
                                        <span class="text-lg">📏</span>
                                        <span class="ml-2 font-medium text-white">Position Size</span>
                                        ${journalData.positionSize ? '<span class="ml-2 px-2 py-1 bg-green-600 text-green-100 text-xs rounded-full">✓</span>' : '<span class="ml-2 px-2 py-1 bg-red-600 text-red-100 text-xs rounded-full">Required</span>'}
                                    </div>
                                    <div class="grid grid-cols-3 gap-2">
                                        ${positionSizes.map(size => `
                                            <button type="button" class="px-3 py-2 text-sm rounded-lg border-2 transition-all duration-200 font-bold ${
                                                journalData.positionSize === size.value
                                                    ? 'bg-blue-600 border-blue-400 text-white shadow-lg transform scale-105' 
                                                    : 'bg-gray-600 border-gray-500 text-gray-300 hover:bg-gray-500 hover:border-gray-400'
                                            }" 
                                                    onclick="app.selectPositionSize('${date}', ${tradeIndex}, '${size.value}')"
                                                    title="${size.description}">
                                                ${size.label}
                                            </button>
                                        `).join('')}
                                    </div>
                                </div>
                            </div>

                            <!-- 4. Initial Stop -->
                            <div class="bg-gray-700 rounded-lg p-4">
                                <div class="flex items-center mb-3">
                                    <span class="text-lg">🛑</span>
                                    <span class="ml-2 font-medium text-white">Initial Stop</span>
                                    ${journalData.initialStop ? '<span class="ml-2 px-2 py-1 bg-green-600 text-green-100 text-xs rounded-full">✓</span>' : '<span class="ml-2 px-2 py-1 bg-red-600 text-red-100 text-xs rounded-full">Required</span>'}
                                </div>
                                <div class="grid grid-cols-2 md:grid-cols-3 gap-3">
                                    ${initialStops.map(stop => `
                                        <button type="button" class="px-4 py-3 text-sm rounded-lg border-2 transition-all duration-200 font-medium ${
                                            journalData.initialStop === stop.value
                                                ? 'bg-blue-600 border-blue-400 text-white shadow-lg transform scale-105' 
                                                : 'bg-gray-600 border-gray-500 text-gray-300 hover:bg-gray-500 hover:border-gray-400'
                                        }" 
                                                onclick="app.selectInitialStop('${date}', ${tradeIndex}, '${stop.value}')"
                                                title="${stop.description}">
                                            ${stop.label}
                                        </button>
                                    `).join('')}
                                </div>
                            </div>
                        </div>

                        <!-- Right Column: Dropdown selections -->
                        <div class="space-y-6">
                            
                            <!-- 5. Add Criteria -->
                            <div class="bg-gray-700 rounded-lg p-4">
                                <div class="flex items-center mb-3">
                                    <span class="text-lg">➕</span>
                                    <span class="ml-2 font-medium text-white">Add Criteria</span>
                                    ${journalData.addCriteria ? '<span class="ml-2 px-2 py-1 bg-green-600 text-green-100 text-xs rounded-full">✓</span>' : '<span class="ml-2 px-2 py-1 bg-red-600 text-red-100 text-xs rounded-full">Required</span>'}
                                </div>
                                <select class="w-full bg-gray-800 text-white p-3 rounded border border-gray-700 focus:border-blue-500"
                                        onchange="app.updateAddCriteria('${date}', ${tradeIndex}, this.value)">
                                    <option value="">Choose criteria...</option>
                                    ${addCriteria.map(criteria => `
                                        <option value="${criteria.value}" ${journalData.addCriteria === criteria.value ? 'selected' : ''}>${criteria.label}</option>
                                    `).join('')}
                                </select>
                            </div>

                            <!-- 6. Profit Criteria -->
                            <div class="bg-gray-700 rounded-lg p-4">
                                <div class="flex items-center mb-3">
                                    <span class="text-lg">🎯</span>
                                    <span class="ml-2 font-medium text-white">Profit Criteria</span>
                                    ${journalData.profitCriteria ? '<span class="ml-2 px-2 py-1 bg-green-600 text-green-100 text-xs rounded-full">✓</span>' : '<span class="ml-2 px-2 py-1 bg-red-600 text-red-100 text-xs rounded-full">Required</span>'}
                                </div>
                                <select class="w-full bg-gray-800 text-white p-3 rounded border border-gray-700 focus:border-blue-500"
                                        onchange="app.updateProfitCriteria('${date}', ${tradeIndex}, this.value)">
                                    <option value="">Choose criteria...</option>
                                    ${profitCriteria.map(criteria => `
                                        <option value="${criteria.value}" ${journalData.profitCriteria === criteria.value ? 'selected' : ''}>${criteria.label}</option>
                                    `).join('')}
                                </select>
                            </div>

                            <!-- 7. Stop Adjustments -->
                            <div class="bg-gray-700 rounded-lg p-4">
                                <div class="flex items-center mb-3">
                                    <span class="text-lg">🔄</span>
                                    <span class="ml-2 font-medium text-white">Stop Adjustments</span>
                                    ${journalData.stopAdjustments ? '<span class="ml-2 px-2 py-1 bg-green-600 text-green-100 text-xs rounded-full">✓</span>' : '<span class="ml-2 px-2 py-1 bg-red-600 text-red-100 text-xs rounded-full">Required</span>'}
                                </div>
                                <select class="w-full bg-gray-800 text-white p-3 rounded border border-gray-700 focus:border-blue-500"
                                        onchange="app.updateStopAdjustments('${date}', ${tradeIndex}, this.value)">
                                    <option value="">Choose adjustment...</option>
                                    ${stopAdjustments.map(adjustment => `
                                        <option value="${adjustment.value}" ${journalData.stopAdjustments === adjustment.value ? 'selected' : ''}>${adjustment.label}</option>
                                    `).join('')}
                                </select>
                            </div>

                            <!-- 8. Additional Notes -->
                            <div class="bg-gray-700 rounded-lg p-4">
                                <div class="flex items-center mb-3">
                                    <span class="text-lg">📝</span>
                                    <span class="ml-2 font-medium text-white">Additional Notes</span>
                                    <span class="ml-2 px-2 py-1 bg-gray-600 text-gray-300 text-xs rounded-full">Optional</span>
                                </div>
                                <textarea id="additional-notes-${date}-${tradeIndex}" 
                                          class="w-full bg-gray-800 text-white p-3 rounded border border-gray-700 focus:border-blue-500 resize-none" 
                                          rows="4" placeholder="Any additional observations, thoughts, or notes about this trade..."
                                          onchange="app.autoSaveTradeData('${date}', ${tradeIndex})">${journalData.additionalNotes || ''}</textarea>
                            </div>

                            <!-- 9. Screenshot Upload -->
                            <div class="bg-gray-700 rounded-lg p-4">
                                <div class="flex items-center mb-3">
                                    <span class="text-lg">📸</span>
                                    <span class="ml-2 font-medium text-white">Trade Screenshot</span>
                                    <span class="ml-2 px-2 py-1 bg-gray-600 text-gray-300 text-xs rounded-full">Optional</span>
                                </div>
                                <div class="border-2 border-dashed border-gray-600 rounded-lg p-4 text-center hover:border-gray-500 transition-colors">
                                    <input type="file" id="screenshot-upload-${date}-${tradeIndex}" class="hidden" accept="image/*"
                                           onchange="app.handleScreenshotUpload('${date}', ${tradeIndex}, this)">
                                    <label for="screenshot-upload-${date}-${tradeIndex}" class="cursor-pointer">
                                        <div class="text-gray-400 mb-2">📸 Upload Chart Screenshot</div>
                                        <div class="text-sm text-gray-500">Click to select or drag & drop (JPG, PNG, GIF - Max 5MB)</div>
                                    </label>
                                    <div id="screenshot-preview-${date}-${tradeIndex}" class="mt-3">
                                        ${journalData.screenshot ? `
                                            <div class="relative inline-block">
                                                <img src="${journalData.screenshot}" alt="Trade Screenshot" class="max-w-full h-32 rounded border border-gray-600">
                                                <button onclick="app.removeScreenshot('${date}', ${tradeIndex})" 
                                                        class="absolute -top-2 -right-2 bg-red-600 text-white rounded-full w-6 h-6 flex items-center justify-center text-xs hover:bg-red-500">
                                                    ×
                                                </button>
                                            </div>
                                        ` : ''}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Save Journal Section -->
                <div class="mt-8 p-6 bg-gradient-to-r from-blue-900/20 to-green-900/20 border border-blue-500/30 rounded-xl">
                    <div class="flex items-center justify-between">
                        <div>
                            <h4 class="text-lg font-bold text-white">Complete Journal Entry</h4>
                            <p class="text-gray-400 text-sm">Save your analysis to the trading database</p>
                        </div>
                        <button onclick="app.saveTradeJournal('${date}', ${tradeIndex})" 
                                class="px-8 py-3 bg-gradient-to-r from-blue-600 to-green-600 hover:from-blue-500 hover:to-green-500 text-white font-semibold rounded-lg shadow-lg transition-all duration-200 transform hover:scale-105">
                            💾 Save Journal
                        </button>
                    </div>
                </div>

                <div class="flex items-center justify-center text-sm text-gray-500 py-6">
                    <svg class="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path>
                    </svg>
                    <span id="autosave-status-${date}-${tradeIndex}">Changes saved automatically</span>
                </div>
            </div>
        `;
    }

    selectPositionSize(date, tradeIndex, size) {
        console.log('🔥 selectPositionSize called:', { date, tradeIndex, size });
        
        if (!this.currentTradesByDate[date] || !this.currentTradesByDate[date][tradeIndex]) {
            console.error('❌ Trade not found:', { date, tradeIndex });
            return;
        }
        
        // Ensure journalData exists
        if (!this.currentTradesByDate[date][tradeIndex].journalData) {
            this.currentTradesByDate[date][tradeIndex].journalData = {};
        }
        
        // Update the data
        this.currentTradesByDate[date][tradeIndex].journalData.positionSize = size;
        console.log('✅ Data updated:', this.currentTradesByDate[date][tradeIndex].journalData.positionSize);
        
        // Save the data
        this.autoSaveTradeData(date, tradeIndex);
        
        // Update button styles directly
        console.log('🎨 Updating button styles...');
        this.updateButtonStyles(date, tradeIndex, 'positionSize', size);
        
        // Update progress
        this.updateProgress(date, tradeIndex);
        console.log('✅ Position size selection complete');
    }

    // Minimal Interface Selection Functions
    selectJournalOption(section, element, value, date, tradeIndex) {
        console.log(`🎯 Selected ${section}: ${value}`);
        
        if (!this.currentTradesByDate[date] || !this.currentTradesByDate[date][tradeIndex]) {
            console.error('❌ Trade not found:', { date, tradeIndex });
            return;
        }
        
        // Clear other selections in this section
        const container = element.closest('[id$="-container"]');
        container.querySelectorAll('.option-item').forEach(item => {
            item.classList.remove('selected');
            item.style.borderLeftColor = '#4b5563';
        });
        
        // Select this option
        element.classList.add('selected');
        element.style.borderLeftColor = '#3b82f6';
        
        // Update data
        const journalData = this.currentTradesByDate[date][tradeIndex].journalData;
        journalData[section] = value;
        
        // Save data
        this.autoSaveTradeData(date, tradeIndex);
        
        // Update indicators
        this.updateJournalIndicator(section, date, tradeIndex);
        this.updateJournalProgress(date, tradeIndex);
    }
    
    updateJournalIndicator(section, date, tradeIndex) {
        const indicator = document.getElementById(`${section}-indicator-${date}-${tradeIndex}`);
        const container = document.getElementById(`${section}-container-${date}-${tradeIndex}`);
        
        if (!indicator || !container) return;
        
        const journalData = this.currentTradesByDate[date][tradeIndex].journalData;
        
        if (journalData[section]) {
            indicator.classList.remove('bg-gray-500');
            indicator.classList.add('bg-green-500');
            container.classList.add('section-complete');
        } else {
            indicator.classList.add('bg-gray-500');
            indicator.classList.remove('bg-green-500');
            container.classList.remove('section-complete');
        }
    }
    
    updateJournalProgress(date, tradeIndex) {
        const journalData = this.currentTradesByDate[date][tradeIndex].journalData;
        const total = 7;
        const completed = ['setupType', 'positionStrength', 'eventType', 'positionSize', 'initialStop', 'addCriteria', 'profitCriteria']
            .filter(field => journalData[field]).length;
        const percentage = Math.round((completed / total) * 100);
        
        // Update circular progress
        const progressCircle = document.getElementById(`progress-circle-${date}-${tradeIndex}`);
        const progressText = document.getElementById(`progress-percentage-${date}-${tradeIndex}`);
        
        if (progressCircle && progressText) {
            const circumference = 2 * Math.PI * 45; // radius = 45
            const offset = circumference - (percentage / 100) * circumference;
            
            progressText.textContent = percentage + '%';
            progressCircle.style.strokeDasharray = `${(percentage / 100) * circumference} ${circumference}`;
            
            if (percentage === 100) {
                progressText.classList.add('text-green-400');
                progressText.classList.remove('text-blue-400');
                progressCircle.style.stroke = '#10b981';
            } else {
                progressText.classList.add('text-blue-400');
                progressText.classList.remove('text-green-400');
                progressCircle.style.stroke = '#3b82f6';
            }
        }
        
        // Update status text and save button
        const statusText = document.getElementById(`status-text-${date}-${tradeIndex}`);
        const saveBtn = document.getElementById(`save-btn-${date}-${tradeIndex}`);
        
        if (statusText && saveBtn) {
            if (percentage === 100) {
                statusText.textContent = '🎉 All sections complete! Ready to save.';
                statusText.classList.add('text-green-400');
                statusText.classList.remove('text-gray-400');
                saveBtn.disabled = false;
                saveBtn.classList.remove('bg-blue-600', 'hover:bg-blue-700');
                saveBtn.classList.add('bg-green-600', 'hover:bg-green-700');
            } else {
                statusText.textContent = `Complete ${7 - completed} more sections to save your journal`;
                statusText.classList.add('text-gray-400');
                statusText.classList.remove('text-green-400');
                saveBtn.disabled = true;
                saveBtn.classList.add('bg-blue-600', 'hover:bg-blue-700');
                saveBtn.classList.remove('bg-green-600', 'hover:bg-green-700');
            }
        }
    }
    
    clearJournalSelections(date, tradeIndex) {
        console.log('🗑️ Clearing all journal selections');
        
        if (!this.currentTradesByDate[date] || !this.currentTradesByDate[date][tradeIndex]) return;
        
        // Clear data
        this.currentTradesByDate[date][tradeIndex].journalData = {};
        
        // Reset all options
        document.querySelectorAll(`[id*="${date}-${tradeIndex}"] .option-item`).forEach(item => {
            item.classList.remove('selected');
            item.style.borderLeftColor = '#4b5563';
        });
        
        // Reset all indicators
        ['setupType', 'positionStrength', 'eventType', 'positionSize', 'initialStop', 'addCriteria', 'profitCriteria'].forEach(section => {
            this.updateJournalIndicator(section, date, tradeIndex);
        });
        
        this.updateJournalProgress(date, tradeIndex);
        this.autoSaveTradeData(date, tradeIndex);
    }
    updateSetupType(date, tradeIndex, value) {
        console.log('🎯 Setup Type selected:', value);
        if (!this.currentTradesByDate[date] || !this.currentTradesByDate[date][tradeIndex]) return;
        
        this.currentTradesByDate[date][tradeIndex].journalData.setupType = value;
        this.autoSaveTradeData(date, tradeIndex);
        this.updateProgress(date, tradeIndex);
    }

    updatePositionStrength(date, tradeIndex, value) {
        console.log('💪 Position Strength selected:', value);
        if (!this.currentTradesByDate[date] || !this.currentTradesByDate[date][tradeIndex]) return;
        
        this.currentTradesByDate[date][tradeIndex].journalData.positionStrength = value;
        this.autoSaveTradeData(date, tradeIndex);
        this.updateProgress(date, tradeIndex);
        
        // Update radio button styling
        this.updateRadioSelection(`position-strength-${date}-${tradeIndex}`, value);
    }

    updateEventType(date, tradeIndex, value) {
        console.log('⚡ Event Type selected:', value);
        if (!this.currentTradesByDate[date] || !this.currentTradesByDate[date][tradeIndex]) return;
        
        this.currentTradesByDate[date][tradeIndex].journalData.eventType = value;
        this.autoSaveTradeData(date, tradeIndex);
        this.updateProgress(date, tradeIndex);
        
        // Update radio button styling
        this.updateRadioSelection(`event-type-${date}-${tradeIndex}`, value, 'event-type');
    }

    updatePositionSize(date, tradeIndex, value) {
        console.log('📏 Position Size selected:', value);
        if (!this.currentTradesByDate[date] || !this.currentTradesByDate[date][tradeIndex]) return;
        
        this.currentTradesByDate[date][tradeIndex].journalData.positionSize = value;
        this.autoSaveTradeData(date, tradeIndex);
        this.updateProgress(date, tradeIndex);
        
        // Update radio button styling
        this.updateRadioSelection(`position-size-${date}-${tradeIndex}`, value, 'position-size');
    }

    updateInitialStop(date, tradeIndex, value) {
        console.log('🛑 Initial Stop selected:', value);
        if (!this.currentTradesByDate[date] || !this.currentTradesByDate[date][tradeIndex]) return;
        
        this.currentTradesByDate[date][tradeIndex].journalData.initialStop = value;
        this.autoSaveTradeData(date, tradeIndex);
        this.updateProgress(date, tradeIndex);
        
        // Update radio button styling
        this.updateRadioSelection(`initial-stop-${date}-${tradeIndex}`, value, 'initial-stop');
    }

    updateAddCriteria(date, tradeIndex, value) {
        console.log('➕ Add Criteria selected:', value);
        if (!this.currentTradesByDate[date] || !this.currentTradesByDate[date][tradeIndex]) return;
        
        this.currentTradesByDate[date][tradeIndex].journalData.addCriteria = value;
        this.autoSaveTradeData(date, tradeIndex);
        this.updateProgress(date, tradeIndex);
        
        // Update radio button styling
        this.updateRadioSelection(`add-criteria-${date}-${tradeIndex}`, value, 'add-criteria');
    }

    updateProfitCriteria(date, tradeIndex, value) {
        console.log('🎯 Profit Criteria selected:', value);
        if (!this.currentTradesByDate[date] || !this.currentTradesByDate[date][tradeIndex]) return;
        
        this.currentTradesByDate[date][tradeIndex].journalData.profitCriteria = value;
        this.autoSaveTradeData(date, tradeIndex);
        this.updateProgress(date, tradeIndex);
        
        // Update radio button styling
        this.updateRadioSelection(`profit-criteria-${date}-${tradeIndex}`, value);
    }

    updateStopAdjustments(date, tradeIndex, value) {
        console.log('🔄 Stop Adjustments selected:', value);
        if (!this.currentTradesByDate[date] || !this.currentTradesByDate[date][tradeIndex]) return;
        
        this.currentTradesByDate[date][tradeIndex].journalData.stopAdjustments = value;
        this.autoSaveTradeData(date, tradeIndex);
        this.updateProgress(date, tradeIndex);
        
        // Update radio button styling
        this.updateRadioSelection(`stop-adjustments-${date}-${tradeIndex}`, value, 'stop-adjustments');
    }

    updateAdditionalNotes(date, tradeIndex, value) {
        console.log('📝 Additional Notes updated');
        if (!this.currentTradesByDate[date] || !this.currentTradesByDate[date][tradeIndex]) return;
        
        this.currentTradesByDate[date][tradeIndex].journalData.additionalNotes = value;
        this.autoSaveTradeData(date, tradeIndex);
        // Note: Additional Notes don't affect progress since they're optional
    }

    // Helper function to update radio button visual selection
    updateRadioSelection(groupName, selectedValue, cssClass = '') {
        // Find all radio buttons in this group
        const radioButtons = document.querySelectorAll(`input[name="${groupName}"]`);
        
        radioButtons.forEach(radio => {
            const label = radio.closest('.radio-option');
            if (label) {
                // Remove selected class from all
                label.classList.remove('selected');
                if (cssClass) {
                    label.classList.remove(cssClass);
                }
                
                // Add selected class to the chosen one
                if (radio.value === selectedValue) {
                    label.classList.add('selected');
                    if (cssClass) {
                        label.classList.add(cssClass);
                    }
                }
            }
        });
    }
    refreshAllButtonStates(date, tradeIndex) {
        console.log('🔄 Refreshing ALL button states for trade:', { date, tradeIndex });
        
        if (!this.currentTradesByDate[date] || !this.currentTradesByDate[date][tradeIndex]) {
            console.error('❌ Trade not found for button refresh');
            return;
        }
        
        const journalData = this.currentTradesByDate[date][tradeIndex].journalData || {};
        console.log('📊 Current journal data:', journalData);
        
        // Refresh all button types (now all single-select)
        this.updateButtonStyles(date, tradeIndex, 'eventType', journalData.eventType);
        this.updateButtonStyles(date, tradeIndex, 'positionStrength', journalData.positionStrength);
        this.updateButtonStyles(date, tradeIndex, 'positionSize', journalData.positionSize);
        this.updateButtonStyles(date, tradeIndex, 'initialStop', journalData.initialStop);
        this.updateButtonStyles(date, tradeIndex, 'addCriteria', journalData.addCriteria);
        this.updateButtonStyles(date, tradeIndex, 'profitCriteria', journalData.profitCriteria);
        this.updateButtonStyles(date, tradeIndex, 'stopAdjustments', journalData.stopAdjustments);
        
        console.log('✅ All button states refreshed');
    }

    // Helper function to update button visual states directly
    updateButtonStyles(date, tradeIndex, buttonType, selectedValue, selectedValues = null) {
        console.log('🎨 Updating button styles:', { buttonType, selectedValue, selectedValues });
        
        // Debug: Log all available containers
        console.log('🔍 DEBUG: Looking for trade containers...');
        console.log('🔍 DEBUG: Available elements with data-trade:', document.querySelectorAll('[data-trade]').length);
        console.log('🔍 DEBUG: Available elements with data-date:', document.querySelectorAll('[data-date]').length);
        console.log('🔍 DEBUG: Available trade-details-container:', document.querySelectorAll('.trade-details-container').length);
        
        // FIXED: Prioritize the main content area over sidebar elements
        // First try to find the main journal form container
        let tradeContainer = document.querySelector('#main-content .trade-details-container');
        console.log('🔍 DEBUG: Container 1 (main-content trade-details):', tradeContainer ? 'FOUND' : 'NOT FOUND');
        
        if (!tradeContainer) {
            // Try any trade-details-container
            tradeContainer = document.querySelector('.trade-details-container');
            console.log('🔍 DEBUG: Container 2 (any trade-details):', tradeContainer ? 'FOUND' : 'NOT FOUND');
        }
        
        if (!tradeContainer) {
            // Try main content area
            tradeContainer = document.querySelector('#main-content');
            console.log('🔍 DEBUG: Container 3 (main-content):', tradeContainer ? 'FOUND' : 'NOT FOUND');
        }
        
        if (!tradeContainer) {
            // Only as last resort, try data attributes (but avoid sidebar elements)
            const candidates = document.querySelectorAll(`[data-date="${date}"][data-index="${tradeIndex}"]`);
            for (const candidate of candidates) {
                // Skip sidebar elements - look for elements that contain journal buttons
                if (candidate.querySelector('button[onclick*="selectPositionStrength"]')) {
                    tradeContainer = candidate;
                    console.log('🔍 DEBUG: Container 4 (data attributes with buttons):', 'FOUND');
                    break;
                }
            }
            if (!tradeContainer) {
                console.log('🔍 DEBUG: Container 4 (data attributes with buttons):', 'NOT FOUND');
            }
        }
        
        if (!tradeContainer) {
            console.warn('⚠️ Trade container not found, using document as fallback');
            tradeContainer = document;
        }
        
        // Debug: Show what container we're using
        console.log('🔍 DEBUG: Using container:', tradeContainer === document ? 'DOCUMENT' : tradeContainer.tagName);
        
        // Find all buttons of this type within the container
        let buttons = [];
        let isMultiSelect = false;
        let selector = '';

        // Find buttons based on type with more flexible selectors
        switch (buttonType) {
            case 'setupType':
                selector = `button[onclick*="app.selectSetupType"]`;
                buttons = tradeContainer.querySelectorAll(selector);
                break;
            case 'eventType':
                selector = `button[onclick*="app.selectEventType"]`;
                buttons = tradeContainer.querySelectorAll(selector);
                break;
            case 'positionStrength':
                selector = `button[onclick*="app.selectPositionStrength"]`;
                buttons = tradeContainer.querySelectorAll(selector);
                break;
            case 'positionSize':
                selector = `button[onclick*="app.selectPositionSize"]`;
                buttons = tradeContainer.querySelectorAll(selector);
                break;
            case 'initialStop':
                selector = `button[onclick*="app.selectInitialStop"]`;
                buttons = tradeContainer.querySelectorAll(selector);
                break;
            case 'addCriteria':
                selector = `button[onclick*="app.selectAddCriteria"]`;
                buttons = tradeContainer.querySelectorAll(selector);
                isMultiSelect = true;
                break;
            case 'profitCriteria':
                selector = `button[onclick*="app.selectProfitCriteria"]`;
                buttons = tradeContainer.querySelectorAll(selector);
                isMultiSelect = true;
                break;
            case 'stopAdjustments':
                selector = `button[onclick*="app.selectStopAdjustment"]`;
                buttons = tradeContainer.querySelectorAll(selector);
                isMultiSelect = true;
                break;
        }

        console.log(`🔍 DEBUG: Selector used: "${selector}"`);
        console.log(`🔍 Found ${buttons.length} buttons for ${buttonType}`);
        
        // Debug: Let's see what buttons actually exist
        const allButtons = tradeContainer.querySelectorAll('button');
        console.log(`🔍 DEBUG: Total buttons in container: ${allButtons.length}`);
        
        // Show first few button onclick attributes for debugging
        for (let i = 0; i < Math.min(5, allButtons.length); i++) {
            const btn = allButtons[i];
            console.log(`🔍 DEBUG: Button ${i}: onclick="${btn.getAttribute('onclick')}" text="${btn.textContent.trim().substring(0, 20)}..."`);
        }

        if (buttons.length === 0) {
            console.warn('⚠️ No buttons found for', buttonType);
            
            // Additional debugging - try to find ANY buttons with similar onclick patterns
            const similarButtons = tradeContainer.querySelectorAll(`button[onclick*="${buttonType}"]`);
            console.log(`🔍 DEBUG: Buttons with "${buttonType}" in onclick:`, similarButtons.length);
            
            const appButtons = tradeContainer.querySelectorAll(`button[onclick*="app."]`);
            console.log(`🔍 DEBUG: Buttons with "app." in onclick:`, appButtons.length);
            
            return;
        }

        // Helper function to extract value from onclick attribute
        function getButtonValue(button) {
            const onclick = button.getAttribute('onclick');
            if (!onclick) return null;
            
            // Extract the last parameter from the onclick function call
            // e.g., "app.selectPositionStrength('2025-07-29', 0, '+++')" -> "+++"
            // Find all quoted strings and take the last one
            const matches = onclick.match(/['"]([^'"]*)['"]/g);
            if (matches && matches.length > 0) {
                const lastMatch = matches[matches.length - 1];
                // Remove the quotes from the last match
                return lastMatch.slice(1, -1);
            }
            return null;
        }

        // Reset all buttons to unselected state first
        buttons.forEach(button => {
            button.classList.remove('bg-blue-600', 'border-blue-400', 'text-white', 'shadow-lg', 'transform', 'scale-105');
            button.classList.remove('bg-green-600', 'border-green-400');
            button.classList.remove('bg-purple-600', 'border-purple-400');
            button.classList.remove('bg-orange-600', 'border-orange-400');
            button.classList.remove('bg-red-600', 'border-red-400');
            button.classList.remove('bg-yellow-600', 'border-yellow-400');
            button.classList.add('bg-gray-600', 'border-gray-500', 'text-gray-300', 'hover:bg-gray-500', 'hover:border-gray-400');
        });

        if (isMultiSelect && selectedValues) {
            // Multi-select: highlight all selected values
            buttons.forEach(button => {
                const buttonValue = getButtonValue(button);
                if (selectedValues.includes(buttonValue)) {
                    button.classList.remove('bg-gray-600', 'border-gray-500', 'text-gray-300', 'hover:bg-gray-500', 'hover:border-gray-400');
                    
                    // Use different colors for different button types
                    if (buttonType === 'addCriteria') {
                        button.classList.add('bg-green-600', 'border-green-400', 'text-white', 'shadow-lg', 'transform', 'scale-105');
                    } else if (buttonType === 'profitCriteria') {
                        button.classList.add('bg-blue-600', 'border-blue-400', 'text-white', 'shadow-lg', 'transform', 'scale-105');
                    } else if (buttonType === 'stopAdjustments') {
                        button.classList.add('bg-yellow-600', 'border-yellow-400', 'text-white', 'shadow-lg', 'transform', 'scale-105');
                    } else {
                        button.classList.add('bg-blue-600', 'border-blue-400', 'text-white', 'shadow-lg', 'transform', 'scale-105');
                    }
                }
            });
        } else if (selectedValue) {
            // Single select: highlight only the selected value
            buttons.forEach(button => {
                const buttonValue = getButtonValue(button);
                console.log(`🔍 Comparing button value "${buttonValue}" with selected "${selectedValue}"`);
                
                if (buttonValue === selectedValue) {
                    button.classList.remove('bg-gray-600', 'border-gray-500', 'text-gray-300', 'hover:bg-gray-500', 'hover:border-gray-400');
                    
                    // Use different colors for different button types
                    if (buttonType === 'positionStrength') {
                        button.classList.add('bg-blue-600', 'border-blue-400', 'text-white', 'shadow-lg', 'transform', 'scale-105');
                    } else if (buttonType === 'eventType') {
                        button.classList.add('bg-purple-600', 'border-purple-400', 'text-white', 'shadow-lg', 'transform', 'scale-105');
                    } else if (buttonType === 'positionSize') {
                        button.classList.add('bg-orange-600', 'border-orange-400', 'text-white', 'shadow-lg', 'transform', 'scale-105');
                    } else if (buttonType === 'initialStop') {
                        button.classList.add('bg-red-600', 'border-red-400', 'text-white', 'shadow-lg', 'transform', 'scale-105');
                    } else {
                        button.classList.add('bg-blue-600', 'border-blue-400', 'text-white', 'shadow-lg', 'transform', 'scale-105');
                    }
                    
                    console.log(`✅ Highlighted button with value "${buttonValue}"`);
                }
            });
        }

        console.log('✅ Button styles updated successfully');
    }
    // New dynamic journaling functions
    selectEventType(date, tradeIndex, eventType) {
        console.log('🔥 selectEventType called:', { date, tradeIndex, eventType });
        
        if (!this.currentTradesByDate[date] || !this.currentTradesByDate[date][tradeIndex]) {
            console.error('❌ Trade not found:', { date, tradeIndex });
            return;
        }
        
        // Update the data
        this.currentTradesByDate[date][tradeIndex].journalData.eventType = eventType;
        console.log('✅ Data updated:', this.currentTradesByDate[date][tradeIndex].journalData.eventType);
        
        // GROK 4 FIX: Add explicit highlighting logic with multiple selectors
        console.log('🎨 Applying direct button highlighting for:', eventType);
        
        // Try multiple selectors to find the buttons
        let buttons = document.querySelectorAll(`button[onclick*="selectEventType"]`);
        if (buttons.length === 0) {
            buttons = document.querySelectorAll('button');
            buttons = Array.from(buttons).filter(btn => btn.textContent.trim() === eventType);
        }
        
        console.log(`🔍 Found ${buttons.length} buttons to style`);
        
        // Reset all event type buttons
        document.querySelectorAll(`button[onclick*="selectEventType"]`).forEach(btn => {
            btn.classList.remove('bg-blue-600', 'border-blue-500', 'text-white');
            btn.classList.add('bg-gray-600', 'border-gray-500', 'text-gray-300');
        });
        
        // Highlight the selected button
        buttons.forEach(btn => {
            if (btn.textContent.trim() === eventType) {
                btn.classList.remove('bg-gray-600', 'border-gray-500', 'text-gray-300');
                btn.classList.add('bg-blue-600', 'border-blue-500', 'text-white');
                btn.style.backgroundColor = '#2563eb';
                btn.style.borderColor = '#2563eb';
                btn.style.color = 'white';
                console.log('✅ Highlighted button with inline styles:', eventType);
            }
        });
        
        // Save the data
        this.autoSaveTradeData(date, tradeIndex);
        
        // Update button styles directly
        console.log('🎨 Updating button styles...');
        this.updateButtonStyles(date, tradeIndex, 'eventType', eventType);
        
        // Update progress
        this.updateProgress(date, tradeIndex);
        console.log('✅ Event type selection complete');
    }

    selectInitialStop(date, tradeIndex, stopType) {
        console.log('🔥 selectInitialStop called:', { date, tradeIndex, stopType });
        
        if (!this.currentTradesByDate[date] || !this.currentTradesByDate[date][tradeIndex]) {
            console.error('❌ Trade not found:', { date, tradeIndex });
            return;
        }
        
        // Ensure journalData exists
        if (!this.currentTradesByDate[date][tradeIndex].journalData) {
            this.currentTradesByDate[date][tradeIndex].journalData = {};
        }
        
        this.currentTradesByDate[date][tradeIndex].journalData.initialStop = stopType;
        console.log('✅ Data updated:', this.currentTradesByDate[date][tradeIndex].journalData.initialStop);
        
        this.autoSaveTradeData(date, tradeIndex);
        
        // Update button styles directly
        console.log('🎨 Updating button styles...');
        this.updateButtonStyles(date, tradeIndex, 'initialStop', stopType);
        
        // Update progress
        this.updateProgress(date, tradeIndex);
        console.log('✅ Initial stop selection complete');
    }

    // Convert selectAddCriteria to single-select selectAddCriteria
    selectAddCriteria(date, tradeIndex, criteria) {
        console.log('🔥 selectAddCriteria called:', { date, tradeIndex, criteria });
        
        if (!this.currentTradesByDate[date] || !this.currentTradesByDate[date][tradeIndex]) {
            console.error('❌ Trade not found:', { date, tradeIndex });
            return;
        }
        
        // Single select - replace the value
        this.currentTradesByDate[date][tradeIndex].journalData.addCriteria = criteria;
        console.log('✅ Selected add criteria:', criteria);
        
        this.autoSaveTradeData(date, tradeIndex);
        
        // Update button styles directly
        console.log('🎨 Updating button styles...');
        this.updateButtonStyles(date, tradeIndex, 'addCriteria', criteria);
        
        // Update progress
        this.updateProgress(date, tradeIndex);
        console.log('✅ Add criteria selection complete');
    }

    // Convert selectProfitCriteria to single-select selectProfitCriteria
    selectProfitCriteria(date, tradeIndex, criteria) {
        console.log('🔥 selectProfitCriteria called:', { date, tradeIndex, criteria });
        
        if (!this.currentTradesByDate[date] || !this.currentTradesByDate[date][tradeIndex]) {
            console.error('❌ Trade not found:', { date, tradeIndex });
            return;
        }
        
        // Single select - replace the value
        this.currentTradesByDate[date][tradeIndex].journalData.profitCriteria = criteria;
        console.log('✅ Selected profit criteria:', criteria);
        
        this.autoSaveTradeData(date, tradeIndex);
        
        // Update button styles directly
        console.log('🎨 Updating button styles...');
        this.updateButtonStyles(date, tradeIndex, 'profitCriteria', criteria);
        
        // Update progress
        this.updateProgress(date, tradeIndex);
        console.log('✅ Profit criteria selection complete');
    }

    // Convert selectStopAdjustment to single-select selectStopAdjustment
    selectStopAdjustment(date, tradeIndex, adjustment) {
        console.log('🔥 selectStopAdjustment called:', { date, tradeIndex, adjustment });
        
        if (!this.currentTradesByDate[date] || !this.currentTradesByDate[date][tradeIndex]) {
            console.error('❌ Trade not found:', { date, tradeIndex });
            return;
        }
        
        // Single select - replace the value
        this.currentTradesByDate[date][tradeIndex].journalData.stopAdjustments = adjustment;
        console.log('✅ Selected stop adjustment:', adjustment);
        
        this.autoSaveTradeData(date, tradeIndex);
        
        // Update button styles directly
        console.log('🎨 Updating button styles...');
        this.updateButtonStyles(date, tradeIndex, 'stopAdjustments', adjustment);
        
        // Update progress
        this.updateProgress(date, tradeIndex);
        console.log('✅ Stop adjustment selection complete');
    }

    // Psychology Tracking Functions
    updateTradingEnvironment(date, tradeIndex, field, value) {
        console.log('📍 Trading Environment updated:', field, value);
        if (!this.currentTradesByDate[date] || !this.currentTradesByDate[date][tradeIndex]) return;
        
        const trade = this.currentTradesByDate[date][tradeIndex];
        if (!trade.journalData) trade.journalData = {};
        
        switch(field) {
            case 'location':
                trade.journalData.tradingLocation = value;
                break;
            case 'distractions':
                trade.journalData.tradingDistractions = value;
                break;
            case 'pressure':
                trade.journalData.tradingPressure = value;
                break;
        }
        
        this.autoSaveTradeData(date, tradeIndex);
        this.updateProgress(date, tradeIndex);
    }

    updateMentalState(date, tradeIndex, field, value) {
        console.log('🧠 Mental State updated:', field, value);
        if (!this.currentTradesByDate[date] || !this.currentTradesByDate[date][tradeIndex]) return;
        
        const trade = this.currentTradesByDate[date][tradeIndex];
        if (!trade.journalData) trade.journalData = {};
        
        switch(field) {
            case 'preEmotion':
                trade.journalData.preTradeEmotion = value;
                break;
            case 'postEmotion':
                trade.journalData.postTradeEmotion = value;
                break;
        }
        
        this.autoSaveTradeData(date, tradeIndex);
        this.updateProgress(date, tradeIndex);
    }

    addMistake(date, tradeIndex, mistake) {
        if (!mistake || mistake.trim() === '') return;
        
        console.log('❌ Adding mistake:', mistake);
        if (!this.currentTradesByDate[date] || !this.currentTradesByDate[date][tradeIndex]) return;
        
        const trade = this.currentTradesByDate[date][tradeIndex];
        if (!trade.journalData) trade.journalData = {};
        if (!trade.journalData.mistakes) trade.journalData.mistakes = [];
        
        // Avoid duplicates
        if (!trade.journalData.mistakes.includes(mistake.trim())) {
            trade.journalData.mistakes.push(mistake.trim());
            this.refreshJournalingInterface();
            this.autoSaveTradeData(date, tradeIndex);
            this.updateProgress(date, tradeIndex);
        }
    }

    removeMistake(date, tradeIndex, mistake) {
        console.log('❌ Removing mistake:', mistake);
        if (!this.currentTradesByDate[date] || !this.currentTradesByDate[date][tradeIndex]) return;
        
        const trade = this.currentTradesByDate[date][tradeIndex];
        if (!trade.journalData || !trade.journalData.mistakes) return;
        
        trade.journalData.mistakes = trade.journalData.mistakes.filter(m => m !== mistake);
        this.refreshJournalingInterface();
        this.autoSaveTradeData(date, tradeIndex);
        this.updateProgress(date, tradeIndex);
    }

    addGoodPoint(date, tradeIndex, point) {
        if (!point || point.trim() === '') return;
        
        console.log('✅ Adding good point:', point);
        if (!this.currentTradesByDate[date] || !this.currentTradesByDate[date][tradeIndex]) return;
        
        const trade = this.currentTradesByDate[date][tradeIndex];
        if (!trade.journalData) trade.journalData = {};
        if (!trade.journalData.goodPoints) trade.journalData.goodPoints = [];
        
        // Avoid duplicates
        if (!trade.journalData.goodPoints.includes(point.trim())) {
            trade.journalData.goodPoints.push(point.trim());
            this.refreshJournalingInterface();
            this.autoSaveTradeData(date, tradeIndex);
            this.updateProgress(date, tradeIndex);
        }
    }

    removeGoodPoint(date, tradeIndex, point) {
        console.log('✅ Removing good point:', point);
        if (!this.currentTradesByDate[date] || !this.currentTradesByDate[date][tradeIndex]) return;
        
        const trade = this.currentTradesByDate[date][tradeIndex];
        if (!trade.journalData || !trade.journalData.goodPoints) return;
        
        trade.journalData.goodPoints = trade.journalData.goodPoints.filter(p => p !== point);
        this.refreshJournalingInterface();
        this.autoSaveTradeData(date, tradeIndex);
        this.updateProgress(date, tradeIndex);
    }

    refreshJournalingInterface() {
        // Placeholder function for now - will refresh the current tab content
        console.log('🔄 Refreshing journaling interface...');
        // In the future, this will re-render the current tab content
    }

    selectSetupType(date, tradeIndex, setupType) {
        console.log('🎯 Setup Type selected:', { date, tradeIndex, setupType });
        
        if (!this.currentTradesByDate[date] || !this.currentTradesByDate[date][tradeIndex]) {
            console.error('❌ Trade not found:', { date, tradeIndex });
            return;
        }
        
        // Ensure journalData exists
        if (!this.currentTradesByDate[date][tradeIndex].journalData) {
            this.currentTradesByDate[date][tradeIndex].journalData = {};
        }
        
        this.currentTradesByDate[date][tradeIndex].journalData.setupType = setupType;
        console.log('✅ Setup type updated:', setupType);
        
        this.autoSaveTradeData(date, tradeIndex);
        this.updateButtonStyles(date, tradeIndex, 'setupType', setupType);
        this.updateProgress(date, tradeIndex);
        
        console.log('✅ Setup type selection complete');
    }

    updateAddCriteria(date, tradeIndex, criteria) {
        console.log('➕ Add Criteria updated:', { date, tradeIndex, criteria });
        console.log('➕ BEFORE UPDATE - Current journalData:', this.currentTradesByDate[date][tradeIndex].journalData);
        
        if (!this.currentTradesByDate[date] || !this.currentTradesByDate[date][tradeIndex]) {
            console.error('❌ Trade not found:', { date, tradeIndex });
            return;
        }
        
        // Ensure journalData exists
        if (!this.currentTradesByDate[date][tradeIndex].journalData) {
            this.currentTradesByDate[date][tradeIndex].journalData = {};
        }
        
        this.currentTradesByDate[date][tradeIndex].journalData.addCriteria = criteria;
        console.log('➕ AFTER UPDATE - Updated journalData:', this.currentTradesByDate[date][tradeIndex].journalData);
        
        this.autoSaveTradeData(date, tradeIndex);
        this.updateProgress(date, tradeIndex);
    }

    updateProfitCriteria(date, tradeIndex, criteria) {
        console.log('🎯 Profit Criteria updated:', { date, tradeIndex, criteria });
        
        if (!this.currentTradesByDate[date] || !this.currentTradesByDate[date][tradeIndex]) {
            console.error('❌ Trade not found:', { date, tradeIndex });
            return;
        }
        
        // Ensure journalData exists
        if (!this.currentTradesByDate[date][tradeIndex].journalData) {
            this.currentTradesByDate[date][tradeIndex].journalData = {};
        }
        
        this.currentTradesByDate[date][tradeIndex].journalData.profitCriteria = criteria;
        this.autoSaveTradeData(date, tradeIndex);
        this.updateProgress(date, tradeIndex);
    }

    updateStopAdjustments(date, tradeIndex, adjustment) {
        console.log('🔄 Stop Adjustments updated:', { date, tradeIndex, adjustment });
        
        if (!this.currentTradesByDate[date] || !this.currentTradesByDate[date][tradeIndex]) {
            console.error('❌ Trade not found:', { date, tradeIndex });
            return;
        }
        
        // Ensure journalData exists
        if (!this.currentTradesByDate[date][tradeIndex].journalData) {
            this.currentTradesByDate[date][tradeIndex].journalData = {};
        }
        
        this.currentTradesByDate[date][tradeIndex].journalData.stopAdjustments = adjustment;
        this.autoSaveTradeData(date, tradeIndex);
        this.updateProgress(date, tradeIndex);
    }

    updateTradingEnvironment(date, tradeIndex, field, value) {
        console.log('📍 Trading Environment updated:', { date, tradeIndex, field, value });
        
        if (!this.currentTradesByDate[date] || !this.currentTradesByDate[date][tradeIndex]) {
            console.error('❌ Trade not found:', { date, tradeIndex });
            return;
        }
        
        // Ensure journalData exists
        if (!this.currentTradesByDate[date][tradeIndex].journalData) {
            this.currentTradesByDate[date][tradeIndex].journalData = {};
        }
        
        // Map field names to journalData properties
        const fieldMap = {
            'location': 'tradingLocation',
            'preEmotion': 'preTradeEmotion',
            'postEmotion': 'postTradeEmotion'
        };
        
        const journalField = fieldMap[field] || field;
        this.currentTradesByDate[date][tradeIndex].journalData[journalField] = value;
        
        this.autoSaveTradeData(date, tradeIndex);
        this.updateProgress(date, tradeIndex);
    }

    updateTradeRating(date, tradeIndex, rating) {
        console.log('⭐ Trade Rating updated:', { date, tradeIndex, rating });
        
        if (!this.currentTradesByDate[date] || !this.currentTradesByDate[date][tradeIndex]) {
            console.error('❌ Trade not found:', { date, tradeIndex });
            return;
        }
        
        // Ensure journalData exists
        if (!this.currentTradesByDate[date][tradeIndex].journalData) {
            this.currentTradesByDate[date][tradeIndex].journalData = {};
        }
        
        this.currentTradesByDate[date][tradeIndex].journalData.tradeRating = rating;
        this.autoSaveTradeData(date, tradeIndex);
        this.updateProgress(date, tradeIndex);
    }

    // Tab-based Journaling Functions
    switchJournalTab(date, tradeIndex, tabName) {
        console.log('🔄 Switching to tab:', tabName);
        
        if (!this.currentTradesByDate[date] || !this.currentTradesByDate[date][tradeIndex]) return;
        
        const trade = this.currentTradesByDate[date][tradeIndex];
        if (!trade.journalData) trade.journalData = {};
        
        // Set active tab
        trade.journalData.activeTab = tabName;
        
        // Update tab styles
        this.updateTabStyles(date, tradeIndex, tabName);
        
        // Render tab content
        const contentContainer = document.getElementById(`journal-content-${date}-${tradeIndex}`);
        if (contentContainer) {
            contentContainer.innerHTML = this.renderJournalTabContent(date, tradeIndex, tabName, trade.journalData);
        }
        
        // Update navigation buttons
        this.updateTabNavigation(date, tradeIndex, tabName);
        
        this.autoSaveTradeData(date, tradeIndex);
    }

    updateTabStyles(date, tradeIndex, activeTab) {
        const tabs = ['setup', 'strategy', 'psychology', 'reflection', 'final'];
        
        tabs.forEach(tab => {
            const tabElement = document.getElementById(`tab-${tab}-${date}-${tradeIndex}`);
            if (tabElement) {
                if (tab === activeTab) {
                    tabElement.className = 'journal-tab py-2 px-1 border-b-2 border-blue-500 text-blue-400 font-medium text-sm transition-colors';
                } else {
                    tabElement.className = 'journal-tab py-2 px-1 border-b-2 border-transparent text-gray-400 hover:text-gray-300 font-medium text-sm transition-colors';
                }
            }
        });
    }

    updateTabNavigation(date, tradeIndex, currentTab) {
        const tabs = ['setup', 'strategy', 'psychology', 'reflection', 'final'];
        const currentIndex = tabs.indexOf(currentTab);
        
        const prevBtn = document.getElementById(`prev-btn-${date}-${tradeIndex}`);
        const nextBtn = document.getElementById(`next-btn-${date}-${tradeIndex}`);
        const indicator = document.getElementById(`tab-indicator-${date}-${tradeIndex}`);
        
        if (prevBtn) {
            prevBtn.disabled = currentIndex === 0;
            if (currentIndex === 0) {
                prevBtn.classList.add('opacity-50', 'cursor-not-allowed');
            } else {
                prevBtn.classList.remove('opacity-50', 'cursor-not-allowed');
            }
        }
        
        if (nextBtn) {
            if (currentIndex === tabs.length - 1) {
                nextBtn.textContent = 'Complete ✓';
                nextBtn.className = 'px-4 py-2 bg-green-600 hover:bg-green-500 text-white rounded-lg transition-colors';
            } else {
                nextBtn.textContent = 'Next →';
                nextBtn.className = 'px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition-colors';
            }
        }
        
        if (indicator) {
            indicator.textContent = `Step ${currentIndex + 1} of ${tabs.length}`;
        }
    }

    previousJournalTab(date, tradeIndex) {
        const trade = this.currentTradesByDate[date][tradeIndex];
        const currentTab = trade.journalData?.activeTab || 'setup';
        const tabs = ['setup', 'strategy', 'psychology', 'reflection', 'final'];
        const currentIndex = tabs.indexOf(currentTab);
        
        if (currentIndex > 0) {
            this.switchJournalTab(date, tradeIndex, tabs[currentIndex - 1]);
        }
    }

    nextJournalTab(date, tradeIndex) {
        const trade = this.currentTradesByDate[date][tradeIndex];
        const currentTab = trade.journalData?.activeTab || 'setup';
        const tabs = ['setup', 'strategy', 'psychology', 'reflection', 'final'];
        const currentIndex = tabs.indexOf(currentTab);
        
        if (currentIndex < tabs.length - 1) {
            this.switchJournalTab(date, tradeIndex, tabs[currentIndex + 1]);
        } else {
            // Complete journaling
            this.saveTradeJournal(date, tradeIndex);
        }
    }

    getTabStatus(journalData, tabName) {
        const isComplete = this.isTabComplete(journalData, tabName);
        const isActive = journalData.activeTab === tabName || (!journalData.activeTab && tabName === 'setup');
        
        if (isActive) {
            return 'border-blue-500 text-blue-400';
        } else if (isComplete) {
            return 'border-transparent text-gray-300 hover:text-gray-200';
        } else {
            return 'border-transparent text-gray-500 hover:text-gray-400';
        }
    }

    isTabComplete(journalData, tabName) {
        switch(tabName) {
            case 'setup':
                return journalData.setupType && journalData.positionStrength && journalData.positionSize && journalData.initialStop && journalData.eventType;
            case 'strategy':
                return journalData.addCriteria && journalData.profitCriteria && journalData.stopAdjustments;
            case 'psychology':
                return journalData.tradingLocation && journalData.preTradeEmotion;
            case 'reflection':
                return (journalData.mistakes && journalData.mistakes.length > 0) || (journalData.goodPoints && journalData.goodPoints.length > 0);
            case 'final':
                return true; // Final tab is always considered complete
            default:
                return false;
        }
    }

    renderJournalTabContent(date, tradeIndex, tabName, journalData) {
        switch(tabName) {
            case 'setup':
                return this.renderSetupTab(date, tradeIndex, journalData);
            case 'strategy':
                return this.renderStrategyTab(date, tradeIndex, journalData);
            case 'psychology':
                return this.renderPsychologyTab(date, tradeIndex, journalData);
            case 'reflection':
                return this.renderReflectionTab(date, tradeIndex, journalData);
            case 'final':
                return this.renderFinalTab(date, tradeIndex, journalData);
            default:
                return '<div class="text-center text-gray-400">Invalid tab</div>';
        }
    }

    renderSetupTab(date, tradeIndex, journalData) {
        const setupTypes = this.state.settings.journalingConfig?.setupTypes || [
            { value: 'Elephant', label: '🐘 Elephant', description: 'Large breakout setup' },
            { value: 'Tail', label: '🦎 Tail', description: 'Pullback setup' },
            { value: '180', label: '🔄 180', description: 'Reversal setup' },
            { value: 'RBI', label: '📈 RBI', description: 'Relative strength' },
            { value: 'GBI', label: '📉 GBI', description: 'Relative weakness' },
            { value: 'Other', label: '🔧 Other', description: 'Custom setup' }
        ];

        const positionStrengths = [
            { value: '+', label: '+', description: 'Weak conviction' },
            { value: '++', label: '++', description: 'Average conviction' },
            { value: '+++', label: '+++', description: 'Good conviction' },
            { value: '++++', label: '++++', description: 'Strong conviction' },
            { value: '+++++', label: '+++++', description: 'Very strong conviction' }
        ];

        const positionSizes = [
            { value: 'XS', label: 'XS', description: 'Extra small position' },
            { value: 'S', label: 'S', description: 'Small position' },
            { value: 'M', label: 'M', description: 'Medium position' },
            { value: 'L', label: 'L', description: 'Large position' },
            { value: 'XL', label: 'XL', description: 'Extra large position' }
        ];

        const initialStops = [
            { value: 'Technical', label: 'Technical', description: 'Based on chart levels' },
            { value: 'ATR', label: 'ATR', description: 'Average True Range' },
            { value: 'Risk %', label: 'Risk %', description: 'Percentage of account' },
            { value: 'Event', label: 'Event', description: 'Event-based stop' },
            { value: 'Mental', label: 'Mental', description: 'Mental stop only' },
            { value: 'Other', label: 'Other', description: 'Custom stop method' }
        ];

        const eventTypes = [
            { value: 'Anticipate', label: 'Anticipate', description: 'Anticipating move' },
            { value: 'React', label: 'React', description: 'Reacting to move' },
            { value: 'Follow-through', label: 'Follow-through', description: 'Following momentum' },
            { value: 'Reversal', label: 'Reversal', description: 'Counter-trend' },
            { value: 'Breakout', label: 'Breakout', description: 'Breaking resistance/support' },
            { value: 'Other', label: 'Other', description: 'Custom event type' }
        ];

        return `
            <div class="space-y-6">
                <div class="text-center mb-6">
                    <h3 class="text-xl font-bold text-white mb-2">🎯 Trade Setup & Strategy</h3>
                    <p class="text-gray-400">Define the core elements of your trade setup</p>
                </div>

                
                <div class="bg-gray-700 rounded-lg p-4">
                    <div class="flex items-center mb-3">
                        <span class="text-lg">🎯</span>
                        <span class="ml-2 font-medium text-white">Setup Type</span>
                        ${journalData.setupType ? '<span class="ml-2 px-2 py-1 bg-green-600 text-green-100 text-xs rounded-full">✓</span>' : '<span class="ml-2 px-2 py-1 bg-red-600 text-red-100 text-xs rounded-full">Required</span>'}
                    </div>
                    <div class="grid grid-cols-2 md:grid-cols-3 gap-3">
                        ${setupTypes.map(setup => `
                            <button type="button" class="px-4 py-3 text-sm rounded-lg border-2 transition-all duration-200 font-medium ${
                                journalData.setupType === setup.value
                                    ? 'bg-blue-600 border-blue-400 text-white shadow-lg transform scale-105' 
                                    : 'bg-gray-600 border-gray-500 text-gray-300 hover:bg-gray-500 hover:border-gray-400'
                            }" 
                                    onclick="app.selectSetupType('${date}', ${tradeIndex}, '${setup.value}')"
                                    title="${setup.description}">
                                ${setup.label}
                            </button>
                        `).join('')}
                    </div>
                </div>

                
                <div class="bg-gray-700 rounded-lg p-4">
                    <div class="flex items-center mb-3">
                        <span class="text-lg">💪</span>
                        <span class="ml-2 font-medium text-white">Position Strength</span>
                        ${journalData.positionStrength ? '<span class="ml-2 px-2 py-1 bg-green-600 text-green-100 text-xs rounded-full">✓</span>' : '<span class="ml-2 px-2 py-1 bg-red-600 text-red-100 text-xs rounded-full">Required</span>'}
                    </div>
                    <div class="flex justify-center space-x-2">
                        ${positionStrengths.map(strength => `
                            <button type="button" class="px-4 py-3 text-lg rounded-lg border-2 transition-all duration-200 font-bold ${
                                journalData.positionStrength === strength.value
                                    ? 'bg-green-600 border-green-400 text-white shadow-lg transform scale-105' 
                                    : 'bg-gray-600 border-gray-500 text-gray-300 hover:bg-gray-500 hover:border-gray-400'
                            }" 
                                    onclick="app.selectPositionStrength('${date}', ${tradeIndex}, '${strength.value}')"
                                    title="${strength.description}">
                                ${strength.label}
                            </button>
                        `).join('')}
                    </div>
                </div>

                
                <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                    
                    <div class="bg-gray-700 rounded-lg p-4">
                        <div class="flex items-center mb-3">
                            <span class="text-lg">📏</span>
                            <span class="ml-2 font-medium text-white">Position Size</span>
                            ${journalData.positionSize ? '<span class="ml-2 px-2 py-1 bg-green-600 text-green-100 text-xs rounded-full">✓</span>' : '<span class="ml-2 px-2 py-1 bg-red-600 text-red-100 text-xs rounded-full">Required</span>'}
                        </div>
                        <div class="flex justify-center space-x-2">
                            ${positionSizes.map(size => `
                                <button type="button" class="px-3 py-2 text-sm rounded-lg border-2 transition-all duration-200 font-medium ${
                                    journalData.positionSize === size.value
                                        ? 'bg-orange-600 border-orange-400 text-white shadow-lg transform scale-105' 
                                        : 'bg-gray-600 border-gray-500 text-gray-300 hover:bg-gray-500 hover:border-gray-400'
                                }" 
                                        onclick="app.selectPositionSize('${date}', ${tradeIndex}, '${size.value}')"
                                        title="${size.description}">
                                    ${size.label}
                                </button>
                            `).join('')}
                        </div>
                    </div>

                    
                    <div class="bg-gray-700 rounded-lg p-4">
                        <div class="flex items-center mb-3">
                            <span class="text-lg">🛑</span>
                            <span class="ml-2 font-medium text-white">Initial Stop</span>
                            ${journalData.initialStop ? '<span class="ml-2 px-2 py-1 bg-green-600 text-green-100 text-xs rounded-full">✓</span>' : '<span class="ml-2 px-2 py-1 bg-red-600 text-red-100 text-xs rounded-full">Required</span>'}
                        </div>
                        <div class="grid grid-cols-2 gap-2">
                            ${initialStops.map(stop => `
                                <button type="button" class="px-3 py-2 text-sm rounded-lg border-2 transition-all duration-200 font-medium ${
                                    journalData.initialStop === stop.value
                                        ? 'bg-red-600 border-red-400 text-white shadow-lg transform scale-105' 
                                        : 'bg-gray-600 border-gray-500 text-gray-300 hover:bg-gray-500 hover:border-gray-400'
                                }" 
                                        onclick="app.selectInitialStop('${date}', ${tradeIndex}, '${stop.value}')"
                                        title="${stop.description}">
                                    ${stop.label}
                                </button>
                            `).join('')}
                        </div>
                    </div>
                </div>

                
                <div class="bg-gray-700 rounded-lg p-4">
                    <div class="flex items-center mb-3">
                        <span class="text-lg">⚡</span>
                        <span class="ml-2 font-medium text-white">Event Type</span>
                        ${journalData.eventType ? '<span class="ml-2 px-2 py-1 bg-green-600 text-green-100 text-xs rounded-full">✓</span>' : '<span class="ml-2 px-2 py-1 bg-red-600 text-red-100 text-xs rounded-full">Required</span>'}
                    </div>
                    <div class="grid grid-cols-2 md:grid-cols-3 gap-3">
                        ${eventTypes.map(event => `
                            <button type="button" class="px-4 py-3 text-sm rounded-lg border-2 transition-all duration-200 font-medium ${
                                journalData.eventType === event.value
                                    ? 'bg-purple-600 border-purple-400 text-white shadow-lg transform scale-105' 
                                    : 'bg-gray-600 border-gray-500 text-gray-300 hover:bg-gray-500 hover:border-gray-400'
                            }" 
                                    onclick="app.selectEventType('${date}', ${tradeIndex}, '${event.value}')"
                                    title="${event.description}">
                                ${event.label}
                            </button>
                        `).join('')}
                    </div>
                </div>
            </div>
        `;
    }

    // Screenshot upload functionality
    handleScreenshotUpload(date, tradeIndex, input) {
        console.log('🔥🔥🔥 SCREENSHOT UPLOAD DEBUG START 🔥🔥🔥');
        console.log('📸 Screenshot upload started:', { date, tradeIndex, fileCount: input.files.length });
        console.log('📸 Input element:', input);
        console.log('📸 Input ID:', input.id);
        
        const file = input.files[0];
        if (!file) {
            console.log('❌ No file selected');
            return;
        }

        console.log('📸 File details:', { 
            name: file.name, 
            size: file.size, 
            type: file.type,
            lastModified: file.lastModified
        });

        // Validate file type
        if (!file.type.startsWith('image/')) {
            console.log('❌ Invalid file type:', file.type);
            alert('Please select a valid image file (JPG, PNG, GIF)');
            return;
        }

        // Validate file size (5MB max)
        if (file.size > 5 * 1024 * 1024) {
            console.log('❌ File too large:', file.size);
            alert('Image size must be less than 5MB');
            return;
        }

        console.log('✅ File validation passed, reading file...');

        // Check if trade exists BEFORE reading file
        console.log('🔍 Checking trade existence...');
        console.log('🔍 currentTradesByDate:', this.currentTradesByDate);
        console.log('🔍 Date exists:', !!this.currentTradesByDate[date]);
        console.log('🔍 Trade exists:', !!this.currentTradesByDate[date]?.[tradeIndex]);
        
        if (!this.currentTradesByDate[date] || !this.currentTradesByDate[date][tradeIndex]) {
            console.log('❌ Trade not found for screenshot save');
            alert('Error: Trade data not found. Please try again.');
            return;
        }

        const trade = this.currentTradesByDate[date][tradeIndex];
        console.log('✅ Trade found:', trade);
        console.log('🔍 Current journalData:', trade.journalData);

        // Create file reader
        const reader = new FileReader();
        
        reader.onload = (e) => {
            console.log('📸 File read complete!');
            console.log('📸 Data length:', e.target.result.length);
            console.log('📸 Data preview:', e.target.result.substring(0, 100) + '...');
            
            const imageData = e.target.result;
            
            // Ensure journalData exists
            if (!trade.journalData) {
                console.log('🔧 Creating journalData object');
                trade.journalData = {};
            }
            
            // Save screenshot
            trade.journalData.screenshot = imageData;
            console.log('✅ Screenshot saved to journalData');
            console.log('🔍 Updated journalData keys:', Object.keys(trade.journalData));
            
            // Find preview element
            const previewId = `screenshot-preview-${date}-${tradeIndex}`;
            console.log('🔍 Looking for preview element with ID:', previewId);
            
            const preview = document.getElementById(previewId);
            console.log('🔍 Preview element found:', !!preview);
            console.log('🔍 Preview element:', preview);
            
            if (preview) {
                console.log('🔍 Current preview innerHTML length:', preview.innerHTML.length);
                console.log('🔍 Current preview innerHTML:', preview.innerHTML);
                
                const newHTML = `
                    <div class="relative inline-block mt-3">
                        <img src="${imageData}" alt="Trade Screenshot" class="max-w-full h-32 rounded border border-gray-600">
                        <button onclick="app.removeScreenshot('${date}', ${tradeIndex})" 
                                class="absolute -top-2 -right-2 bg-red-600 text-white rounded-full w-6 h-6 flex items-center justify-center text-xs hover:bg-red-500">
                            ×
                        </button>
                    </div>
                `;
                
                console.log('🔧 Setting new HTML...');
                preview.innerHTML = newHTML;
                console.log('✅ Preview HTML updated');
                console.log('🔍 New preview innerHTML length:', preview.innerHTML.length);
                
                // Double-check the update worked
                setTimeout(() => {
                    const checkPreview = document.getElementById(previewId);
                    console.log('🔍 VERIFICATION - Preview element still exists:', !!checkPreview);
                    if (checkPreview) {
                        console.log('🔍 VERIFICATION - Preview innerHTML length:', checkPreview.innerHTML.length);
                        console.log('🔍 VERIFICATION - Has image tag:', checkPreview.innerHTML.includes('<img'));
                    }
                }, 100);
                
            } else {
                console.log('❌ Preview element not found!');
                console.log('🔍 Available elements with screenshot-preview:');
                const allPreviews = document.querySelectorAll('[id*="screenshot-preview"]');
                allPreviews.forEach((el, i) => {
                    console.log(`🔍 Preview ${i}:`, el.id, el);
                });
                
                console.log('🔍 All elements in trade details panel:');
                const tradePanel = document.getElementById('trade-details-panel');
                if (tradePanel) {
                    const allElements = tradePanel.querySelectorAll('*[id]');
                    allElements.forEach((el, i) => {
                        if (el.id.includes('screenshot')) {
                            console.log(`🔍 Screenshot element ${i}:`, el.id, el);
                        }
                    });
                }
            }
            
            // Auto-save the data
            console.log('💾 Auto-saving trade data...');
            this.autoSaveTradeData(date, tradeIndex);
            
            console.log('🎉 Screenshot upload complete!');
            console.log('🔥🔥🔥 SCREENSHOT UPLOAD DEBUG END 🔥🔥🔥');
        };
        
        reader.onerror = (error) => {
            console.log('❌ File read error:', error);
            alert('Error reading file. Please try again.');
        };
        
        console.log('📖 Starting file read...');
        reader.readAsDataURL(file);
    }

    removeScreenshot(date, tradeIndex) {
        console.log('🗑️ Removing screenshot:', { date, tradeIndex });
        
        if (!this.currentTradesByDate[date] || !this.currentTradesByDate[date][tradeIndex]) {
            console.log('❌ Trade not found for screenshot removal');
            return;
        }
        
        // Remove from journal data
        if (this.currentTradesByDate[date][tradeIndex].journalData) {
            delete this.currentTradesByDate[date][tradeIndex].journalData.screenshot;
            console.log('✅ Screenshot removed from journalData');
        }
        
        // Update UI - clear the preview
        const preview = document.getElementById(`screenshot-preview-${date}-${tradeIndex}`);
        if (preview) {
            preview.innerHTML = '';
            console.log('✅ Screenshot preview cleared');
        }
        
        // Reset the file input
        const fileInput = document.getElementById(`screenshot-upload-${date}-${tradeIndex}`);
        if (fileInput) {
            fileInput.value = '';
            console.log('✅ File input reset');
        }
        
        // Auto-save the changes
        this.autoSaveTradeData(date, tradeIndex);
        
        console.log('🎉 Screenshot removal complete!');
    }

    removeScreenshot(date, tradeIndex) {
        if (!this.currentTradesByDate[date] || !this.currentTradesByDate[date][tradeIndex]) return;
        
        // Remove from journal data
        delete this.currentTradesByDate[date][tradeIndex].journalData.screenshot;
        this.autoSaveTradeData(date, tradeIndex);
        
        // Update UI
        const preview = document.getElementById(`screenshot-preview-${date}-${tradeIndex}`);
        const input = document.getElementById(`screenshot-upload-${date}-${tradeIndex}`);
        
        if (preview) preview.classList.add('hidden');
        if (input) input.value = '';
        
        uiComponents.showToast('Screenshot removed', 'success');
        
        // Refresh the interface to update the status indicator
        this.updateProgress(date, tradeIndex);
    }

    setTradeRating(date, tradeIndex, rating) {
        if (!this.currentTradesByDate[date] || !this.currentTradesByDate[date][tradeIndex]) return;
        
        this.currentTradesByDate[date][tradeIndex].journalData.rating = rating;
        this.autoSaveTradeData(date, tradeIndex);
        
        // Update UI
        this.updateProgress(date, tradeIndex);
    }

    selectPositionStrength(date, tradeIndex, strength) {
        console.log('🔥 selectPositionStrength called:', { date, tradeIndex, strength });
        
        if (!this.currentTradesByDate[date] || !this.currentTradesByDate[date][tradeIndex]) {
            console.error('❌ Trade not found:', { date, tradeIndex });
            return;
        }
        
        // Ensure journalData exists
        if (!this.currentTradesByDate[date][tradeIndex].journalData) {
            this.currentTradesByDate[date][tradeIndex].journalData = {};
        }
        
        // Update the data
        this.currentTradesByDate[date][tradeIndex].journalData.positionStrength = strength;
        console.log('✅ Data updated:', this.currentTradesByDate[date][tradeIndex].journalData.positionStrength);
        
        // Save the data
        this.autoSaveTradeData(date, tradeIndex);
        
        // Update button styles directly
        console.log('🎨 Updating button styles...');
        this.updateButtonStyles(date, tradeIndex, 'positionStrength', strength);
        
        // Update progress
        this.updateProgress(date, tradeIndex);
        console.log('✅ Position strength selection complete');
    }

    updateAddCriteria(date, tradeIndex) {
        const trade = this.currentTradesByDate[date][tradeIndex];
        if (!trade.journalData) trade.journalData = {};
        
        const config = this.state.settings.journalingConfig || {};
        const criteria = [];
        
        (config.addCriteria || []).forEach((criterion, index) => {
            const checkbox = document.getElementById(`add-criteria-${index}-${date}-${tradeIndex}`);
            if (checkbox && checkbox.checked) {
                criteria.push(criterion.value);
            }
        });
        
        trade.journalData.addCriteria = criteria;
        this.updateProgress(date, tradeIndex);
        this.updateStatusIndicators(date, tradeIndex);
        this.showAutoSaveStatus(date, tradeIndex);
    }

    updateProfitCriteria(date, tradeIndex) {
        const trade = this.currentTradesByDate[date][tradeIndex];
        if (!trade.journalData) trade.journalData = {};
        
        const config = this.state.settings.journalingConfig || {};
        const criteria = [];
        
        (config.profitCriteria || []).forEach((criterion, index) => {
            const checkbox = document.getElementById(`profit-criteria-${index}-${date}-${tradeIndex}`);
            if (checkbox && checkbox.checked) {
                criteria.push(criterion.value);
            }
        });
        
        trade.journalData.profitCriteria = criteria;
        this.updateProgress(date, tradeIndex);
        this.updateStatusIndicators(date, tradeIndex);
        this.showAutoSaveStatus(date, tradeIndex);
    }

    updateStopAdjustments(date, tradeIndex) {
        const trade = this.currentTradesByDate[date][tradeIndex];
        if (!trade.journalData) trade.journalData = {};
        
        const config = this.state.settings.journalingConfig || {};
        const adjustments = [];
        
        (config.stopAdjustments || []).forEach((adjustment, index) => {
            const checkbox = document.getElementById(`stop-adjustment-${index}-${date}-${tradeIndex}`);
            if (checkbox && checkbox.checked) {
                adjustments.push(adjustment.value);
            }
        });
        
        trade.journalData.stopAdjustments = adjustments;
        this.updateProgress(date, tradeIndex);
        this.updateStatusIndicators(date, tradeIndex);
        this.showAutoSaveStatus(date, tradeIndex);
    }

    showAutoSaveStatus(date, tradeIndex) {
        const statusElement = document.getElementById(`autosave-status-${date}-${tradeIndex}`);
        if (statusElement) {
            statusElement.textContent = 'Saving...';
            statusElement.className = 'text-yellow-400';
            
            setTimeout(() => {
                statusElement.textContent = 'Saved ✓';
                statusElement.className = 'text-green-400';
                
                setTimeout(() => {
                    statusElement.textContent = 'Changes saved automatically';
                    statusElement.className = 'text-gray-500';
                }, 1000);
            }, 500);
        }
        
        // Update sidebar visual indicator
        this.updateSidebarTradeStatus(date, tradeIndex);
    }

    async autoSaveTradeData(date, tradeIndex) {
        const trade = this.currentTradesByDate[date][tradeIndex];
        if (!trade) return;

        console.log('💾 AUTO-SAVE: Starting auto-save for trade:', { date, tradeIndex });

        // Ensure journalData exists
        if (!trade.journalData) trade.journalData = {};
        
        // Only collect data from form fields that actually exist (don't override existing data)
        const additionalNotes = document.getElementById(`additional-notes-${date}-${tradeIndex}`) && document.getElementById(`additional-notes-${date}-${tradeIndex}`).value || trade.journalData.additionalNotes || '';
        const plannedEntry = parseFloat(document.getElementById(`planned-entry-${date}-${tradeIndex}`) && document.getElementById(`planned-entry-${date}-${tradeIndex}`).value) || trade.journalData.plannedEntry || null;
        const plannedExit = parseFloat(document.getElementById(`planned-exit-${date}-${tradeIndex}`) && document.getElementById(`planned-exit-${date}-${tradeIndex}`).value) || trade.journalData.plannedExit || null;

        // Update only the fields that have form elements, preserve all other existing data
        trade.journalData = {
            ...trade.journalData,  // Keep all existing data
            additionalNotes,
            plannedEntry,
            plannedExit,
            lastUpdated: new Date().toISOString()
        };

        console.log('💾 AUTO-SAVE: Updated journal data:', trade.journalData);

        this.updateProgress(date, tradeIndex);
        this.updateStatusIndicators(date, tradeIndex);
        this.showAutoSaveStatus(date, tradeIndex);
        
        // Check if journal is complete and save to Firebase
        const progress = this.calculateJournalProgress(trade.journalData);
        console.log('💾 AUTO-SAVE: Journal progress:', progress + '%');
        
        if (progress === 100) {
            console.log('🎉 Journal complete! Saving to Firebase...');
            // COMPLETELY NEW APPROACH - Direct save bypassing firebase-service.js
            await this.saveJournalDirectly(trade, date, tradeIndex);
        } else {
            console.log('📝 Journal not complete yet, progress:', progress + '%');
        }
    }
    
    // OLD FUNCTION - DISABLED TO PREVENT DUPLICATE SAVES WITH UNWANTED FIELDS
    /*
    async saveCompletedJournalToFirebase(trade, date, tradeIndex) {
        try {
            console.log('💾 Saving completed journal to Firebase...');
            
            // Check authentication
            if (!firebaseService.auth && firebaseService.auth.currentUser) {
                console.log('🔐 User not authenticated, attempting anonymous sign-in...');
                const { signInAnonymously } = await import("https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js");
                await signInAnonymously(firebaseService.auth);
                console.log('✅ Anonymous authentication successful for save');
            }
            
            // Import Firestore functions directly
            const { collection, doc, setDoc } = await import("https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js");
            
            // Create a unique ID for the trade with fallbacks for undefined values
            const tradeDate = trade.date || trade.entryDate || 'unknown-date';
            const tradeSymbol = trade.symbol || 'unknown-symbol';
            const tradeTime = trade.time || trade.entryTime || new Date().toISOString().split('T')[1].split('.')[0];
            const tradeId = `${tradeDate}_${tradeSymbol}_${tradeTime}`.replace(/[^a-zA-Z0-9_-]/g, '_');
            
            console.log('🔍 Trade ID components:', { tradeDate, tradeSymbol, tradeTime, tradeId });
            
            // Prepare complete trade data for Firebase
            const completeTradeData = {
                // Basic trade data
                date: tradeDate,
                time: tradeTime,
                symbol: tradeSymbol,
                side: trade.side || 'UNKNOWN',
                quantity: parseFloat(trade.quantity) || 0,
                price: parseFloat(trade.price) || parseFloat(trade.entryPrice) || 0,
                pnl: parseFloat(trade.pnl) || parseFloat(trade.grossPL) || 0,
                
                // Journal data
                journalData: trade.journalData,
                
                // Completion info
                tradeId,
                completedAt: new Date().toISOString(),
                lastModified: new Date().toISOString(),
                journalProgress: 100,
                status: 'journaled',
                userId: firebaseService.auth && firebaseService.auth.currentUser && firebaseService.auth.currentUser.uid || 'anonymous'
            };
            
            console.log('💾 Saving trade data:', completeTradeData);
            
            // Save to Firestore
            const tradesRef = collection(firebaseService.db, 'journaled_trades');
            const tradeDoc = doc(tradesRef, tradeId);
            await setDoc(tradeDoc, completeTradeData);
            
            console.log('✅ Trade successfully saved to Firebase with ID:', tradeId);
            
            // Mark as saved in local data
            trade.firebaseId = tradeId;
            trade.savedToFirebase = true;
            
            // Show success notification
            uiComponents.showToast('📊 Journal completed and saved!', 'success');
            
            // Update calendar to reflect saved status
            if (document.getElementById('main-content').innerHTML.includes('Trading Calendar')) {
                this.renderDashboard();
            }
            
        } catch (error) {
            console.error('❌ Error saving completed journal:', error);
            uiComponents.showToast('⚠️ Journal complete but save failed. Will retry.', 'warning');
        }
    } */

    // COMPLETELY NEW DIRECT SAVE METHOD - BYPASSES FIREBASE-SERVICE.JS
    async saveJournalDirectly(trade, date, tradeIndex) {
        try {
            console.log('🚀 NEW DIRECT SAVE METHOD - ONLY YOUR INTERFACE FIELDS!');
            console.log('📷 Screenshot debug - trade.journalData:', {
                hasJournalData: !!trade.journalData,
                hasScreenshot: !!trade.journalData?.screenshot,
                screenshotLength: trade.journalData?.screenshot?.length,
                screenshotPreview: trade.journalData?.screenshot?.substring(0, 50)
            });
            
            // Import Firebase directly
            const { doc, setDoc, serverTimestamp, getFirestore } = await import("https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js");
            
            // Get the database instance
            const db = getFirestore();
            const userId = firebaseService.userId || 'anonymous';
            
            // Create ONLY the exact fields from your interface - NO UNWANTED FIELDS
            const cleanData = {
                // Core trade info
                symbol: trade.symbol || 'UNKNOWN',
                date: date,
                entryTime: trade.entryTime || trade.time || '00:00:00',
                userId: userId,
                savedAt: serverTimestamp(),
                
                // Trade details (from actual trade data)
                side: trade.direction || 'Long',
                quantity: Number(trade.quantity || 0),
                entryPrice: Number(trade.openPrice || trade.entryPrice || 0),
                exitPrice: Number(trade.closePrice || trade.exitPrice || 0),
                pnl: Number(trade.netPL || trade.grossPL || trade.pnl || 0),
                account: trade.account,
                positionId: trade.positionId || trade.id,
                exitTime: trade.exitTime,
                holdDurationMinutes: Number(trade.holdDurationMinutes || 0),
                tradeType: trade.tradeType,
                
                // ONLY YOUR INTERFACE FIELDS - NO DEFAULTS, NO UNWANTED FIELDS
                journalSetupType: trade.journalData?.setupType || null,
                journalPositionStrength: trade.journalData?.positionStrength || null,
                journalEventType: trade.journalData?.eventType || null,
                journalPositionSize: trade.journalData?.positionSize || null,
                journalInitialStop: trade.journalData?.initialStop || null,
                journalAdditionalNotes: trade.journalData?.additionalNotes || null,
                
                // Screenshot - map from journalData.screenshot to journalScreenshot
                journalScreenshot: trade.journalData?.screenshot || null,
                
                // Strategy fields - DEBUG WHAT'S BEING SAVED
                journalAddCriteria: (() => {
                    const value = trade.journalData?.addCriteria;
                    console.log('🔍 SAVE DEBUG - addCriteria value:', value, 'type:', typeof value, 'isArray:', Array.isArray(value));
                    return Array.isArray(value) ? (value.length > 0 ? value : []) : (value || []);
                })(),
                journalProfitCriteria: (() => {
                    const value = trade.journalData?.profitCriteria;
                    console.log('🔍 SAVE DEBUG - profitCriteria value:', value, 'type:', typeof value, 'isArray:', Array.isArray(value));
                    return Array.isArray(value) ? (value.length > 0 ? value : []) : (value || []);
                })(),
                journalStopAdjustments: (() => {
                    const value = trade.journalData?.stopAdjustments;
                    console.log('🔍 SAVE DEBUG - stopAdjustments value:', value, 'type:', typeof value, 'isArray:', Array.isArray(value));
                    return Array.isArray(value) ? (value.length > 0 ? value : []) : (value || []);
                })(),
                
                // Psychology tracking fields
                journalTradingLocation: trade.journalData?.tradingLocation || null,
                journalTradingDistractions: trade.journalData?.tradingDistractions || null,
                journalTradingPressure: trade.journalData?.tradingPressure || null,
                journalPreTradeEmotion: trade.journalData?.preTradeEmotion || null,
                journalPostTradeEmotion: trade.journalData?.postTradeEmotion || null,
                journalMistakes: trade.journalData?.mistakes || null,
                journalGoodPoints: trade.journalData?.goodPoints || null,
                
                // Completion info
                journalProgress: 100,
                journalComplete: true,
                completedAt: new Date().toISOString(),
                
                // Trade metadata
                transactionCount: Array.isArray(trade.allTransactions) ? trade.allTransactions.length : 0,
                wasScaled: Boolean(trade.wasScaled),
                maxPosition: Number(trade.maxPosition || 0)
            };
            
            // Remove null/undefined values
            Object.keys(cleanData).forEach(key => {
                if (cleanData[key] === null || cleanData[key] === undefined || cleanData[key] === '') {
                    delete cleanData[key];
                }
            });
            
            console.log('🎯 DIRECT SAVE - CLEAN DATA ONLY:', JSON.stringify(cleanData, null, 2));
            
            // Save directly to Firebase
            const docId = `${cleanData.date}_${cleanData.symbol}_${cleanData.entryTime.replace(/:/g, '-')}`;
            const journalRef = doc(db, 'users', userId, 'completedJournals', docId);
            
            await setDoc(journalRef, cleanData);
            
            console.log('✅ DIRECT SAVE SUCCESSFUL - NO UNWANTED FIELDS!');
            
            // Show success message
            uiComponents.showToast('✅ Journal saved with clean data!', 'success');
            
        } catch (error) {
            console.error('❌ Direct save failed:', error);
            uiComponents.showToast('❌ Save failed', 'error');
        }
    }

    // Function to recalculate P&L for existing trades
    async recalculateExistingTradePL(tradeId) {
        try {
            console.log('🔄 Recalculating P&L for trade:', tradeId);
            
            // Get the trade data
            const result = await this.getCompletedJournalsDirectly();
            if (!result.success) {
                throw new Error('Failed to fetch trade data');
            }
            
            const trade = result.trades.find(t => t.id === tradeId);
            if (!trade) {
                throw new Error('Trade not found');
            }
            
            console.log('📊 Original trade P&L:', trade.pnl);
            
            // Recalculate using fee configuration
            const grossPL = trade.pnl; // Assuming stored P&L is gross
            const quantity = trade.quantity || 100;
            
            // Use fee configuration
            const commissionPerShare = 0.007;
            const minimumCommission = 1.5;
            
            // Estimate transactions (2 for simple trade, 3+ for scaled)
            const estimatedTransactions = 3; // Based on your MU example
            
            const feePerTransaction = Math.max(quantity * commissionPerShare, minimumCommission);
            const totalFees = feePerTransaction * estimatedTransactions;
            const netPL = grossPL - totalFees;
            
            console.log('💰 Recalculated P&L:', {
                grossPL: grossPL,
                totalFees: totalFees,
                netPL: netPL
            });
            
            // Update the trade in Firebase
            const { doc, updateDoc, getFirestore } = await import("https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js");
            const db = getFirestore();
            const userId = firebaseService.userId;
            
            const tradeRef = doc(db, 'users', userId, 'completedJournals', tradeId);
            await updateDoc(tradeRef, {
                pnl: netPL,
                grossPL: grossPL,
                totalFees: totalFees,
                recalculatedAt: new Date().toISOString()
            });
            
            console.log('✅ Trade P&L updated successfully');
            uiComponents.showToast('✅ P&L recalculated successfully!', 'success');
            
            // Refresh the trade log
            this.renderTradeLog();
            
        } catch (error) {
            console.error('❌ Error recalculating P&L:', error);
            uiComponents.showToast('❌ Failed to recalculate P&L', 'error');
        }
    }
    async openTrade(tradeId) {
        try {
            console.log('📖 Opening trade:', tradeId);
            
            // Get the trade data
            const result = await this.getCompletedJournalsDirectly();
            if (!result.success) {
                throw new Error('Failed to fetch trade data');
            }
            
            const trade = result.trades.find(t => t.id === tradeId);
            if (!trade) {
                throw new Error('Trade not found');
            }
            
            // Create a detailed view modal
            const modal = document.createElement('div');
            modal.className = 'fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50';
            modal.innerHTML = `
                <div class="bg-gray-900 rounded-lg p-6 max-w-4xl w-full mx-4 max-h-[90vh] overflow-y-auto">
                    <div class="flex justify-between items-center mb-6">
                        <h2 class="text-2xl font-bold text-white">Trade Details - ${trade.symbol}</h2>
                        <button onclick="this.parentElement.parentElement.parentElement.remove()" 
                                class="text-gray-400 hover:text-white text-2xl">&times;</button>
                    </div>
                    
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                        
                        <div class="card">
                            <h3 class="text-lg font-bold text-white mb-4">Trade Information</h3>
                            <div class="space-y-3">
                                <div class="flex justify-between">
                                    <span class="text-gray-400">Date:</span>
                                    <span class="text-white">${trade.date || 'N/A'}</span>
                                </div>
                                <div class="flex justify-between">
                                    <span class="text-gray-400">Time:</span>
                                    <span class="text-white">${trade.entryTime || 'N/A'}</span>
                                </div>
                                <div class="flex justify-between">
                                    <span class="text-gray-400">Symbol:</span>
                                    <span class="text-white font-bold">${trade.symbol || 'N/A'}</span>
                                </div>
                                <div class="flex justify-between">
                                    <span class="text-gray-400">Side:</span>
                                    <span class="text-white">${trade.side || 'N/A'}</span>
                                </div>
                                <div class="flex justify-between">
                                    <span class="text-gray-400">Quantity:</span>
                                    <span class="text-white">${trade.quantity || 'N/A'}</span>
                                </div>
                                <div class="flex justify-between">
                                    <span class="text-gray-400">Entry Price:</span>
                                    <span class="text-white">$${parseFloat(trade.entryPrice || 0).toFixed(2)}</span>
                                </div>
                                <div class="flex justify-between">
                                    <span class="text-gray-400">Exit Price:</span>
                                    <span class="text-white">$${parseFloat(trade.exitPrice || 0).toFixed(2)}</span>
                                </div>
                                <div class="flex justify-between">
                                    <span class="text-gray-400">P&L:</span>
                                    <span class="font-bold ${parseFloat(trade.pnl || 0) >= 0 ? 'text-green-400' : 'text-red-400'}">
                                        $${parseFloat(trade.pnl || 0).toFixed(2)}
                                    </span>
                                </div>
                            </div>
                        </div>
                        
                        
                        <div class="card">
                            <h3 class="text-lg font-bold text-white mb-4">Journal Information</h3>
                            <div class="space-y-3">
                                <div class="flex justify-between">
                                    <span class="text-gray-400">Setup Type:</span>
                                    <span class="text-white">${trade.journalSetupType || 'N/A'}</span>
                                </div>
                                <div class="flex justify-between">
                                    <span class="text-gray-400">Position Strength:</span>
                                    <span class="text-white">${trade.journalPositionStrength || 'N/A'}</span>
                                </div>
                                <div class="flex justify-between">
                                    <span class="text-gray-400">Event Type:</span>
                                    <span class="text-white">${trade.journalEventType || 'N/A'}</span>
                                </div>
                                <div class="flex justify-between">
                                    <span class="text-gray-400">Position Size:</span>
                                    <span class="text-white">${trade.journalPositionSize || 'N/A'}</span>
                                </div>
                                <div class="flex justify-between">
                                    <span class="text-gray-400">Initial Stop:</span>
                                    <span class="text-white">${trade.journalInitialStop || 'N/A'}</span>
                                </div>
                                <div class="flex justify-between">
                                    <span class="text-gray-400">Add Criteria:</span>
                                    <span class="text-white">${trade.journalAddCriteria || 'N/A'}</span>
                                </div>
                                <div class="flex justify-between">
                                    <span class="text-gray-400">Profit Criteria:</span>
                                    <span class="text-white">${trade.journalProfitCriteria || 'N/A'}</span>
                                </div>
                                <div class="flex justify-between">
                                    <span class="text-gray-400">Stop Adjustments:</span>
                                    <span class="text-white">${trade.journalStopAdjustments || 'N/A'}</span>
                                </div>
                            </div>
                        </div>
                        
                        
                        <div class="card">
                            <h3 class="text-lg font-bold text-white mb-4">📋 Planning Information</h3>
                            <div class="space-y-3">
                                <div class="flex justify-between">
                                    <span class="text-gray-400">Planned Entry:</span>
                                    <span class="text-white">${trade.journalPlannedEntry ? '$' + parseFloat(trade.journalPlannedEntry).toFixed(2) : 'Not specified'}</span>
                                </div>
                                <div class="flex justify-between">
                                    <span class="text-gray-400">Planned Exit:</span>
                                    <span class="text-white">${trade.journalPlannedExit ? '$' + parseFloat(trade.journalPlannedExit).toFixed(2) : 'Not specified'}</span>
                                </div>
                                ${trade.journalPlannedEntry && trade.journalPlannedExit ? `
                                    <div class="flex justify-between border-t border-gray-700 pt-3 mt-3">
                                        <span class="text-gray-400">Planned R/R:</span>
                                        <span class="text-white">${(() => {
                                            const plannedEntry = parseFloat(trade.journalPlannedEntry);
                                            const plannedExit = parseFloat(trade.journalPlannedExit);
                                            const actualEntry = parseFloat(trade.entryPrice || 0);
                                            if (plannedEntry && plannedExit && actualEntry) {
                                                const plannedProfit = Math.abs(plannedExit - plannedEntry);
                                                const plannedRisk = Math.abs(actualEntry - plannedEntry);
                                                if (plannedRisk > 0) {
                                                    return (plannedProfit / plannedRisk).toFixed(2) + ':1';
                                                }
                                            }
                                            return 'N/A';
                                        })()}</span>
                                    </div>
                                ` : ''}
                            </div>
                        </div>
                    </div>
                    
                    ${trade.journalScreenshot ? `
                        <div class="card mt-6">
                            <h3 class="text-lg font-bold text-white mb-4">📸 Trade Screenshot</h3>
                            <div class="text-center">
                                <img src="${trade.journalScreenshot}" 
                                     alt="Trade Screenshot" 
                                     class="max-w-full h-auto rounded-lg border border-gray-700 cursor-pointer hover:opacity-90"
                                     onclick="app.viewScreenshot('${trade.journalScreenshot}', '${trade.symbol}')"
                                     title="Click to view full size">
                            </div>
                        </div>
                    ` : `
                        <div class="card mt-6">
                            <h3 class="text-lg font-bold text-white mb-4">📸 Trade Screenshot</h3>
                            <div class="text-center py-8 border-2 border-dashed border-gray-600 rounded-lg">
                                <p class="text-gray-400 mb-4">No screenshot uploaded for this trade</p>
                                <button onclick="app.uploadScreenshot('${trade.id}')" 
                                        class="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded transition-colors">
                                    📷 Upload Screenshot
                                </button>
                            </div>
                        </div>
                    `}
                    
                    ${trade.journalAdditionalNotes ? `
                        <div class="card mt-6">
                            <h3 class="text-lg font-bold text-white mb-4">📝 Additional Notes</h3>
                            <p class="text-gray-300">${trade.journalAdditionalNotes}</p>
                        </div>
                    ` : ''}
                    
                    <div class="flex justify-end mt-6 space-x-3">
                        <button onclick="app.editTrade('${trade.id}'); this.parentElement.parentElement.parentElement.remove();" 
                                class="bg-yellow-600 hover:bg-yellow-700 text-white px-4 py-2 rounded transition-colors">
                            ✏️ Edit Trade
                        </button>
                        <button onclick="this.parentElement.parentElement.parentElement.remove()" 
                                class="bg-gray-600 hover:bg-gray-700 text-white px-4 py-2 rounded transition-colors">
                            Close
                        </button>
                    </div>
                </div>
            `;
            
            document.body.appendChild(modal);
            
        } catch (error) {
            console.error('❌ Error opening trade:', error);
            uiComponents.showToast('Failed to open trade details', 'error');
        }
    }

    async deleteTrade(tradeId) {
        try {
            console.log('🗑️ Delete trade with ID:', tradeId);
            
            // First, let's get the trade to see its actual structure
            const result = await this.getCompletedJournalsDirectly();
            if (!result.success) {
                throw new Error('Failed to fetch trade data');
            }
            
            // Find the trade by the ID passed to this function (which should be the Firebase doc ID)
            const trade = result.trades.find(t => t.id === tradeId);
            if (!trade) {
                console.error('❌ Trade not found with ID:', tradeId);
                console.log('📋 Available trades:', result.trades.map(t => ({ id: t.id, symbol: t.symbol })));
                throw new Error('Trade not found');
            }
            
            console.log('🔍 Trade to delete:', {
                firebaseDocId: trade.firebaseDocId,
                tradeId: trade.tradeId,
                symbol: trade.symbol,
                date: trade.date
            });
            
            // Confirm deletion
            if (!confirm(`Are you sure you want to delete this trade?\n\nSymbol: ${trade.symbol}\nDate: ${trade.date}\nP&L: $${trade.pnl}\n\nThis action cannot be undone.`)) {
                return;
            }
            
            // Import Firebase directly
            const { doc, deleteDoc, getFirestore } = await import("https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js");
            
            // Get database and user ID
            const db = getFirestore();
            const userId = firebaseService.userId || 'anonymous';
            
            if (!userId || userId === 'anonymous') {
                throw new Error('User not authenticated');
            }
            
            // Use the Firebase document ID (which should be the same as trade.id)
            const documentId = trade.firebaseDocId || trade.id;
            console.log('🔍 Attempting to delete document:', `users/${userId}/completedJournals/${documentId}`);
            
            // Delete the document
            const tradeRef = doc(db, 'users', userId, 'completedJournals', documentId);
            await deleteDoc(tradeRef);
            
            console.log('✅ Trade deleted successfully from Firebase');
            uiComponents.showToast(`Trade ${trade.symbol} deleted successfully`, 'success');
            
            // Refresh the trade log
            this.renderTradeLog();
            
        } catch (error) {
            console.error('❌ Error deleting trade:', error);
            uiComponents.showToast(`Failed to delete trade: ${error.message}`, 'error');
        }
    }

    async editTrade(tradeId) {
        try {
            console.log('✏️ Edit trade:', tradeId);
            
            // Get the trade data
            const result = await this.getCompletedJournalsDirectly();
            if (!result.success) {
                throw new Error('Failed to fetch trade data');
            }
            
            const trade = result.trades.find(t => t.id === tradeId);
            if (!trade) {
                throw new Error('Trade not found');
            }
            
            // Create an edit modal with the compact form layout but with dropdowns
            const modal = document.createElement('div');
            modal.className = 'fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50';
            modal.id = 'editTradeModal';
            modal.innerHTML = `
                <div class="bg-gray-900 rounded-lg p-6 max-w-4xl w-full mx-4 max-h-[90vh] overflow-y-auto" onclick="event.stopPropagation()">
                    <div class="flex justify-between items-center mb-6">
                        <h2 class="text-2xl font-bold text-white">Edit Trade - ${trade.symbol}</h2>
                        <button onclick="app.closeEditModal()" 
                                class="text-gray-400 hover:text-white text-2xl">&times;</button>
                    </div>
                    
                    <form id="editTradeForm" class="space-y-6">
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                            
                            <div class="card">
                                <h3 class="text-lg font-bold text-white mb-4">Journal Information</h3>
                                <div class="space-y-4">
                                    <div>
                                        <label class="block text-gray-400 mb-2">Setup Type</label>
                                        <select id="editSetupType" class="w-full bg-gray-800 text-white p-3 rounded border border-gray-700 focus:border-blue-500">
                                            <option value="">Select Setup Type...</option>
                                            <option value="Elephant" ${trade.journalSetupType === 'Elephant' ? 'selected' : ''}>🐘 Elephant</option>
                                            <option value="Tail" ${trade.journalSetupType === 'Tail' ? 'selected' : ''}>🦎 Tail</option>
                                            <option value="180" ${trade.journalSetupType === '180' ? 'selected' : ''}>🔄 180</option>
                                            <option value="RBI" ${trade.journalSetupType === 'RBI' ? 'selected' : ''}>📈 RBI</option>
                                            <option value="GBI" ${trade.journalSetupType === 'GBI' ? 'selected' : ''}>📉 GBI</option>
                                            <option value="Other" ${trade.journalSetupType === 'Other' ? 'selected' : ''}>🔧 Other</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label class="block text-gray-400 mb-2">Position Strength</label>
                                        <select id="editPositionStrength" class="w-full bg-gray-800 text-white p-3 rounded border border-gray-700 focus:border-blue-500">
                                            <option value="">Select...</option>
                                            <option value="+++" ${trade.journalPositionStrength === '+++' ? 'selected' : ''}>+++ Strong</option>
                                            <option value="++" ${trade.journalPositionStrength === '++' ? 'selected' : ''}>++ Good</option>
                                            <option value="+" ${trade.journalPositionStrength === '+' ? 'selected' : ''}>+ Average</option>
                                            <option value="Trap" ${trade.journalPositionStrength === 'Trap' ? 'selected' : ''}>🪤 Trap</option>
                                            <option value="-" ${trade.journalPositionStrength === '-' ? 'selected' : ''}>- Weak</option>
                                            <option value="--" ${trade.journalPositionStrength === '--' ? 'selected' : ''}>-- Poor</option>
                                            <option value="---" ${trade.journalPositionStrength === '---' ? 'selected' : ''}>--- Bad</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label class="block text-gray-400 mb-2">Event Type</label>
                                        <select id="editEventType" class="w-full bg-gray-800 text-white p-3 rounded border border-gray-700 focus:border-blue-500">
                                            <option value="">Select...</option>
                                            <option value="Anticipate" ${trade.journalEventType === 'Anticipate' ? 'selected' : ''}>🔮 Anticipate</option>
                                            <option value="Confirm" ${trade.journalEventType === 'Confirm' ? 'selected' : ''}>✅ Confirm</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label class="block text-gray-400 mb-2">Position Size</label>
                                        <select id="editPositionSize" class="w-full bg-gray-800 text-white p-3 rounded border border-gray-700 focus:border-blue-500">
                                            <option value="">Select...</option>
                                            <option value="S" ${trade.journalPositionSize === 'S' ? 'selected' : ''}>S - Small</option>
                                            <option value="M" ${trade.journalPositionSize === 'M' ? 'selected' : ''}>M - Medium</option>
                                            <option value="L" ${trade.journalPositionSize === 'L' ? 'selected' : ''}>L - Large</option>
                                        </select>
                                    </div>
                                </div>
                            </div>
                            
                            <div class="card">
                                <h3 class="text-lg font-bold text-white mb-4">Additional Information</h3>
                                <div class="space-y-4">
                                    <div>
                                        <label class="block text-gray-400 mb-2">Initial Stop</label>
                                        <select id="editInitialStop" class="w-full bg-gray-800 text-white p-3 rounded border border-gray-700 focus:border-blue-500">
                                            <option value="">Select...</option>
                                            <option value="Event" ${trade.journalInitialStop === 'Event' ? 'selected' : ''}>⚡ Event</option>
                                            <option value="MLPT" ${trade.journalInitialStop === 'MLPT' ? 'selected' : ''}>📊 MLPT</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label class="block text-gray-400 mb-2">Add Criteria</label>
                                        <select id="editAddCriteria" class="w-full bg-gray-800 text-white p-3 rounded border border-gray-700 focus:border-blue-500">
                                            <option value="">Select...</option>
                                            <option value="RBI/GBI" ${trade.journalAddCriteria === 'RBI/GBI' ? 'selected' : ''}>RBI/GBI</option>
                                            <option value="First PB" ${trade.journalAddCriteria === 'First PB' ? 'selected' : ''}>First PB</option>
                                            <option value="RBI/GBI, First PB" ${trade.journalAddCriteria === 'RBI/GBI, First PB' ? 'selected' : ''}>Both</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label class="block text-gray-400 mb-2">Profit Criteria</label>
                                        <select id="editProfitCriteria" class="w-full bg-gray-800 text-white p-3 rounded border border-gray-700 focus:border-blue-500">
                                            <option value="">Select...</option>
                                            <option value="Three pushes" ${trade.journalProfitCriteria === 'Three pushes' ? 'selected' : ''}>Three pushes</option>
                                            <option value="New high/low" ${trade.journalProfitCriteria === 'New high/low' ? 'selected' : ''}>New high/low</option>
                                            <option value="Three pushes, New high/low" ${trade.journalProfitCriteria === 'Three pushes, New high/low' ? 'selected' : ''}>Both</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label class="block text-gray-400 mb-2">Stop Adjustments</label>
                                        <select id="editStopAdjustments" class="w-full bg-gray-800 text-white p-3 rounded border border-gray-700 focus:border-blue-500">
                                            <option value="">Select...</option>
                                            <option value="Break even" ${trade.journalStopAdjustments === 'Break even' ? 'selected' : ''}>Break even</option>
                                            <option value="Pivot" ${trade.journalStopAdjustments === 'Pivot' ? 'selected' : ''}>Pivot</option>
                                            <option value="Big bar" ${trade.journalStopAdjustments === 'Big bar' ? 'selected' : ''}>Big bar</option>
                                            <option value="Break even, Pivot" ${trade.journalStopAdjustments === 'Break even, Pivot' ? 'selected' : ''}>Break even + Pivot</option>
                                            <option value="Break even, Big bar" ${trade.journalStopAdjustments === 'Break even, Big bar' ? 'selected' : ''}>Break even + Big bar</option>
                                            <option value="Pivot, Big bar" ${trade.journalStopAdjustments === 'Pivot, Big bar' ? 'selected' : ''}>Pivot + Big bar</option>
                                            <option value="Break even, Pivot, Big bar" ${trade.journalStopAdjustments === 'Break even, Pivot, Big bar' ? 'selected' : ''}>All three</option>
                                        </select>
                                    </div>
                                </div>
                            </div>
                        </div>
                        
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                            
                            <div class="card">
                                <h3 class="text-lg font-bold text-white mb-4">📋 Planning Information (Optional)</h3>
                                <div class="space-y-4">
                                    <div>
                                        <label class="block text-gray-400 mb-2">Planned Entry Price</label>
                                        <input type="number" 
                                               id="editPlannedEntry" 
                                               step="0.01" 
                                               value="${trade.journalPlannedEntry || ''}" 
                                               class="w-full bg-gray-800 text-white p-3 rounded border border-gray-700 focus:border-blue-500"
                                               placeholder="e.g., 112.50">
                                        <p class="text-gray-500 text-xs mt-1">The price you planned to enter at</p>
                                    </div>
                                    <div>
                                        <label class="block text-gray-400 mb-2">Planned Exit Price</label>
                                        <input type="number" 
                                               id="editPlannedExit" 
                                               step="0.01" 
                                               value="${trade.journalPlannedExit || ''}" 
                                               class="w-full bg-gray-800 text-white p-3 rounded border border-gray-700 focus:border-blue-500"
                                               placeholder="e.g., 115.00">
                                        <p class="text-gray-500 text-xs mt-1">The price you planned to exit at</p>
                                    </div>
                                </div>
                            </div>
                            
                            
                            <div class="card">
                                <h3 class="text-lg font-bold text-white mb-4">📝 Additional Notes</h3>
                                <textarea id="editAdditionalNotes" rows="6" 
                                          class="w-full bg-gray-800 text-white p-3 rounded border border-gray-700 focus:border-blue-500"
                                          placeholder="Any additional observations, thoughts, or notes about this trade...">${trade.journalAdditionalNotes || ''}</textarea>
                            </div>
                        </div>

                        <div class="card">
                            <label class="block text-gray-400 mb-2">📸 Trade Screenshot</label>
                            ${trade.journalScreenshot ? `
                                <div class="mb-4">
                                    <div class="text-center">
                                        <img src="${trade.journalScreenshot}" 
                                             alt="Current Screenshot" 
                                             class="max-w-full h-48 object-contain rounded border border-gray-700 cursor-pointer hover:opacity-90"
                                             onclick="app.viewScreenshot('${trade.journalScreenshot}', '${trade.symbol}')"
                                             title="Click to view full size">
                                    </div>
                                    <div class="text-center mt-2">
                                        <button type="button" onclick="app.removeScreenshot('${trade.id}')" 
                                                class="text-red-400 hover:text-red-300 text-sm underline">
                                            🗑️ Remove Screenshot
                                        </button>
                                    </div>
                                </div>
                            ` : ''}
                            <div class="border-2 border-dashed border-gray-600 rounded-lg p-4 text-center">
                                <input type="file" id="editScreenshotFile" accept="image/*" class="hidden" 
                                       onchange="app.handleEditScreenshotUpload(this, '${trade.id}')">
                                <button type="button" onclick="document.getElementById('editScreenshotFile').click()" 
                                        class="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded transition-colors">
                                    📷 ${trade.journalScreenshot ? 'Replace Screenshot' : 'Upload Screenshot'}
                                </button>
                                <p class="text-gray-400 text-sm mt-2">PNG, JPG, GIF up to 5MB</p>
                            </div>
                        </div>
                        
                        <div class="flex justify-end space-x-3">
                            <button type="button" onclick="app.closeEditModal()" 
                                    class="bg-gray-600 hover:bg-gray-700 text-white px-6 py-2 rounded transition-colors">
                                Cancel
                            </button>
                            <button type="button" onclick="app.saveTradeEditCompact('${trade.id}', this)" 
                                    class="bg-green-600 hover:bg-green-700 text-white px-6 py-2 rounded transition-colors">
                                💾 Save Changes
                            </button>
                        </div>
                    </form>
                </div>
            `;
            
            // Add click outside to close
            modal.onclick = (e) => {
                if (e.target === modal) {
                    this.closeEditModal();
                }
            };
            
            document.body.appendChild(modal);
            
        } catch (error) {
            console.error('❌ Error opening edit modal:', error);
            uiComponents.showToast('Failed to open edit form', 'error');
        }
    }

    // Close edit modal properly
    closeEditModal() {
        const modal = document.getElementById('editTradeModal');
        if (modal) {
            modal.remove();
        }
    }

    async saveTradeEditCompact(tradeId, buttonElement) {
        try {
            console.log('💾 Saving trade edit (compact form):', tradeId);
            
            // Show loading state
            const originalText = buttonElement.textContent;
            buttonElement.textContent = '💾 Saving...';
            buttonElement.disabled = true;
            
            // Get values from dropdowns and form elements
            const updatedData = {
                journalSetupType: document.getElementById('editSetupType').value || null,
                journalPositionStrength: document.getElementById('editPositionStrength').value || null,
                journalEventType: document.getElementById('editEventType').value || null,
                journalPositionSize: document.getElementById('editPositionSize').value || null,
                journalInitialStop: document.getElementById('editInitialStop').value || null,
                journalAddCriteria: document.getElementById('editAddCriteria').value || null,
                journalProfitCriteria: document.getElementById('editProfitCriteria').value || null,
                journalStopAdjustments: document.getElementById('editStopAdjustments').value || null,
                journalAdditionalNotes: document.getElementById('editAdditionalNotes').value || null,
                
                // Planning information (optional)
                journalPlannedEntry: document.getElementById('editPlannedEntry').value || null,
                journalPlannedExit: document.getElementById('editPlannedExit').value || null,
                
                lastModified: new Date().toISOString()
            };
            
            // Remove null/empty values
            Object.keys(updatedData).forEach(key => {
                if (updatedData[key] === null || updatedData[key] === '') {
                    delete updatedData[key];
                }
            });
            
            console.log('📝 Updated data from compact form:', updatedData);
            
            // Import Firebase directly
            const { doc, updateDoc, getFirestore } = await import("https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js");
            
            // Get database and user ID
            const db = getFirestore();
            const userId = firebaseService.userId || 'anonymous';
            
            if (!userId || userId === 'anonymous') {
                throw new Error('User not authenticated');
            }
            
            // Update the document
            const tradeRef = doc(db, 'users', userId, 'completedJournals', tradeId);
            await updateDoc(tradeRef, updatedData);
            
            console.log('✅ Trade updated successfully');
            uiComponents.showToast('Trade updated successfully', 'success');
            
            // Close modal properly
            this.closeEditModal();
            
            // Refresh the trade log
            this.renderTradeLog();
            
        } catch (error) {
            console.error('❌ Error saving trade edit:', error);
            uiComponents.showToast(`Failed to save changes: ${error.message}`, 'error');
            
            // Restore button
            buttonElement.textContent = originalText;
            buttonElement.disabled = false;
        }
    }

    // Screenshot handling functions
    viewScreenshot(imageUrl, symbol) {
        const modal = document.createElement('div');
        modal.className = 'fixed inset-0 bg-black bg-opacity-90 flex items-center justify-center z-50';
        modal.id = 'screenshotModal';
        modal.innerHTML = `
            <div class="max-w-[90vw] max-h-[90vh] relative">
                <button onclick="app.closeScreenshotModal()" 
                        class="absolute -top-10 right-0 text-white hover:text-gray-300 text-2xl">
                    ✕ Close
                </button>
                <img src="${imageUrl}" 
                     alt="Trade Screenshot - ${symbol}" 
                     class="max-w-full max-h-full object-contain rounded">
            </div>
        `;
        
        modal.onclick = (e) => {
            if (e.target === modal) {
                this.closeScreenshotModal();
            }
        };
        
        document.body.appendChild(modal);
    }

    closeScreenshotModal() {
        const modal = document.getElementById('screenshotModal');
        if (modal) {
            modal.remove();
        }
    }

    async uploadScreenshot(tradeId) {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = 'image/*';
        input.onchange = (e) => this.handleEditScreenshotUpload(e.target, tradeId);
        input.click();
    }

    async handleEditScreenshotUpload(inputElement, tradeId) {
        const file = inputElement.files[0];
        if (!file) return;

        console.log('📷 Screenshot upload started:', {
            tradeId: tradeId,
            fileName: file.name,
            fileSize: file.size,
            fileType: file.type
        });

        // Validate file size (5MB limit)
        if (file.size > 5 * 1024 * 1024) {
            uiComponents.showToast('File size must be less than 5MB', 'error');
            return;
        }

        // Validate file type
        if (!file.type.startsWith('image/')) {
            uiComponents.showToast('Please select an image file', 'error');
            return;
        }

        try {
            console.log('📷 Uploading screenshot for trade:', tradeId);
            uiComponents.showToast('Uploading screenshot...', 'info');

            // Convert to base64 for storage (simple approach)
            const reader = new FileReader();
            reader.onload = async (e) => {
                try {
                    const imageData = e.target.result;
                    console.log('📷 Image converted to base64, size:', imageData.length);
                    console.log('📷 Image data preview:', imageData.substring(0, 100) + '...');
                    
                    // Update the trade with the screenshot
                    await this.updateTradeScreenshot(tradeId, imageData);
                    
                    uiComponents.showToast('Screenshot uploaded successfully!', 'success');
                    
                    // Refresh the trade log if we're on that page
                    if (window.location.hash === '#trade-log') {
                        this.renderTradeLog();
                    }
                    
                } catch (error) {
                    console.error('❌ Error saving screenshot:', error);
                    uiComponents.showToast('Failed to save screenshot', 'error');
                }
            };
            
            reader.onerror = (error) => {
                console.error('❌ FileReader error:', error);
                uiComponents.showToast('Failed to read file', 'error');
            };
            
            reader.readAsDataURL(file);
            
        } catch (error) {
            console.error('❌ Error uploading screenshot:', error);
            uiComponents.showToast('Failed to upload screenshot', 'error');
        }
    }

    async updateTradeScreenshot(tradeId, imageData) {
        try {
            console.log('📷 Updating trade screenshot in Firebase:', {
                tradeId: tradeId,
                imageDataLength: imageData.length,
                imageDataType: imageData.substring(0, 30)
            });

            // Import Firebase directly
            const { doc, updateDoc, getFirestore } = await import("https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js");
            
            const db = getFirestore();
            const userId = firebaseService.userId || 'anonymous';
            
            console.log('📷 Firebase update details:', {
                userId: userId,
                tradeId: tradeId,
                documentPath: `users/${userId}/completedJournals/${tradeId}`
            });
            
            if (!userId || userId === 'anonymous') {
                throw new Error('User not authenticated');
            }
            
            // Update the document with the screenshot
            const tradeRef = doc(db, 'users', userId, 'completedJournals', tradeId);
            const updateData = {
                journalScreenshot: imageData,
                lastModified: new Date().toISOString()
            };
            
            console.log('📷 About to update document with data:', {
                hasScreenshot: !!updateData.journalScreenshot,
                screenshotLength: updateData.journalScreenshot?.length,
                lastModified: updateData.lastModified
            });
            
            await updateDoc(tradeRef, updateData);
            
            console.log('✅ Screenshot updated successfully in Firebase');
            
            // Verify the update by reading it back
            const { getDoc } = await import("https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js");
            const updatedDoc = await getDoc(tradeRef);
            
            if (updatedDoc.exists()) {
                const data = updatedDoc.data();
                console.log('📷 Verification - Document after update:', {
                    hasScreenshot: !!data.journalScreenshot,
                    screenshotLength: data.journalScreenshot?.length,
                    lastModified: data.lastModified
                });
            } else {
                console.error('❌ Document not found after update!');
            }
            
        } catch (error) {
            console.error('❌ Error updating screenshot:', error);
            console.error('❌ Error details:', {
                message: error.message,
                code: error.code,
                stack: error.stack
            });
            throw error;
        }
    }

    async removeScreenshot(tradeId) {
        if (!confirm('Are you sure you want to remove this screenshot?')) {
            return;
        }

        try {
            console.log('🗑️ Removing screenshot for trade:', tradeId);
            
            // Import Firebase directly
            const { doc, updateDoc, getFirestore } = await import("https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js");
            
            const db = getFirestore();
            const userId = firebaseService.userId || 'anonymous';
            
            if (!userId || userId === 'anonymous') {
                throw new Error('User not authenticated');
            }
            
            // Remove the screenshot from the document
            const tradeRef = doc(db, 'users', userId, 'completedJournals', tradeId);
            await updateDoc(tradeRef, {
                journalScreenshot: null,
                lastModified: new Date().toISOString()
            });
            
            console.log('✅ Screenshot removed successfully');
            uiComponents.showToast('Screenshot removed successfully', 'success');
            
            // Close edit modal and refresh
            this.closeEditModal();
            this.renderTradeLog();
            
        } catch (error) {
            console.error('❌ Error removing screenshot:', error);
            uiComponents.showToast('Failed to remove screenshot', 'error');
        }
    }

    // Draft Management Methods
    saveDraft() {
        if (this.state.daysToProcess && this.state.daysToProcess.length > 0) {
            const draftData = {
                daysToProcess: this.state.daysToProcess,
                timestamp: new Date().toISOString(),
                totalTrades: this.state.daysToProcess.reduce((sum, day) => sum + day.trades.length, 0),
                totalDays: this.state.daysToProcess.length
            };
            
            localStorage.setItem('ift_draft_data', JSON.stringify(draftData));
            console.log('📄 Draft saved with', draftData.totalTrades, 'trades');
            return true;
        }
        return false;
    }

    loadDraft() {
        const draftData = localStorage.getItem('ift_draft_data');
        if (draftData) {
            try {
                const parsed = JSON.parse(draftData);
                this.state.daysToProcess = parsed.daysToProcess;
                console.log('📄 Draft loaded with', parsed.totalTrades, 'trades');
                return parsed;
            } catch (error) {
                console.error('❌ Error loading draft:', error);
                this.clearDraft();
            }
        }
        return null;
    }

    clearDraft() {
        localStorage.removeItem('ift_draft_data');
        console.log('📄 Draft cleared');
    }

    hasDraft() {
        return localStorage.getItem('ift_draft_data') !== null;
    }

    continueDraft() {
        const draftData = this.loadDraft();
        if (draftData) {
            // Load the draft data
            this.state.daysToProcess = draftData.daysToProcess;
            
            // Show the upload analysis step
            this.showUploadAnalysisStep();
            
            uiComponents.showToast(`Draft loaded: ${draftData.totalTrades} trades from ${draftData.totalDays} days`, 'success');
        } else {
            uiComponents.showToast('No draft found', 'warning');
        }
    }

    getDraftInfo() {
        const draftData = localStorage.getItem('ift_draft_data');
        if (draftData) {
            try {
                return JSON.parse(draftData);
            } catch (error) {
                return null;
            }
        }
        return null;
    }

    // Save Trade Journal to Database
    async saveTradeJournal(date, tradeIndex) {
        try {
            const trade = this.currentTradesByDate[date][tradeIndex];
            if (!trade) {
                uiComponents.showToast('Trade not found', 'error');
                return;
            }

            // Ensure we have journal data
            if (!trade.journalData) {
                uiComponents.showToast('No journal data to save', 'error');
                return;
            }

            // Show loading state
            const saveButton = document.querySelector(`#save-button-${date}-${tradeIndex}`) || (event && event.target);
            let originalText = '';
            if (saveButton) {
                originalText = saveButton.textContent;
                saveButton.disabled = true;
                saveButton.textContent = '💾 Saving...';
                saveButton.classList.add('opacity-50');
            }

            // Prepare the complete trade data for saving with proper field mapping
            const completeTradeData = {
                // Core trade data
                symbol: trade.symbol || 'UNKNOWN',
                date: date,
                entryTime: trade.time || trade.entryTime || new Date().toTimeString().split(' ')[0],
                side: trade.side || 'UNKNOWN',
                quantity: trade.quantity || 0,
                entryPrice: trade.entryPrice || 0,
                exitPrice: trade.exitPrice || 0,
                pnl: trade.pnl || 0,
                
                // Copy all original trade fields
                ...trade,
                
                // Ensure entryTime is set correctly (some data might use 'time' field)
                entryTime: trade.entryTime || trade.time || new Date().toTimeString().split(' ')[0],
                
                // Position identifier
                positionId: trade.positionId || `${date}_${trade.symbol}_${tradeIndex}`,
                
                // Journal data with completion info
                journalData: {
                    // Only include fields that exist in your current interface
                    setupType: trade.journalData.setupType,
                    additionalNotes: trade.journalData.additionalNotes,
                    positionStrength: trade.journalData.positionStrength,
                    eventType: trade.journalData.eventType,
                    positionSize: trade.journalData.positionSize,
                    initialStop: trade.journalData.initialStop,
                    addCriteria: trade.journalData.addCriteria,
                    profitCriteria: trade.journalData.profitCriteria,
                    stopAdjustments: trade.journalData.stopAdjustments,
                    rating: trade.journalData.rating,
                    // Completion tracking
                    completedAt: new Date().toISOString(),
                    completionProgress: this.calculateJournalProgress(trade.journalData),
                    isComplete: true
                }
            };

            console.log('💾 Saving trade journal:', {
                symbol: completeTradeData.symbol,
                date: completeTradeData.date,
                entryTime: completeTradeData.entryTime,
                positionId: completeTradeData.positionId,
                journalProgress: completeTradeData.journalData.completionProgress
            });

            // Debug: Log the complete trade data being sent
            console.log('🔍 Complete trade data being sent to Firebase:', JSON.stringify(completeTradeData, null, 2));

            // Helper function to clean objects by removing empty keys
            const cleanObject = (obj) => {
                if (Array.isArray(obj)) {
                    return obj.map(item => cleanObject(item));
                } else if (typeof obj === 'object' && obj !== null) {
                    const cleaned = {};
                    for (const [key, value] of Object.entries(obj)) {
                        // Skip empty keys or keys that are just whitespace
                        if (key && key.trim() !== '') {
                            cleaned[key] = cleanObject(value);
                        }
                    }
                    return cleaned;
                }
                return obj;
            };

            // Clean the data before sending to Firebase - only include actual journal fields
            const cleanedData = {
                ...completeTradeData,
                // Remove the problematic allTransactions array entirely
                allTransactions: undefined,
                // Only include journal fields that actually exist in the interface
                journalData: {
                    // Core journal fields that exist in your interface
                    setupType: completeTradeData.journalData.setupType,
                    additionalNotes: completeTradeData.journalData.additionalNotes,
                    positionStrength: completeTradeData.journalData.positionStrength,
                    eventType: completeTradeData.journalData.eventType,
                    positionSize: completeTradeData.journalData.positionSize,
                    initialStop: completeTradeData.journalData.initialStop,
                    addCriteria: completeTradeData.journalData.addCriteria,
                    profitCriteria: completeTradeData.journalData.profitCriteria,
                    stopAdjustments: completeTradeData.journalData.stopAdjustments,
                    rating: completeTradeData.journalData.rating
                    // Removed: reasoning, emotions, mistakes, lessons, plannedEntry, plannedExit
                    // These fields don't exist in your current journal interface
                }
            };

            // Remove undefined fields
            const finalCleanedData = JSON.parse(JSON.stringify(cleanedData, (key, value) => {
                return value === undefined ? null : value;
            }));

            console.log('🧹 Final cleaned data being sent:', JSON.stringify(finalCleanedData, null, 2));

            // Save to Firebase using NEW DIRECT METHOD
            await this.saveJournalDirectly(trade, date, tradeIndex);

            // Remove from current journaling queue
            this.currentTradesByDate[date].splice(tradeIndex, 1);
            
            // If no more trades for this date, remove the date entirely
            if (this.currentTradesByDate[date].length === 0) {
                delete this.currentTradesByDate[date];
            }

            // Update the days to process
            this.state.daysToProcess = this.state.daysToProcess.map(day => {
                if (day.date === date) {
                    const remainingTrades = day.trades.filter((_, index) => index !== tradeIndex);
                    return {
                        ...day,
                        trades: remainingTrades
                    };
                }
                return day;
            }).filter(day => day.trades.length > 0);

            // Update completed journals count
            this.state.completedJournals = (this.state.completedJournals || 0) + 1;

            // Show success message
            const progress = this.calculateJournalProgress(trade.journalData);
            uiComponents.showToast(
                `✅ Journal saved! ${progress === 100 ? 'Complete analysis ready.' : 'Partial journal saved.'}`, 
                'success'
            );

            // Navigate back to journal list or next trade
            if (this.state.daysToProcess.length > 0) {
                // Go back to the journal overview
                this.showUploadAnalysisStep();
            } else {
                // All trades journaled, go to dashboard
                uiComponents.showToast('🎉 All trades journaled! Great work!', 'success');
                this.showPage('dashboard');
            }

        } catch (error) {
            console.error('❌ Error saving journal:', error);
            uiComponents.showToast('Failed to save journal. Please try again.', 'error');
            
            // Restore button state
            const saveButton = document.querySelector(`#save-button-${date}-${tradeIndex}`) || (event && event.target);
            if (saveButton) {
                saveButton.disabled = false;
                saveButton.textContent = saveButton.textContent.replace('💾 Saving...', '💾 Save Journal');
                saveButton.classList.remove('opacity-50');
            }
        }
    }

    // Clear Trade Journal Data
    async clearTradeJournal(date, tradeIndex) {
        try {
            const trade = this.currentTradesByDate[date][tradeIndex];
            if (!trade) {
                uiComponents.showToast('Trade not found', 'error');
                return;
            }

            console.log(`🗑️ Clearing journal data for ${trade.symbol} on ${date}`);

            // Clear all journal data
            trade.journalData = {};
            trade.journalData.lastUpdated = new Date().toISOString();

            // Clear all form fields
            const setupTypeSelect = document.getElementById(`setup-type-${date}-${tradeIndex}`);
            const additionalNotes = document.getElementById(`additional-notes-${date}-${tradeIndex}`);
            const plannedEntry = document.getElementById(`planned-entry-${date}-${tradeIndex}`);
            const plannedExit = document.getElementById(`planned-exit-${date}-${tradeIndex}`);

            if (setupTypeSelect) setupTypeSelect.value = '';
            if (additionalNotes) additionalNotes.value = '';
            if (plannedEntry) plannedEntry.value = '';
            if (plannedExit) plannedExit.value = '';

            // Update progress and status indicators
            this.updateProgress(date, tradeIndex);
            this.updateStatusIndicators(date, tradeIndex);

            // IMPORTANT: Refresh all button states to clear visual selections
            console.log('🎨 Refreshing button states after clearing journal...');
            this.refreshAllButtonStates(date, tradeIndex);

            // Update button states
            const clearButton = document.getElementById(`clear-button-${date}-${tradeIndex}`);
            const saveButton = document.getElementById(`save-button-${date}-${tradeIndex}`);
            
            if (clearButton) {
                clearButton.disabled = true;
                clearButton.style.opacity = '0.5';
                clearButton.style.cursor = 'not-allowed';
            }
            
            if (saveButton) {
                saveButton.textContent = '💾 Save Journal';
                saveButton.className = 'btn-primary px-8 py-3 text-lg font-semibold';
            }

            // Update trade item in sidebar to show as pending
            const tradeItem = document.querySelector(`[data-date="${date}"][data-index="${tradeIndex}"]`);
            if (tradeItem) {
                tradeItem.className = tradeItem.className.replace('border-green-500', 'border-gray-600');
            }

            uiComponents.showToast(`✅ Journal data cleared for ${trade.symbol}`, 'success');
            console.log(`✅ Journal data cleared successfully for ${trade.symbol}`);

        } catch (error) {
            console.error('❌ Error clearing journal:', error);
            uiComponents.showToast('Failed to clear journal data. Please try again.', 'error');
        }
    }

    // Fee Calculation Functions
    calculateTradeFees(quantity, feeConfig = null) {
        const config = feeConfig || this.state.settings.feeConfig || {
            commissionPerShare: 0.007,
            minimumCommission: 1.5
        };

        const calculatedFee = quantity * config.commissionPerShare;
        const feePerTransaction = Math.max(calculatedFee, config.minimumCommission);
        
        // Total fees = entry fee + exit fee
        const totalFees = feePerTransaction * 2;
        
        return {
            feePerTransaction: feePerTransaction,
            totalFees: totalFees,
            config: config
        };
    }

    calculateNetPL(grossPL, quantity, feeConfig = null) {
        const fees = this.calculateTradeFees(quantity, feeConfig);
        return grossPL - fees.totalFees;
    }

    updateStatusIndicators(date, tradeIndex) {
        const trade = this.currentTradesByDate[date][tradeIndex];
        if (!trade || !trade.journalData) return;
        
        const journalData = trade.journalData;
        
        // Update each section's status indicator by finding the span elements
        const updateSectionStatus = (sectionName, statusText) => {
            // Find the button that contains this section and update its status span
            const buttons = document.querySelectorAll(`button[onclick*="toggleJournalSection('${sectionName}')"]`);
            buttons.forEach(button => {
                const statusSpan = button.querySelector('.text-gray-400');
                if (statusSpan) {
                    statusSpan.textContent = statusText;
                }
            });
        };
        
        // 1. Identify Setup
        updateSectionStatus('identify', journalData.setupType ? `(${journalData.setupType})` : '(Not set)');
        
        // 2. Position Strength  
        updateSectionStatus('strength', journalData.positionStrength ? `(${journalData.positionStrength})` : '(Not set)');
        
        // 3. Event Type
        updateSectionStatus('event', journalData.eventType ? `(${journalData.eventType})` : '(Not set)');
        
        // 4. Initial Stop
        updateSectionStatus('stop', journalData.initialStop ? `(${journalData.initialStop})` : '(Not set)');
        
        // 5. Add Criteria
        const addCount = journalData.addCriteria && journalData.addCriteria.length || 0;
        updateSectionStatus('addCriteria', addCount > 0 ? `(${addCount} selected)` : '(None selected)');
        
        // 6. Profits
        const profitCount = journalData.profitCriteria && journalData.profitCriteria.length || 0;
        updateSectionStatus('profits', profitCount > 0 ? `(${profitCount} selected)` : '(None selected)');
        
        // 7. Stop Adjustments
        const stopCount = journalData.stopAdjustments && journalData.stopAdjustments.length || 0;
        updateSectionStatus('stopAdjustments', stopCount > 0 ? `(${stopCount} selected)` : '(None selected)');
        
        // 8. Notes
        updateSectionStatus('notes', journalData.additionalNotes ? '(Has notes)' : '(No notes)');
        
        // 9. Screenshot
        updateSectionStatus('screenshot', journalData.screenshot ? '(Has screenshot)' : '(Optional)');
    }

    // Progress Calculation
    calculateJournalProgress(journalData) {
        if (!journalData) return 0;
        
        let completed = 0;
        let total = 7; // Total required sections (Additional Notes is now optional)
        
        // 1. Setup Type
        if (journalData.setupType) completed++;
        
        // 2. Position Strength
        if (journalData.positionStrength) completed++;
        
        // 3. Event Type
        if (journalData.eventType) completed++;
        
        // 4. Initial Stop
        if (journalData.initialStop) completed++;
        
        // 5. Add Criteria (now single-select)
        if (journalData.addCriteria) completed++;
        
        // 6. Profit Criteria (now single-select)
        if (journalData.profitCriteria) completed++;
        
        // 7. Stop Adjustments (now single-select)
        if (journalData.stopAdjustments) completed++;
        
        // Additional Notes and Screenshot are now optional (don't count toward progress)
        
        return Math.round((completed / total) * 100);
    }

    updateProgress(date, tradeIndex) {
        const trade = this.currentTradesByDate[date][tradeIndex];
        if (!trade) return;
        
        const progress = this.calculateJournalProgress(trade.journalData);
        const progressBar = document.getElementById(`progress-bar-${date}-${tradeIndex}`);
        const progressText = document.getElementById(`progress-text-${date}-${tradeIndex}`);
        
        if (progressBar && progressText) {
            progressBar.style.width = `${progress}%`;
            progressText.textContent = `${progress}%`;
            
            // Change color based on progress
            if (progress === 100) {
                progressBar.className = 'bg-gradient-to-r from-green-500 to-green-400 h-2 rounded-full transition-all duration-300';
                progressText.className = 'text-sm font-bold text-green-400';
            } else if (progress >= 75) {
                progressBar.className = 'bg-gradient-to-r from-blue-500 to-green-500 h-2 rounded-full transition-all duration-300';
                progressText.className = 'text-sm font-bold text-blue-400';
            } else if (progress >= 50) {
                progressBar.className = 'bg-gradient-to-r from-yellow-500 to-blue-500 h-2 rounded-full transition-all duration-300';
                progressText.className = 'text-sm font-bold text-yellow-400';
            } else {
                progressBar.className = 'bg-gradient-to-r from-red-500 to-yellow-500 h-2 rounded-full transition-all duration-300';
                progressText.className = 'text-sm font-bold text-red-400';
            }
        }

        // Update completion section elements
        this.updateCompletionSection(date, tradeIndex, progress);
        
        // Update Clear button state
        const clearButton = document.getElementById(`clear-button-${date}-${tradeIndex}`);
        if (clearButton) {
            if (progress === 0) {
                clearButton.disabled = true;
                clearButton.style.opacity = '0.5';
                clearButton.style.cursor = 'not-allowed';
            } else {
                clearButton.disabled = false;
                clearButton.style.opacity = '1';
                clearButton.style.cursor = 'pointer';
            }
        }
        
        // Update sidebar indicator
        this.updateSidebarTradeStatus(date, tradeIndex);
    }

    updateCompletionSection(date, tradeIndex, progress) {
        // Update completion percentage display
        const completionPercentage = document.getElementById(`completion-percentage-${date}-${tradeIndex}`);
        if (completionPercentage) {
            completionPercentage.textContent = `${progress}%`;
            completionPercentage.className = `text-2xl font-bold ${progress === 100 ? 'text-green-400' : 'text-blue-400'}`;
        }

        // Update completion description
        const completionDescription = document.getElementById(`completion-description-${date}-${tradeIndex}`);
        if (completionDescription) {
            completionDescription.textContent = progress === 100 ? 
                'All sections completed - ready to save!' : 
                `Complete ${Math.ceil((100 - progress) / 12.5)} more sections for full journal.`;
        }

        // Update save button
        const saveButton = document.getElementById(`save-button-${date}-${tradeIndex}`);
        if (saveButton) {
            saveButton.textContent = progress === 100 ? '✅ Save Complete Journal' : '💾 Save Journal';
            saveButton.className = `btn-primary px-8 py-3 text-lg font-semibold ${progress === 100 ? 'bg-green-600 hover:bg-green-700' : ''}`;
        }

        // Update tip section
        const tipSection = document.getElementById(`tip-section-${date}-${tradeIndex}`);
        if (tipSection) {
            if (progress < 100) {
                tipSection.innerHTML = `
                    <div class="mt-4 p-3 bg-amber-900/20 border border-amber-500/30 rounded-lg">
                        <div class="text-amber-400 text-sm font-medium">💡 Tip</div>
                        <div class="text-amber-300 text-sm mt-1">
                            You can save incomplete journals as drafts, but completing all sections provides the most valuable insights for analysis.
                        </div>
                    </div>
                `;
            } else {
                tipSection.innerHTML = `
                    <div class="mt-4 p-3 bg-green-900/20 border border-green-500/30 rounded-lg">
                        <div class="text-green-400 text-sm font-medium">🎉 Excellent!</div>
                        <div class="text-green-300 text-sm mt-1">
                            Complete journal ready for deep analysis. This trade will provide maximum insights for your trading improvement.
                        </div>
                    </div>
                `;
            }
        }
    }

    updateSidebarTradeStatus(date, tradeIndex) {
        // This will update the sidebar trade list to show progress
        // For now, we'll just log it - can be enhanced later
        const trade = this.currentTradesByDate[date][tradeIndex];
        if (trade && trade.journalData) {
            const progress = this.calculateJournalProgress(trade.journalData);
            console.log(`Trade ${trade.symbol} progress: ${progress}%`);
        }
    }

    // Screenshot Handling
    handleScreenshotUpload(date, tradeIndex, input) {
        const file = input.files[0];
        if (!file) return;
        
        // Validate file
        if (!file.type.startsWith('image/')) {
            uiComponents.showToast('Please select an image file', 'error');
            return;
        }
        
        if (file.size > 5 * 1024 * 1024) { // 5MB limit
            uiComponents.showToast('Image must be smaller than 5MB', 'error');
            return;
        }
        
        // Convert to base64 for storage
        const reader = new FileReader();
        reader.onload = (e) => {
            const trade = this.currentTradesByDate[date][tradeIndex];
            if (!trade.journalData) trade.journalData = {};
            
            trade.journalData.screenshot = e.target.result;
            trade.journalData.lastUpdated = new Date().toISOString();
            
            // Show preview
            const preview = document.getElementById(`screenshot-preview-${date}-${tradeIndex}`);
            const image = document.getElementById(`screenshot-image-${date}-${tradeIndex}`);
            
            if (preview && image) {
                preview.classList.remove('hidden');
                image.src = e.target.result;
            }
            
            // Update progress
            this.updateProgress(date, tradeIndex);
            this.updateStatusIndicators(date, tradeIndex);
            this.showAutoSaveStatus(date, tradeIndex);
            
            uiComponents.showToast('Screenshot uploaded successfully', 'success');
        };
        
        reader.readAsDataURL(file);
    }

    removeScreenshot(date, tradeIndex) {
        const trade = this.currentTradesByDate[date][tradeIndex];
        if (!trade.journalData) return;
        
        trade.journalData.screenshot = null;
        trade.journalData.lastUpdated = new Date().toISOString();
        
        // Hide preview
        const preview = document.getElementById(`screenshot-preview-${date}-${tradeIndex}`);
        if (preview) {
            preview.classList.add('hidden');
        }
        
        // Clear file input
        const input = document.getElementById(`screenshot-upload-${date}-${tradeIndex}`);
        if (input) {
            input.value = '';
        }
        
        // Update progress
        this.updateProgress(date, tradeIndex);
        this.updateStatusIndicators(date, tradeIndex);
        this.showAutoSaveStatus(date, tradeIndex);
        
        uiComponents.showToast('Screenshot removed', 'success');
    }

    // Execution Data Collection (No Analysis)
    updateExecutionData(date, tradeIndex) {
        const trade = this.currentTradesByDate[date][tradeIndex];
        if (!trade) return;

        const plannedEntry = parseFloat(document.getElementById(`planned-entry-${date}-${tradeIndex}`) && document.getElementById(`planned-entry-${date}-${tradeIndex}`).value) || null;
        const plannedExit = parseFloat(document.getElementById(`planned-exit-${date}-${tradeIndex}`) && document.getElementById(`planned-exit-${date}-${tradeIndex}`).value) || null;

        // Update trade data
        if (!trade.journalData) trade.journalData = {};
        trade.journalData.plannedEntry = plannedEntry;
        trade.journalData.plannedExit = plannedExit;
        trade.journalData.lastUpdated = new Date().toISOString();

        this.updateProgress(date, tradeIndex);
        this.showAutoSaveStatus(date, tradeIndex);
    }

    toggleJournalSection(sectionId) {
        const content = document.getElementById(`${sectionId}-content`);
        const chevron = document.getElementById(`${sectionId}-chevron`);
        
        if (content && chevron) {
            if (content.classList.contains('hidden')) {
                content.classList.remove('hidden');
                chevron.classList.add('rotate-180');
            } else {
                content.classList.add('hidden');
                chevron.classList.remove('rotate-180');
            }
        }
    }

    toggleSection(sectionId) {
        const content = document.getElementById(`${sectionId}-content`);
        const chevron = document.getElementById(`${sectionId}-chevron`);
        
        if (content && chevron) {
            if (content.classList.contains('hidden')) {
                content.classList.remove('hidden');
                chevron.classList.add('rotate-180');
            } else {
                content.classList.add('hidden');
                chevron.classList.remove('rotate-180');
            }
        }
    }

    async saveJournalingConfig() {
        try {
            // Save the journaling configuration
            await firebaseService.saveUserSettings(this.state.settings);
            
            uiComponents.showToast('Journaling configuration saved successfully!', 'success');
            console.log('✅ Journaling configuration saved');
            
        } catch (error) {
            console.error('❌ Error saving journaling configuration:', error);
            uiComponents.showToast('Failed to save journaling configuration', 'error');
        }
    }

    // Journaling Configuration Management Methods
    updateJournalingItem(category, index, field, value) {
        if (!this.state.settings.journalingConfig) {
            this.state.settings.journalingConfig = {};
        }
        if (!this.state.settings.journalingConfig[category]) {
            this.state.settings.journalingConfig[category] = [];
        }
        
        if (this.state.settings.journalingConfig[category][index]) {
            this.state.settings.journalingConfig[category][index][field] = value;
            console.log(`Updated ${category}[${index}].${field} = ${value}`);
        }
    }

    addJournalingItem(category) {
        // Ensure journaling config exists with defaults
        if (!this.state.settings.journalingConfig) {
            this.state.settings.journalingConfig = {
                setupTypes: [
                    { value: 'Elephant', label: '🐘 Elephant', description: 'Large momentum move' },
                    { value: 'Tail', label: '🦎 Tail', description: 'Reversal at extreme' },
                    { value: '180', label: '🔄 180', description: 'Complete reversal pattern' },
                    { value: 'RBI', label: '📈 RBI', description: 'Relative Buying Interest' },
                    { value: 'GBI', label: '📉 GBI', description: 'Relative Selling Interest' },
                    { value: 'NoEvent', label: '🚫 No Event', description: 'Entered without waiting for planned event' }
                ],
                positionStrengths: [
                    { value: '+++', label: '+++ Strong', description: 'Very strong setup' },
                    { value: '++', label: '++ Good', description: 'Good setup' },
                    { value: '+', label: '+ Average', description: 'Average setup' },
                    { value: 'Trap', label: '🪤 Trap', description: 'Trap setup' },
                    { value: '-', label: '- Weak', description: 'Weak setup' },
                    { value: '--', label: '-- Poor', description: 'Poor setup' },
                    { value: '---', label: '--- Bad', description: 'Very bad setup' }
                ],
                eventTypes: [
                    { value: 'Anticipate', label: '🔮 Anticipate', description: 'Entry before confirmation' },
                    { value: 'Confirm', label: '✅ Confirm', description: 'Entry after confirmation' }
                ],
                initialStops: [
                    { value: 'Event', label: '⚡ Event', description: 'Event-based stop' },
                    { value: 'MLPT', label: '📊 MLPT', description: 'Most Likely Profit Target stop' }
                ],
                addCriteria: [
                    { value: 'RBI/GBI', label: 'RBI/GBI (not far from 20)', description: 'Relative interest near 20 level' },
                    { value: 'First PB', label: 'First PB (in top/bottom 50%)', description: 'First pullback in range' }
                ],
                profitCriteria: [
                    { value: 'Three pushes', label: 'Three pushes (before pullback)', description: 'Three momentum pushes' },
                    { value: 'New high/low', label: 'New high/low (after pullback)', description: 'New extreme after pullback' }
                ],
                stopAdjustments: [
                    { value: 'Break even', label: 'Break even (after 3 pushes)', description: 'Move stop to break even' },
                    { value: 'Pivot', label: 'Pivot (after 80% to prior H/L)', description: 'Pivot-based adjustment' },
                    { value: 'Big bar', label: 'Big bar (not far from 20)', description: 'Big bar adjustment' }
                ]
            };
        }
        
        if (!this.state.settings.journalingConfig[category]) {
            this.state.settings.journalingConfig[category] = [];
        }
        
        const newItem = {
            value: '',
            label: '',
            description: ''
        };
        
        this.state.settings.journalingConfig[category].push(newItem);
        
        // Re-render the settings page
        this.renderSettings();
        
        uiComponents.showToast(`New ${category} item added`, 'success');
    }

    removeJournalingItem(category, index) {
        if (this.state.settings.journalingConfig && 
            this.state.settings.journalingConfig[category] && 
            this.state.settings.journalingConfig[category][index]) {
            
            this.state.settings.journalingConfig[category].splice(index, 1);
            
            // Re-render the settings page
            this.renderSettings();
            
            uiComponents.showToast(`${category} item removed`, 'success');
        }
    }

    formatDate(dateString) {
        const date = new Date(dateString);
        return date.toLocaleDateString('en-US', { 
            weekday: 'short', 
            month: 'short', 
            day: 'numeric' 
        });
    }

    async saveAllJournalData() {
        try {
            console.log('🔄 Starting saveAllJournalData...');
            console.log('📊 Current trades data:', this.currentTradesByDate);
            
            // Check authentication
            if (!firebaseService.auth || !firebaseService.auth.currentUser) {
                console.error('❌ User not authenticated');
                alert('Please sign in to save your journal data.');
                return;
            }
            
            console.log('✅ User authenticated:', firebaseService.auth.currentUser.uid);
            
            // Show loading state in main content
            document.getElementById('trade-details-panel').innerHTML = `
                <div class="flex items-center justify-center h-full">
                    <div class="text-center">
                        <div class="loader mx-auto mb-4"></div>
                        <p class="text-gray-400 text-lg">Saving all journal entries...</p>
                    </div>
                </div>
            `;
            
            let savedCount = 0;
            
            // Process all days and their trades
            for (const [date, trades] of Object.entries(this.currentTradesByDate)) {
                console.log(`💾 Saving day ${date} with ${trades.length} trades...`);
                
                // Calculate day totals
                const totalPL = trades.reduce((sum, trade) => sum + (trade.netPL || trade.grossPL || 0), 0);
                
                // Collect day summary (we'll add this feature later)
                const daySummary = ''; // For now, empty

                // Create trading day object
                const tradingDay = {
                    id: date,
                    date: date,
                    trades: trades,
                    totalPL: totalPL,
                    summary: daySummary,
                    journalData: {
                        daySummary: daySummary,
                        completedAt: new Date().toISOString()
                    }
                };

                // Save to Firebase
                await firebaseService.saveTradingDay(tradingDay);
                savedCount++;
                console.log(`✅ Saved day ${date} successfully`);
                
                // Update local state
                const existingDayIndex = this.state.allTradingData.findIndex(day => day.id === date);
                if (existingDayIndex >= 0) {
                    this.state.allTradingData[existingDayIndex] = tradingDay;
                } else {
                    this.state.allTradingData.push(tradingDay);
                }
            }
            
            console.log(`✅ Saved ${savedCount} trading days successfully`);
            
            // Recalculate analytics
            const startingCapital = (this.state.settings.challengeConfig && this.state.settings.challengeConfig.startingCapital) || 50000;
            this.state.analytics = dataProcessor.calculateAnalytics(this.state.allTradingData, startingCapital);

            // Refresh calendar if we're on dashboard
            if (document.getElementById('main-content').innerHTML.includes('Trading Calendar')) {
                this.renderDashboard();
            }

            const totalTrades = Object.values(this.currentTradesByDate).flat().length;
            const journaledTrades = Object.values(this.currentTradesByDate).flat().filter(t => t.journalData && (t.journalData.setup || t.journalData.notes)).length;
            
            uiComponents.showToast(`Journal saved! ${journaledTrades}/${totalTrades} trades journaled`, 'success');

            // Return to dashboard
            this.showPage('dashboard');

        } catch (error) {
            console.error('Error saving journal:', error);
            uiComponents.showToast('Failed to save journal entries', 'error');
        }
    }

    getSettingsHTML() {
        // Return settings HTML with tabbed interface
        return `
            <div class="p-6">
                <div class="mb-8">
                    <h1 class="text-3xl font-bold text-white mb-2">⚙️ Settings</h1>
                    <p class="text-gray-400">Configure your trading journal preferences and parameters</p>
                </div>

                
                <div class="mb-6">
                    <div class="flex space-x-1 bg-gray-800 p-1 rounded-lg">
                        <button id="tab-capital" class="settings-tab active" onclick="app.switchSettingsTab('capital')">
                            <span class="text-lg">💰</span>
                            <span class="ml-2">Capital</span>
                        </button>
                        <button id="tab-challenge" class="settings-tab" onclick="app.switchSettingsTab('challenge')">
                            <span class="text-lg">🎯</span>
                            <span class="ml-2">Challenge</span>
                        </button>
                        <button id="tab-fees" class="settings-tab" onclick="app.switchSettingsTab('fees')">
                            <span class="text-lg">💳</span>
                            <span class="ml-2">Fees</span>
                        </button>
                        <button id="tab-journaling" class="settings-tab" onclick="app.switchSettingsTab('journaling')">
                            <span class="text-lg">📝</span>
                            <span class="ml-2">Journaling</span>
                        </button>
                        <button id="tab-nontrading" class="settings-tab" onclick="app.switchSettingsTab('nontrading')">
                            <span class="text-lg">📅</span>
                            <span class="ml-2">Non-Trading</span>
                        </button>
                    </div>
                </div>

                
                <div class="bg-gray-800 rounded-xl border border-gray-700 p-6">
                    <form id="settings-form">
                        
                        <div id="content-capital" class="tab-content">
                            <div class="mb-6">
                                <h3 class="text-xl font-semibold text-white mb-4 flex items-center">
                                    💰 Capital Configuration
                                </h3>
                                <p class="text-gray-400 text-sm mb-6">Set your initial trading capital amount</p>
                            </div>
                            
                            <div class="max-w-md">
                                <div>
                                    <label class="form-label" for="startingCapital">Starting Capital ($)</label>
                                    <input type="number" id="startingCapital" class="form-input" 
                                           value="${this.state.settings.challengeConfig && this.state.settings.challengeConfig.startingCapital || 50000}"
                                           placeholder="50000">
                                    <div class="text-xs text-gray-400 mt-2">
                                        💡 This is your initial trading capital amount used for calculating returns and drawdowns
                                    </div>
                                </div>
                            </div>
                        </div>

                        
                        <div id="content-challenge" class="tab-content hidden">
                            <div class="mb-6">
                                <h3 class="text-xl font-semibold text-white mb-4 flex items-center">
                                    🎯 Challenge Configuration
                                </h3>
                                <p class="text-gray-400 text-sm mb-6">Configure your prop firm challenge rules and targets</p>
                            </div>
                            
                            <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div>
                                    <label class="form-label" for="profitTarget">Profit Target ($)</label>
                                    <input type="number" id="profitTarget" class="form-input" 
                                           value="${this.state.settings.challengeConfig && this.state.settings.challengeConfig.profitTarget || ''}"
                                           placeholder="5000">
                                    <div class="text-xs text-gray-400 mt-1">Target profit to pass challenge</div>
                                </div>
                                <div>
                                    <label class="form-label" for="maxDailyDrawdown">Max Daily Drawdown ($)</label>
                                    <input type="number" id="maxDailyDrawdown" class="form-input" 
                                           value="${this.state.settings.challengeConfig && this.state.settings.challengeConfig.maxDailyDrawdown || ''}"
                                           placeholder="2500">
                                    <div class="text-xs text-gray-400 mt-1">Maximum loss allowed in a single day</div>
                                </div>
                                <div>
                                    <label class="form-label" for="maxTotalDrawdown">Max Total Drawdown ($)</label>
                                    <input type="number" id="maxTotalDrawdown" class="form-input" 
                                           value="${this.state.settings.challengeConfig && this.state.settings.challengeConfig.maxTotalDrawdown || ''}"
                                           placeholder="3000">
                                    <div class="text-xs text-gray-400 mt-1">Maximum total loss from peak</div>
                                </div>
                                <div>
                                    <label class="form-label" for="minTradingDays">Minimum Trading Days</label>
                                    <input type="number" id="minTradingDays" class="form-input" 
                                           value="${this.state.settings.challengeConfig && this.state.settings.challengeConfig.minTradingDays || ''}"
                                           placeholder="10">
                                    <div class="text-xs text-gray-400 mt-1">Minimum days required to trade</div>
                                </div>
                            </div>
                        </div>

                        
                        <div id="content-fees" class="tab-content hidden">
                            <div class="mb-6">
                                <h3 class="text-xl font-semibold text-white mb-4 flex items-center">
                                    💳 Fee Configuration
                                </h3>
                                <p class="text-gray-400 text-sm mb-6">Configure commission and fees for accurate Net P&L calculation</p>
                            </div>
                            
                            <div class="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                                <div>
                                    <label class="form-label" for="commissionPerShare">Commission per Share ($)</label>
                                    <input type="number" step="0.001" id="commissionPerShare" class="form-input" 
                                           value="${this.state.settings.feeConfig && this.state.settings.feeConfig.commissionPerShare || 0.007}"
                                           placeholder="0.007">
                                    <div class="text-xs text-gray-400 mt-1">Default: $0.007 per share (TEFS Account)</div>
                                </div>
                                <div>
                                    <label class="form-label" for="minimumCommission">Minimum Commission per Ticket ($)</label>
                                    <input type="number" step="0.01" id="minimumCommission" class="form-input" 
                                           value="${this.state.settings.feeConfig && this.state.settings.feeConfig.minimumCommission || 1.5}"
                                           placeholder="1.5">
                                    <div class="text-xs text-gray-400 mt-1">Default: $1.5 minimum per transaction</div>
                                </div>
                            </div>
                            
                            <div class="p-4 bg-blue-900/20 border border-blue-500/30 rounded-lg">
                                <div class="text-blue-400 text-sm font-medium mb-2">💡 Fee Calculation Examples:</div>
                                <div class="text-sm text-gray-300 space-y-1">
                                    <div>• <strong>100 shares trade:</strong> max(100 × $0.007, $1.5) = $1.5 per entry/exit = <strong>$3.00 total</strong></div>
                                    <div>• <strong>300 shares trade:</strong> max(300 × $0.007, $1.5) = $2.10 per entry/exit = <strong>$4.20 total</strong></div>
                                    <div>• <strong>500 shares trade:</strong> max(500 × $0.007, $1.5) = $3.50 per entry/exit = <strong>$7.00 total</strong></div>
                                    <div class="mt-2 text-blue-300 font-medium">Net P&L = Gross P&L - Total Fees</div>
                                </div>
                            </div>
                        </div>

                        
                        <div id="content-journaling" class="tab-content hidden">
                            <div class="mb-6">
                                <h3 class="text-xl font-semibold text-white mb-4 flex items-center">
                                    📝 Journaling Configuration
                                </h3>
                                <p class="text-gray-400 text-sm mb-6">Customize your journaling categories and options</p>
                            </div>
                            
                            ${this.renderJournalingConfig()}
                        </div>

                        
                        <div id="content-nontrading" class="tab-content hidden">
                            <div class="mb-6">
                                <h3 class="text-xl font-semibold text-white mb-4 flex items-center">
                                    📅 Non-Trading Reasons
                                </h3>
                                <p class="text-gray-400 text-sm mb-6">Configure reasons for days when you didn't trade</p>
                            </div>
                            
                            <div class="border border-gray-600 rounded-lg">
                                <div class="p-4 border-b border-gray-600 bg-gray-800">
                                    <div class="flex justify-between items-center">
                                        <span class="text-sm text-gray-400">Manage your non-trading reasons</span>
                                        <button type="button" onclick="event.stopPropagation(); event.preventDefault(); console.log('🚀 BUTTON CLICKED - Calling addNonTradingReason'); app.addNonTradingReason(); return false;" class="btn-secondary text-sm">+ Add Reason</button>
                                    </div>
                                </div>
                                <div class="p-4 space-y-2 max-h-60 overflow-y-auto">
                                    ${(this.state.settings.nonTradingReasons || defaultConfigs.nonTradingReasons || []).map((reason, index) => `
                                        <div class="flex items-center justify-between p-3 bg-gray-700 rounded-lg">
                                            <div class="flex-1 grid grid-cols-3 gap-3">
                                                <input type="text" value="${reason.value}" onchange="app.updateNonTradingReason(${index}, 'value', this.value)" class="form-input text-sm" placeholder="Value">
                                                <input type="text" value="${reason.label}" onchange="app.updateNonTradingReason(${index}, 'label', this.value)" class="form-input text-sm" placeholder="Label">
                                                <input type="text" value="${reason.description}" onchange="app.updateNonTradingReason(${index}, 'description', this.value)" class="form-input text-sm" placeholder="Description">
                                            </div>
                                            <button onclick="app.removeNonTradingReason(${index})" class="ml-3 text-red-400 hover:text-red-300 p-1">
                                                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path>
                                                </svg>
                                            </button>
                                        </div>
                                    `).join('')}
                                </div>
                            </div>
                        </div>

                        
                        <div class="mt-8 pt-6 border-t border-gray-700 text-right">
                            <button type="submit" class="btn-primary px-8 py-3">
                                💾 Save Settings
                            </button>
                        </div>
                    </form>
                </div>
            </div>

            <style>
                .settings-tab {
                    flex: 1;
                    padding: 12px 16px;
                    text-align: center;
                    background: transparent;
                    color: #9CA3AF;
                    border: none;
                    border-radius: 6px;
                    cursor: pointer;
                    transition: all 0.2s;
                    font-size: 14px;
                    font-weight: 500;
                }
                
                .settings-tab:hover {
                    background: #374151;
                    color: #E5E7EB;
                }
                
                .settings-tab.active {
                    background: #1F2937;
                    color: #FFFFFF;
                    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.3);
                }
                
                .tab-content {
                    animation: fadeIn 0.3s ease-in-out;
                }
                
                @keyframes fadeIn {
                    from { opacity: 0; transform: translateY(10px); }
                    to { opacity: 1; transform: translateY(0); }
                }
            </style>
        `;
    }
    renderJournalingConfig() {
        return `
            <div class="space-y-4">
                
                <div class="border border-gray-600 rounded-lg">
                    <button onclick="app.toggleSection('setupTypes')" class="w-full flex items-center justify-between p-4 text-left hover:bg-gray-700 transition-colors">
                        <div class="flex items-center">
                            <span class="text-lg">🎯</span>
                            <span class="ml-3 font-medium text-white">Setup Types</span>
                            <span class="ml-2 text-sm text-gray-400">(${(this.state.settings.journalingConfig && this.state.settings.journalingConfig.setupTypes || [
                                { value: 'Elephant', label: '🐘 Elephant', description: 'Large momentum move' },
                                { value: 'Tail', label: '🦎 Tail', description: 'Reversal at extreme' },
                                { value: '180', label: '🔄 180', description: 'Complete reversal pattern' },
                                { value: 'RBI', label: '📈 RBI', description: 'Relative Buying Interest' },
                                { value: 'GBI', label: '📉 GBI', description: 'Relative Selling Interest' },
                                { value: 'No Event', label: '❌ No Event', description: 'No clear setup' }
                            ]).length} items)</span>
                        </div>
                        <svg id="setupTypes-chevron" class="w-5 h-5 text-gray-400 transform transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"></path>
                        </svg>
                    </button>
                    <div id="setupTypes-content" class="hidden p-4 border-t border-gray-600 bg-gray-800">
                        <div class="flex justify-between items-center mb-4">
                            <span class="text-sm text-gray-400">Manage your setup types</span>
                            <button onclick="app.addJournalingItem('setupTypes')" class="btn-secondary text-sm">+ Add</button>
                        </div>
                        <div class="space-y-2 max-h-60 overflow-y-auto">
                            ${(this.state.settings.journalingConfig && this.state.settings.journalingConfig.setupTypes || [
                                { value: 'Elephant', label: '🐘 Elephant', description: 'Large momentum move' },
                                { value: 'Tail', label: '🦎 Tail', description: 'Reversal at extreme' },
                                { value: '180', label: '🔄 180', description: 'Complete reversal pattern' },
                                { value: 'RBI', label: '📈 RBI', description: 'Relative Buying Interest' },
                                { value: 'GBI', label: '📉 GBI', description: 'Relative Selling Interest' },
                                { value: 'No Event', label: '❌ No Event', description: 'No clear setup' }
                            ]).map((item, index) => `
                                <div class="flex items-center justify-between p-3 bg-gray-700 rounded-lg">
                                    <div class="flex-1 grid grid-cols-3 gap-3">
                                        <input type="text" value="${item.value}" onchange="app.updateJournalingItem('setupTypes', ${index}, 'value', this.value)" class="form-input text-sm" placeholder="Value">
                                        <input type="text" value="${item.label}" onchange="app.updateJournalingItem('setupTypes', ${index}, 'label', this.value)" class="form-input text-sm" placeholder="Label">
                                        <input type="text" value="${item.description}" onchange="app.updateJournalingItem('setupTypes', ${index}, 'description', this.value)" class="form-input text-sm" placeholder="Description">
                                    </div>
                                    <button onclick="app.removeJournalingItem('setupTypes', ${index})" class="ml-3 text-red-400 hover:text-red-300 p-1">
                                        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path>
                                        </svg>
                                    </button>
                                </div>
                            `).join('')}
                        </div>
                    </div>
                </div>

                
                <div class="border border-gray-600 rounded-lg">
                    <button onclick="app.toggleSection('positionStrengths')" class="w-full flex items-center justify-between p-4 text-left hover:bg-gray-700 transition-colors">
                        <div class="flex items-center">
                            <span class="text-lg">💪</span>
                            <span class="ml-3 font-medium text-white">Position Strengths</span>
                            <span class="ml-2 text-sm text-gray-400">(${(this.state.settings.journalingConfig && this.state.settings.journalingConfig.positionStrengths || [
                                { value: '+++', label: '+++ Strong', description: 'Very strong setup' },
                                { value: '++', label: '++ Good', description: 'Good setup' },
                                { value: '+', label: '+ Weak', description: 'Weak setup' },
                                { value: '0', label: '0 Neutral', description: 'Neutral setup' },
                                { value: '-', label: '- Poor', description: 'Poor setup' },
                                { value: '--', label: '-- Bad', description: 'Bad setup' },
                                { value: '---', label: '--- Terrible', description: 'Terrible setup' }
                            ]).length} items)</span>
                        </div>
                        <svg id="positionStrengths-chevron" class="w-5 h-5 text-gray-400 transform transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"></path>
                        </svg>
                    </button>
                    <div id="positionStrengths-content" class="hidden p-4 border-t border-gray-600 bg-gray-800">
                        <div class="flex justify-between items-center mb-4">
                            <span class="text-sm text-gray-400">Manage your position strengths</span>
                            <button onclick="app.addJournalingItem('positionStrengths')" class="btn-secondary text-sm">+ Add</button>
                        </div>
                        <div class="space-y-2 max-h-60 overflow-y-auto">
                            ${(this.state.settings.journalingConfig && this.state.settings.journalingConfig.positionStrengths || [
                                { value: '+++', label: '+++ Strong', description: 'Very strong setup' },
                                { value: '++', label: '++ Good', description: 'Good setup' },
                                { value: '+', label: '+ Weak', description: 'Weak setup' },
                                { value: '0', label: '0 Neutral', description: 'Neutral setup' },
                                { value: '-', label: '- Poor', description: 'Poor setup' },
                                { value: '--', label: '-- Bad', description: 'Bad setup' },
                                { value: '---', label: '--- Terrible', description: 'Terrible setup' }
                            ]).map((item, index) => `
                                <div class="flex items-center justify-between p-3 bg-gray-700 rounded-lg">
                                    <div class="flex-1 grid grid-cols-3 gap-3">
                                        <input type="text" value="${item.value}" onchange="app.updateJournalingItem('positionStrengths', ${index}, 'value', this.value)" class="form-input text-sm" placeholder="Value">
                                        <input type="text" value="${item.label}" onchange="app.updateJournalingItem('positionStrengths', ${index}, 'label', this.value)" class="form-input text-sm" placeholder="Label">
                                        <input type="text" value="${item.description}" onchange="app.updateJournalingItem('positionStrengths', ${index}, 'description', this.value)" class="form-input text-sm" placeholder="Description">
                                    </div>
                                    <button onclick="app.removeJournalingItem('positionStrengths', ${index})" class="ml-3 text-red-400 hover:text-red-300 p-1">
                                        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path>
                                        </svg>
                                    </button>
                                </div>
                            `).join('')}
                        </div>
                    </div>
                </div>

                
                <div class="border border-gray-600 rounded-lg">
                    <button onclick="app.toggleSection('eventTypes')" class="w-full flex items-center justify-between p-4 text-left hover:bg-gray-700 transition-colors">
                        <div class="flex items-center">
                            <span class="text-lg">⚡</span>
                            <span class="ml-3 font-medium text-white">Event Types</span>
                            <span class="ml-2 text-sm text-gray-400">(${(this.state.settings.journalingConfig && this.state.settings.journalingConfig.eventTypes || [
                                { value: 'Anticipate', label: '🔮 Anticipate', description: 'Entry before confirmation' },
                                { value: 'Confirm', label: '✅ Confirm', description: 'Entry after confirmation' }
                            ]).length} items)</span>
                        </div>
                        <svg id="eventTypes-chevron" class="w-5 h-5 text-gray-400 transform transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"></path>
                        </svg>
                    </button>
                    <div id="eventTypes-content" class="hidden p-4 border-t border-gray-600 bg-gray-800">
                        <div class="flex justify-between items-center mb-4">
                            <span class="text-sm text-gray-400">Manage your event types</span>
                            <button onclick="app.addJournalingItem('eventTypes')" class="btn-secondary text-sm">+ Add</button>
                        </div>
                        <div class="space-y-2 max-h-60 overflow-y-auto">
                            ${(this.state.settings.journalingConfig && this.state.settings.journalingConfig.eventTypes || [
                                { value: 'Anticipate', label: '🔮 Anticipate', description: 'Entry before confirmation' },
                                { value: 'Confirm', label: '✅ Confirm', description: 'Entry after confirmation' }
                            ]).map((item, index) => `
                                <div class="flex items-center justify-between p-3 bg-gray-700 rounded-lg">
                                    <div class="flex-1 grid grid-cols-3 gap-3">
                                        <input type="text" value="${item.value}" onchange="app.updateJournalingItem('eventTypes', ${index}, 'value', this.value)" class="form-input text-sm" placeholder="Value">
                                        <input type="text" value="${item.label}" onchange="app.updateJournalingItem('eventTypes', ${index}, 'label', this.value)" class="form-input text-sm" placeholder="Label">
                                        <input type="text" value="${item.description}" onchange="app.updateJournalingItem('eventTypes', ${index}, 'description', this.value)" class="form-input text-sm" placeholder="Description">
                                    </div>
                                    <button onclick="app.removeJournalingItem('eventTypes', ${index})" class="ml-3 text-red-400 hover:text-red-300 p-1">
                                        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path>
                                        </svg>
                                    </button>
                                </div>
                            `).join('')}
                        </div>
                    </div>
                </div>

                
                <div class="border border-gray-600 rounded-lg">
                    <button onclick="app.toggleSection('initialStops')" class="w-full flex items-center justify-between p-4 text-left hover:bg-gray-700 transition-colors">
                        <div class="flex items-center">
                            <span class="text-lg">🛑</span>
                            <span class="ml-3 font-medium text-white">Initial Stops</span>
                            <span class="ml-2 text-sm text-gray-400">(${(this.state.settings.journalingConfig && this.state.settings.journalingConfig.initialStops || [
                                { value: 'Event', label: '⚡ Event', description: 'Event-based stop' },
                                { value: 'MLPT', label: '📊 MLPT', description: 'Most Likely Profit Target stop' }
                            ]).length} items)</span>
                        </div>
                        <svg id="initialStops-chevron" class="w-5 h-5 text-gray-400 transform transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"></path>
                        </svg>
                    </button>
                    <div id="initialStops-content" class="hidden p-4 border-t border-gray-600 bg-gray-800">
                        <div class="flex justify-between items-center mb-4">
                            <span class="text-sm text-gray-400">Manage your initial stops</span>
                            <button onclick="app.addJournalingItem('initialStops')" class="btn-secondary text-sm">+ Add</button>
                        </div>
                        <div class="space-y-2 max-h-60 overflow-y-auto">
                            ${(this.state.settings.journalingConfig && this.state.settings.journalingConfig.initialStops || [
                                { value: 'Event', label: '⚡ Event', description: 'Event-based stop' },
                                { value: 'MLPT', label: '📊 MLPT', description: 'Most Likely Profit Target stop' }
                            ]).map((item, index) => `
                                <div class="flex items-center justify-between p-3 bg-gray-700 rounded-lg">
                                    <div class="flex-1 grid grid-cols-3 gap-3">
                                        <input type="text" value="${item.value}" onchange="app.updateJournalingItem('initialStops', ${index}, 'value', this.value)" class="form-input text-sm" placeholder="Value">
                                        <input type="text" value="${item.label}" onchange="app.updateJournalingItem('initialStops', ${index}, 'label', this.value)" class="form-input text-sm" placeholder="Label">
                                        <input type="text" value="${item.description}" onchange="app.updateJournalingItem('initialStops', ${index}, 'description', this.value)" class="form-input text-sm" placeholder="Description">
                                    </div>
                                    <button onclick="app.removeJournalingItem('initialStops', ${index})" class="ml-3 text-red-400 hover:text-red-300 p-1">
                                        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path>
                                        </svg>
                                    </button>
                                </div>
                            `).join('')}
                        </div>
                    </div>
                </div>

                
                <div class="border border-gray-600 rounded-lg">
                    <button onclick="app.toggleSection('addCriteria')" class="w-full flex items-center justify-between p-4 text-left hover:bg-gray-700 transition-colors">
                        <div class="flex items-center">
                            <span class="text-lg">➕</span>
                            <span class="ml-3 font-medium text-white">Add Criteria</span>
                            <span class="ml-2 text-sm text-gray-400">(${(this.state.settings.journalingConfig && this.state.settings.journalingConfig.addCriteria || [
                                { value: 'RBI/GBI', label: 'RBI/GBI (not far from 20)', description: 'Relative interest near 20 level' },
                                { value: 'First PB', label: 'First PB (in top/bottom 50%)', description: 'First pullback in range' }
                            ]).length} items)</span>
                        </div>
                        <svg id="addCriteria-chevron" class="w-5 h-5 text-gray-400 transform transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"></path>
                        </svg>
                    </button>
                    <div id="addCriteria-content" class="hidden p-4 border-t border-gray-600 bg-gray-800">
                        <div class="flex justify-between items-center mb-4">
                            <span class="text-sm text-gray-400">Manage your add criteria</span>
                            <button onclick="app.addJournalingItem('addCriteria')" class="btn-secondary text-sm">+ Add</button>
                        </div>
                        <div class="space-y-2 max-h-60 overflow-y-auto">
                            ${(this.state.settings.journalingConfig && this.state.settings.journalingConfig.addCriteria || [
                                { value: 'RBI/GBI', label: 'RBI/GBI (not far from 20)', description: 'Relative interest near 20 level' },
                                { value: 'First PB', label: 'First PB (in top/bottom 50%)', description: 'First pullback in range' }
                            ]).map((item, index) => `
                                <div class="flex items-center justify-between p-3 bg-gray-700 rounded-lg">
                                    <div class="flex-1 grid grid-cols-3 gap-3">
                                        <input type="text" value="${item.value}" onchange="app.updateJournalingItem('addCriteria', ${index}, 'value', this.value)" class="form-input text-sm" placeholder="Value">
                                        <input type="text" value="${item.label}" onchange="app.updateJournalingItem('addCriteria', ${index}, 'label', this.value)" class="form-input text-sm" placeholder="Label">
                                        <input type="text" value="${item.description}" onchange="app.updateJournalingItem('addCriteria', ${index}, 'description', this.value)" class="form-input text-sm" placeholder="Description">
                                    </div>
                                    <button onclick="app.removeJournalingItem('addCriteria', ${index})" class="ml-3 text-red-400 hover:text-red-300 p-1">
                                        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path>
                                        </svg>
                                    </button>
                                </div>
                            `).join('')}
                        </div>
                    </div>
                </div>

                
                <div class="border border-gray-600 rounded-lg">
                    <button onclick="app.toggleSection('profitCriteria')" class="w-full flex items-center justify-between p-4 text-left hover:bg-gray-700 transition-colors">
                        <div class="flex items-center">
                            <span class="text-lg">💰</span>
                            <span class="ml-3 font-medium text-white">Profit Criteria</span>
                            <span class="ml-2 text-sm text-gray-400">(${(this.state.settings.journalingConfig && this.state.settings.journalingConfig.profitCriteria || [
                                { value: 'Three pushes', label: 'Three pushes (before pullback)', description: 'Three momentum pushes' },
                                { value: 'New high/low', label: 'New high/low (after pullback)', description: 'New extreme after pullback' }
                            ]).length} items)</span>
                        </div>
                        <svg id="profitCriteria-chevron" class="w-5 h-5 text-gray-400 transform transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"></path>
                        </svg>
                    </button>
                    <div id="profitCriteria-content" class="hidden p-4 border-t border-gray-600 bg-gray-800">
                        <div class="flex justify-between items-center mb-4">
                            <span class="text-sm text-gray-400">Manage your profit criteria</span>
                            <button onclick="app.addJournalingItem('profitCriteria')" class="btn-secondary text-sm">+ Add</button>
                        </div>
                        <div class="space-y-2 max-h-60 overflow-y-auto">
                            ${(this.state.settings.journalingConfig && this.state.settings.journalingConfig.profitCriteria || [
                                { value: 'Three pushes', label: 'Three pushes (before pullback)', description: 'Three momentum pushes' },
                                { value: 'New high/low', label: 'New high/low (after pullback)', description: 'New extreme after pullback' }
                            ]).map((item, index) => `
                                <div class="flex items-center justify-between p-3 bg-gray-700 rounded-lg">
                                    <div class="flex-1 grid grid-cols-3 gap-3">
                                        <input type="text" value="${item.value}" onchange="app.updateJournalingItem('profitCriteria', ${index}, 'value', this.value)" class="form-input text-sm" placeholder="Value">
                                        <input type="text" value="${item.label}" onchange="app.updateJournalingItem('profitCriteria', ${index}, 'label', this.value)" class="form-input text-sm" placeholder="Label">
                                        <input type="text" value="${item.description}" onchange="app.updateJournalingItem('profitCriteria', ${index}, 'description', this.value)" class="form-input text-sm" placeholder="Description">
                                    </div>
                                    <button onclick="app.removeJournalingItem('profitCriteria', ${index})" class="ml-3 text-red-400 hover:text-red-300 p-1">
                                        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path>
                                        </svg>
                                    </button>
                                </div>
                            `).join('')}
                        </div>
                    </div>
                </div>

                
                <div class="border border-gray-600 rounded-lg">
                    <button onclick="app.toggleSection('stopAdjustments')" class="w-full flex items-center justify-between p-4 text-left hover:bg-gray-700 transition-colors">
                        <div class="flex items-center">
                            <span class="text-lg">🔧</span>
                            <span class="ml-3 font-medium text-white">Stop Adjustments</span>
                            <span class="ml-2 text-sm text-gray-400">(${(this.state.settings.journalingConfig && this.state.settings.journalingConfig.stopAdjustments || [
                                { value: 'Break even', label: 'Break even (after 3 pushes)', description: 'Move stop to break even' },
                                { value: 'Pivot', label: 'Pivot (after 80% to prior H/L)', description: 'Pivot-based adjustment' },
                                { value: 'Trail', label: 'Trail (dynamic trailing stop)', description: 'Dynamic trailing stop' }
                            ]).length} items)</span>
                        </div>
                        <svg id="stopAdjustments-chevron" class="w-5 h-5 text-gray-400 transform transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"></path>
                        </svg>
                    </button>
                    <div id="stopAdjustments-content" class="hidden p-4 border-t border-gray-600 bg-gray-800">
                        <div class="flex justify-between items-center mb-4">
                            <span class="text-sm text-gray-400">Manage your stop adjustments</span>
                            <button onclick="app.addJournalingItem('stopAdjustments')" class="btn-secondary text-sm">+ Add</button>
                        </div>
                        <div class="space-y-2 max-h-60 overflow-y-auto">
                            ${(this.state.settings.journalingConfig && this.state.settings.journalingConfig.stopAdjustments || [
                                { value: 'Break even', label: 'Break even (after 3 pushes)', description: 'Move stop to break even' },
                                { value: 'Pivot', label: 'Pivot (after 80% to prior H/L)', description: 'Pivot-based adjustment' },
                                { value: 'Trail', label: 'Trail (dynamic trailing stop)', description: 'Dynamic trailing stop' }
                            ]).map((item, index) => `
                                <div class="flex items-center justify-between p-3 bg-gray-700 rounded-lg">
                                    <div class="flex-1 grid grid-cols-3 gap-3">
                                        <input type="text" value="${item.value}" onchange="app.updateJournalingItem('stopAdjustments', ${index}, 'value', this.value)" class="form-input text-sm" placeholder="Value">
                                        <input type="text" value="${item.label}" onchange="app.updateJournalingItem('stopAdjustments', ${index}, 'label', this.value)" class="form-input text-sm" placeholder="Label">
                                        <input type="text" value="${item.description}" onchange="app.updateJournalingItem('stopAdjustments', ${index}, 'description', this.value)" class="form-input text-sm" placeholder="Description">
                                    </div>
                                    <button onclick="app.removeJournalingItem('stopAdjustments', ${index})" class="ml-3 text-red-400 hover:text-red-300 p-1">
                                        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path>
                                        </svg>
                                    </button>
                                </div>
                            `).join('')}
                        </div>
                    </div>
                </div>

                <div class="mt-6 text-center">
                    <button onclick="app.saveJournalingConfig()" class="btn-primary">💾 Save Journaling Config</button>
                </div>
            </div>
        `;
    }

    switchSettingsTab(tabName) {
        // Save the active tab state
        this.state.activeSettingsTab = tabName;
        
        // Remove active class from all tabs
        document.querySelectorAll('.settings-tab').forEach(tab => {
            tab.classList.remove('active');
        });
        
        // Hide all tab content
        document.querySelectorAll('.tab-content').forEach(content => {
            content.classList.add('hidden');
        });
        
        // Activate selected tab
        const tabElement = document.getElementById(`tab-${tabName}`);
        const contentElement = document.getElementById(`content-${tabName}`);
        
        if (tabElement && contentElement) {
            tabElement.classList.add('active');
            contentElement.classList.remove('hidden');
        }
    }

    // Non-Trading Reasons Management
    addNonTradingReason() {
        console.log('🚀 ADD REASON BUTTON CLICKED - Starting function');
        
        try {
            console.log('🔍 Current state.settings.nonTradingReasons:', this.state.settings.nonTradingReasons);
            console.log('🔍 Is array?', Array.isArray(this.state.settings.nonTradingReasons));
            console.log('🔍 defaultConfigs.nonTradingReasons:', defaultConfigs.nonTradingReasons);
            console.log('🔍 defaultConfigs type:', typeof defaultConfigs.nonTradingReasons);
            
            // Ensure nonTradingReasons is always an array
            if (!Array.isArray(this.state.settings.nonTradingReasons)) {
                console.log('🔧 Initializing nonTradingReasons array');
                this.state.settings.nonTradingReasons = Array.isArray(defaultConfigs.nonTradingReasons) 
                    ? [...defaultConfigs.nonTradingReasons] 
                    : [];
                console.log('🔧 After initialization:', this.state.settings.nonTradingReasons.length, 'items');
            }
            
            const newReason = {
                value: 'custom_reason',
                label: '❓ Custom Reason',
                description: 'Enter your custom reason description'
            };
            
            console.log('➕ Adding new reason:', newReason);
            
            // Add the new reason
            this.state.settings.nonTradingReasons.push(newReason);
            console.log('➕ After push, total reasons:', this.state.settings.nonTradingReasons.length);
            
            // Save current active tab before re-rendering
            console.log('💾 Setting active tab to non-trading-reasons');
            this.state.activeSettingsTab = 'non-trading-reasons';
            
            console.log('🔄 About to call renderSettings()');
            // Re-render settings while preserving the active tab
            this.renderSettings();
            console.log('🔄 renderSettings() completed');
            
            // Show success message
            console.log('🎉 Showing success toast');
            uiComponents.showToast('New non-trading reason added', 'success');
            
            console.log('✅ Non-trading reason added successfully');
            
        } catch (error) {
            console.error('❌ Error adding non-trading reason:', error);
            console.error('❌ Error stack:', error.stack);
            uiComponents.showToast('Error adding reason. Please try again.', 'error');
        }
        
        console.log('🏁 ADD REASON FUNCTION COMPLETED');
    }

    updateNonTradingReason(index, field, value) {
        if (this.state.settings.nonTradingReasons && this.state.settings.nonTradingReasons[index]) {
            this.state.settings.nonTradingReasons[index][field] = value;
            console.log(`Updated non-trading reason[${index}].${field} = ${value}`);
        }
    }

    removeNonTradingReason(index) {
        if (this.state.settings.nonTradingReasons && this.state.settings.nonTradingReasons[index]) {
            this.state.settings.nonTradingReasons.splice(index, 1);
            this.renderSettings();
            uiComponents.showToast('Non-trading reason removed', 'success');
        }
    }

    async getTradingCalendarHTML() {
        console.log('🎨 Calendar: Loading ONLY from Trade Log database');
        
        // Load completed journals first to determine which month to show
        console.log('📊 Loading Trade Log for calendar display...');
        const journalsResult = await this.getCompletedJournalsDirectly();
        
        // Get current month/year or from state if navigating
        const currentDate = new Date();
        let displayMonth = this.state.calendarMonth !== undefined ? this.state.calendarMonth : currentDate.getMonth();
        let displayYear = this.state.calendarYear !== undefined ? this.state.calendarYear : currentDate.getFullYear();
        
        // If no specific month set and we have trading data, show the latest trading month
        if (this.state.calendarMonth === undefined && journalsResult.success && journalsResult.trades.length > 0) {
            const latestTradeDate = journalsResult.trades
                .map(t => new Date(t.date))
                .sort((a, b) => b - a)[0]; // Sort descending, get latest
            
            displayMonth = latestTradeDate.getMonth();
            displayYear = latestTradeDate.getFullYear();
            
            console.log('📅 Auto-selected month with trading data:', {
                latestTradeDate: latestTradeDate.toISOString().split('T')[0],
                displayMonth: displayMonth,
                displayYear: displayYear
            });
        }
        
        // Get first day of month and number of days
        const firstDay = new Date(displayYear, displayMonth, 1);
        const lastDay = new Date(displayYear, displayMonth + 1, 0);
        const daysInMonth = lastDay.getDate();
        
        // Adjust for Monday start (0=Sunday, 1=Monday, etc.)
        let startingDayOfWeek = firstDay.getDay();
        startingDayOfWeek = startingDayOfWeek === 0 ? 6 : startingDayOfWeek - 1; // Convert to Monday=0, Sunday=6
        
        // Month names
        const monthNames = ['January', 'February', 'March', 'April', 'May', 'June',
                           'July', 'August', 'September', 'October', 'November', 'December'];
        
        // Get trading data for display month
        const monthKey = `${displayYear}-${String(displayMonth + 1).padStart(2, '0')}`;
        const tradingDays = {};
        const dayProfits = {};
        const journaledDays = {};
        const nonTradingDays = JSON.parse(localStorage.getItem('nonTradingDays') || '{}');
        
        // Check if we have any trading data at all
        let hasAnyTradingData = Object.keys(this.currentTradesByDate || {}).length > 0;
        
        // Find the first trading day to determine program start
        let firstTradingDay = null;
        if (hasAnyTradingData) {
            const allTradingDates = Object.keys(this.currentTradesByDate || {}).sort();
            if (allTradingDates.length > 0) {
                firstTradingDay = new Date(allTradingDates[0]);
            }
        }
        
        // Find months with trading data for navigation hints
        const tradingMonths = new Set();
        Object.keys(this.currentTradesByDate || {}).forEach(dateStr => {
            const date = new Date(dateStr);
            const monthKey = `${date.getFullYear()}-${date.getMonth()}`;
            tradingMonths.add(monthKey);
        });
        
        // Load completed journals from Firebase to populate calendar
        console.log('📊 Loading completed journals for calendar display...');
        // journalsResult already loaded above, no need to reload
        
        // Analyze trading data for current display month
        if (journalsResult.success && journalsResult.trades.length > 0) {
            console.log('📊 Found', journalsResult.trades.length, 'completed journals for calendar');
            console.log('📊 First trade details:', journalsResult.trades[0]);
            hasAnyTradingData = true;
            
            // Process completed journals to populate calendar data
            journalsResult.trades.forEach(trade => {
                const tradeDate = trade.date; // Should be in YYYY-MM-DD format
                console.log('📅 Processing trade:', {
                    date: tradeDate,
                    symbol: trade.symbol,
                    pnl: trade.pnl,
                    rawDate: trade.date
                });
                
                const tradeDateObj = new Date(tradeDate);
                const tradeMonth = tradeDateObj.getMonth();
                const tradeYear = tradeDateObj.getFullYear();
                
                console.log('📅 Date parsing:', {
                    originalDate: tradeDate,
                    parsedMonth: tradeMonth,
                    parsedYear: tradeYear,
                    displayMonth: displayMonth,
                    displayYear: displayYear,
                    monthMatch: tradeMonth === displayMonth,
                    yearMatch: tradeYear === displayYear
                });
                
                // Add to trading months for navigation
                const monthKey = `${tradeYear}-${tradeMonth}`;
                tradingMonths.add(monthKey);
                
                // Only process trades for the current display month
                if (tradeMonth === displayMonth && tradeYear === displayYear) {
                    const day = tradeDateObj.getDate();
                    console.log('📅 MATCH! Adding trade to calendar day:', day, 'P&L:', trade.pnl);
                    tradingDays[day] = true;
                    
                    // Initialize day P&L if not exists
                    if (!dayProfits[day]) {
                        dayProfits[day] = 0;
                    }
                    
                    // Add to day's P&L (trade.pnl should already be net P&L)
                    dayProfits[day] += parseFloat(trade.pnl || 0);
                    
                    // Mark as journaled (completed journals are always journaled)
                    journaledDays[day] = true;
                } else {
                    console.log('📅 NO MATCH - Trade not in current month/year');
                }
            });
            
            // Find first trading day from all completed journals
            const allTradingDates = journalsResult.trades.map(t => t.date).sort();
            if (allTradingDates.length > 0) {
                // Use UTC date to avoid timezone issues
                const firstDateStr = allTradingDates[0]; // "2025-07-29"
                const [year, month, day] = firstDateStr.split('-').map(Number);
                firstTradingDay = new Date(year, month - 1, day); // Use local date constructor
                console.log('📅 First trading day calculation:', {
                    firstDateStr: firstDateStr,
                    firstTradingDay: firstTradingDay,
                    firstTradingDayISO: firstTradingDay.toISOString(),
                    localString: firstTradingDay.toDateString()
                });
            }
            
            console.log('📊 Final calendar data:', {
                displayMonth: displayMonth,
                displayYear: displayYear,
                tradingDays: Object.keys(tradingDays),
                dayProfits: dayProfits,
                journaledDays: Object.keys(journaledDays)
            });
        } else if (hasAnyTradingData) {
            // Fallback to CSV upload data if no completed journals
            console.log('📊 No completed journals found, using CSV upload data...');
            Object.entries(this.currentTradesByDate || {}).forEach(([dateStr, trades]) => {
                const date = new Date(dateStr);
                if (date.getMonth() === displayMonth && date.getFullYear() === displayYear) {
                    const day = date.getDate();
                    tradingDays[day] = true;
                    
                    // Calculate day's Net P&L
                    const dayNetPL = trades.reduce((sum, trade) => {
                        return sum + this.calculateNetPL(trade.grossPL || 0, trade.quantity);
                    }, 0);
                    dayProfits[day] = dayNetPL;
                    
                    // Check if day is fully journaled
                    const allJournaled = trades.every(trade => 
                        trade.journalData && 
                        trade.journalData.setupType && 
                        trade.journalData.positionStrength
                    );
                    journaledDays[day] = allJournaled;
                }
            });
        }
        
        // Helper function to check if day is weekend (Saturday = 6, Sunday = 0)
        const isWeekend = (year, month, day) => {
            // Create date object - month is 0-indexed, day is 1-indexed
            const date = new Date(year, month, day);
            const dayOfWeek = date.getDay();
            // In JavaScript: Sunday = 0, Monday = 1, ..., Saturday = 6
            // European weekend: Saturday (6) and Sunday (0)
            return dayOfWeek === 0 || dayOfWeek === 6;
        };
        
        // Check if current display month has trading data
        const currentMonthHasData = `${displayYear}-${displayMonth}` in [...tradingMonths];
        
        // Generate navigation buttons
        const prevMonth = displayMonth === 0 ? 11 : displayMonth - 1;
        const prevYear = displayMonth === 0 ? displayYear - 1 : displayYear;
        const nextMonth = displayMonth === 11 ? 0 : displayMonth + 1;
        const nextYear = displayMonth === 11 ? displayYear + 1 : displayYear;
        
        const prevMonthHasData = tradingMonths.has(`${prevYear}-${prevMonth}`);
        const nextMonthHasData = tradingMonths.has(`${nextYear}-${nextMonth}`);
        
        // Generate beautiful calendar HTML
        let calendarHTML = `
            <div class="mt-8">
                
                <div class="bg-gradient-to-r from-blue-600 to-blue-700 rounded-xl p-6 mb-6 shadow-lg">
                    <div class="flex items-center justify-between">
                        <div class="flex items-center space-x-4">
                            <button onclick="app.navigateCalendar(${prevMonth}, ${prevYear})" 
                                    class="p-3 bg-white bg-opacity-20 hover:bg-opacity-30 rounded-lg transition-all duration-200 backdrop-filter backdrop-blur-sm ${prevMonthHasData ? 'text-white' : 'text-gray-300'}">
                                <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7"></path>
                                </svg>
                            </button>
                            <h2 class="text-2xl font-bold text-white">📅 Trading Calendar - ${monthNames[displayMonth]} ${displayYear}</h2>
                        <button onclick="app.navigateCalendar(${nextMonth}, ${nextYear})" 
                                class="p-2 bg-gray-700 hover:bg-gray-600 rounded-lg transition-colors ${nextMonthHasData ? 'text-blue-400' : 'text-gray-400'}">
                            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"></path>
                            </svg>
                        </button>
                        <button onclick="app.goToToday()" 
                                class="px-3 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition-colors text-sm font-medium">
                            Today
                        </button>
                    </div>
                    
                    ${hasAnyTradingData ? `
                    <div class="flex items-center space-x-4 text-sm">
                        <div class="flex items-center">
                            <div class="w-3 h-3 bg-blue-500 rounded mr-2"></div>
                            <span class="text-gray-300">Traded & Journaled</span>
                        </div>
                        <div class="flex items-center">
                            <div class="w-3 h-3 bg-orange-500 rounded mr-2"></div>
                            <span class="text-gray-300">Traded (Need Journal)</span>
                        </div>
                        <div class="flex items-center">
                            <div class="w-3 h-3 bg-yellow-500 rounded mr-2"></div>
                            <span class="text-gray-300">No Data (Weekday)</span>
                        </div>
                        <div class="flex items-center">
                            <div class="w-3 h-3 bg-red-500 rounded mr-2"></div>
                            <span class="text-gray-300">Didn't Trade</span>
                        </div>
                        <div class="flex items-center">
                            <div class="w-3 h-3 bg-gray-500 rounded mr-2"></div>
                            <span class="text-gray-300">Weekend/Pre-Trading</span>
                        </div>
                    </div>
                    ` : `
                    <div class="text-sm text-gray-400">
                        Upload your first CSV to see trading data
                    </div>
                    `}
                </div>
                
                ${prevMonthHasData || nextMonthHasData ? `
                <div class="mb-4 text-center text-sm text-blue-400">
                    ${prevMonthHasData ? `← ${monthNames[prevMonth]} has trading data` : ''}
                    ${prevMonthHasData && nextMonthHasData ? ' | ' : ''}
                    ${nextMonthHasData ? `${monthNames[nextMonth]} has trading data →` : ''}
                </div>
                ` : ''}
                
                <div class="grid grid-cols-7 gap-2 mb-4">
                    <div class="text-center text-gray-400 font-semibold py-3 text-sm">MON</div>
                    <div class="text-center text-gray-400 font-semibold py-3 text-sm">TUE</div>
                    <div class="text-center text-gray-400 font-semibold py-3 text-sm">WED</div>
                    <div class="text-center text-gray-400 font-semibold py-3 text-sm">THU</div>
                    <div class="text-center text-gray-400 font-semibold py-3 text-sm">FRI</div>
                    <div class="text-center text-gray-400 font-semibold py-3 text-sm">SAT</div>
                    <div class="text-center text-gray-400 font-semibold py-3 text-sm">SUN</div>
                </div>
                
                
                <div class="grid grid-cols-7 gap-2 w-full">
        `;
        
        // Add empty cells for days before month starts
        for (let i = 0; i < startingDayOfWeek; i++) {
            calendarHTML += '<div class="calendar-day"></div>';
        }
        
        console.log('🔍 Before day loop - Calendar data state:', {
            tradingDays: tradingDays,
            dayProfits: dayProfits,
            journaledDays: journaledDays,
            hasAnyTradingData: hasAnyTradingData,
            tradingDays29: tradingDays[29],
            dayProfits29: dayProfits[29]
        });
        
        // Add days of the month
        for (let day = 1; day <= daysInMonth; day++) {
            const dateStr = `${displayYear}-${String(displayMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            const dayKey = `${monthKey}-${String(day).padStart(2, '0')}`;
            const isCurrentMonth = displayMonth === currentDate.getMonth() && displayYear === currentDate.getFullYear();
            const isPastDay = day <= currentDate.getDate() && isCurrentMonth;
            const isToday = day === currentDate.getDate() && isCurrentMonth;
            // Create date objects for this calendar day
            const dayDate = new Date(displayYear, displayMonth, day); // Use same format as firstTradingDay
            // For weekend detection, use the actual calendar day
            const weekend = isWeekend(displayYear, displayMonth, day);
            
            // Check if this day is before the first trading day (pre-trading period)
            const isPreTradingDay = firstTradingDay && dayDate < firstTradingDay;
            
            let dayClass = 'bg-gray-700 text-gray-300'; // Default: neutral gray
            let dayStatus = 'neutral';
            let borderClass = '';
            let clickAction = '';
            let dayLabel = day.toString();
            
            // Debug day 29 specifically
            if (day === 29) {
                console.log('🔍 Day 29 detailed debug:', {
                    day: day,
                    hasAnyTradingData: hasAnyTradingData,
                    tradingDaysHas29: tradingDays.hasOwnProperty(29),
                    tradingDays29: tradingDays[29],
                    dayProfits29: dayProfits[29],
                    journaledDays29: journaledDays[29],
                    isPreTradingDay: isPreTradingDay,
                    weekend: weekend
                });
            }
            
            if (!hasAnyTradingData) {
                // No trading data at all - show pure calendar
                if (weekend) {
                    dayClass = 'bg-gray-500 text-gray-400';
                    dayLabel = `<span class="text-xs">×</span><br>${day}`;
                } else {
                    dayClass = 'bg-gray-700 text-gray-300';
                }
            } else {
                // We have trading data - apply logic
                if (isPreTradingDay) {
                    // Before first trading day - show as inactive
                    if (weekend) {
                        dayClass = 'bg-gray-500 text-gray-400';
                        dayLabel = `<span class="text-xs">×</span><br>${day}`;
                    } else {
                        dayClass = 'bg-gray-600 text-gray-400';
                        dayLabel = `<span class="text-xs">×</span><br>${day}`;
                    }
                    dayStatus = 'pre-trading';
                } else if (tradingDays[day]) {
                    // Day has trading data from Trade Log
                    if (day === 29) {
                        console.log('🔍 Day 29 FOUND in tradingDays!', {
                            tradingDays: tradingDays[day],
                            dayProfits: dayProfits[day],
                            journaledDays: journaledDays[day]
                        });
                    }
                    if (journaledDays[day]) {
                        // Fully journaled
                        dayClass = 'bg-blue-600 hover:bg-blue-500 cursor-pointer text-white';
                        dayStatus = 'journaled';
                        clickAction = `onclick="app.goToTradingDay('${dateStr}')"`;
                    } else {
                        // Traded but needs journaling - changed to orange for better visibility
                        dayClass = 'bg-orange-600 hover:bg-orange-500 cursor-pointer text-white';
                        dayStatus = 'needs-journal';
                        dayLabel = `${day}<br><span class="text-xs">Journal</span>`;
                        clickAction = `onclick="app.goToTradingDay('${dateStr}')"`;
                    }
                    
                    // Add P&L border
                    if (dayProfits[day] !== undefined) {
                        if (dayProfits[day] > 0) {
                            borderClass = 'border-2 border-green-400';
                        } else if (dayProfits[day] < 0) {
                            borderClass = 'border-2 border-red-400';
                        }
                    }
                } else if (nonTradingDays[dayKey]) {
                    // Marked as didn't trade
                    dayClass = 'bg-red-600 hover:bg-red-500 cursor-pointer text-white';
                    dayStatus = 'no-trade';
                    clickAction = `onclick="app.showNonTradingInfo('${dateStr}', '${nonTradingDays[dayKey].label}')"`;
                } else if (weekend) {
                    // Weekend - always gray with X
                    dayClass = 'bg-gray-500 text-gray-400';
                    dayLabel = `<span class="text-xs">×</span><br>${day}`;
                    dayStatus = 'weekend';
                } else if (isPastDay || !isCurrentMonth) {
                    // Past weekday with no data - yellow (clickable)
                    dayClass = 'bg-yellow-600 hover:bg-yellow-500 cursor-pointer text-white';
                    dayStatus = 'no-data';
                    clickAction = `onclick="app.handleNoDataDay('${dateStr}')"`;
                } else {
                    // Future day - neutral gray
                    dayClass = 'bg-gray-700 text-gray-300';
                    dayStatus = 'future';
                }
            }
            
            calendarHTML += `
                <div class="calendar-day rounded-xl transition-all duration-300 hover:transform hover:-translate-y-1 hover:shadow-lg ${dayClass} ${borderClass} ${clickAction ? 'cursor-pointer' : ''}" 
                     ${clickAction}>
                    <div class="p-3 h-20 flex flex-col justify-center items-center">
                        ${dayLabel}
                    </div>
                </div>
            `;
        }
        
        calendarHTML += `
                </div>
                
                ${hasAnyTradingData ? `
                
                <div class="mt-4 text-xs text-gray-400">
                    <div class="grid grid-cols-2 md:grid-cols-3 gap-2">
                        <div>🟢 Green border = Profitable day</div>
                        <div>🔴 Red border = Loss day</div>
                        <div>📝 "Journal" = Click to journal trades</div>
                    </div>
                </div>
                ` : `
                <div class="mt-4 text-center text-gray-400 text-sm">
                    📊 Upload your CSV file to start tracking your trading days
                </div>
                `}
            </div>
        `;
        
        return calendarHTML;
    }

    handleNoDataDay(dateStr) {
        const modalHTML = `
            <div class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50" id="noDataModal">
                <div class="bg-gray-800 rounded-xl border border-gray-700 p-6 max-w-md w-full mx-4">
                    <h3 class="text-xl font-bold text-white mb-4">📅 ${dateStr}</h3>
                    <p class="text-gray-300 mb-6">What happened on this day?</p>
                    
                    <div class="space-y-3 mb-6">
                        <button onclick="app.showNonTradingReasons('${dateStr}')" class="w-full p-3 bg-red-600 hover:bg-red-500 text-white rounded-lg transition-colors text-left">
                            ❌ I didn't trade
                        </button>
                        <button onclick="app.showUploadOption('${dateStr}')" class="w-full p-3 bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition-colors text-left">
                            📊 I forgot to journal (upload CSV)
                        </button>
                    </div>
                    
                    <div class="flex justify-end space-x-3">
                        <button onclick="app.closeNoDataModal()" class="px-4 py-2 bg-gray-600 hover:bg-gray-500 text-white rounded-lg transition-colors">
                            Cancel
                        </button>
                    </div>
                </div>
            </div>
        `;

        document.body.insertAdjacentHTML('beforeend', modalHTML);
    }

    showNonTradingReasons(dateStr) {
        // Get reasons from settings or use defaults
        const configuredReasons = this.state.settings.nonTradingReasons || [];
        const defaultReasons = defaultConfigs.nonTradingReasons || [];
        
        // Hardcoded fallback reasons if config doesn't load
        const fallbackReasons = [
            { value: 'no-setup', label: '🔍 No Setup', description: 'No valid trading setups found' },
            { value: 'market-conditions', label: '📊 Poor Market Conditions', description: 'Market too choppy or unclear' },
            { value: 'personal', label: '👤 Personal Reasons', description: 'Personal commitments or issues' },
            { value: 'risk-management', label: '⚠️ Risk Management', description: 'Already at risk limits' },
            { value: 'technical-issues', label: '💻 Technical Issues', description: 'Platform or connection problems' },
            { value: 'news-events', label: '📰 Major News/Events', description: 'Waiting for major announcements' },
            { value: 'emotional-state', label: '🧠 Emotional State', description: 'Not in right mindset to trade' },
            { value: 'holiday', label: '🏖️ Holiday/Vacation', description: 'Away or taking a break' },
            { value: 'study-day', label: '📚 Study/Research Day', description: 'Focused on learning and analysis' },
            { value: 'other', label: '❓ Other', description: 'Custom reason (specify below)' }
        ];
        
        // Use configured reasons first, then default reasons, then fallback
        let reasons = configuredReasons;
        if (reasons.length === 0) {
            reasons = defaultReasons.length > 0 ? defaultReasons : fallbackReasons;
        }
        
        console.log('🔍 Non-trading reasons debug:', {
            configuredReasons: configuredReasons.length,
            defaultReasons: defaultReasons.length,
            fallbackReasons: fallbackReasons.length,
            finalReasons: reasons.length,
            defaultConfigsKeys: Object.keys(defaultConfigs),
            hasNonTradingReasons: 'nonTradingReasons' in defaultConfigs,
            nonTradingReasonsType: typeof defaultConfigs.nonTradingReasons,
            firstReason: reasons[0]
        });
        
        const reasonsHTML = reasons.map(reason => `
            <button onclick="app.selectNonTradingReason('${dateStr}', '${reason.value}', '${reason.label}')" 
                    class="w-full p-3 bg-gray-700 hover:bg-gray-600 text-white rounded-lg transition-colors text-left mb-2">
                ${reason.label}
                <div class="text-sm text-gray-400 mt-1">${reason.description}</div>
            </button>
        `).join('');

        document.getElementById('noDataModal').innerHTML = `
            <div class="bg-gray-800 rounded-xl border border-gray-700 p-6 max-w-md w-full mx-4">
                <h3 class="text-xl font-bold text-white mb-4">❌ Why didn't you trade on ${dateStr}?</h3>
                
                <div class="space-y-2 mb-6 max-h-60 overflow-y-auto">
                    ${reasonsHTML}
                </div>
                
                
                <div class="mb-4">
                    <label class="block text-sm text-gray-400 mb-2">Or enter custom reason:</label>
                    <input type="text" id="customReason" placeholder="Enter your reason..." 
                           class="w-full p-2 bg-gray-700 border border-gray-600 rounded text-white placeholder-gray-400">
                </div>
                
                <div class="flex justify-between space-x-3">
                    <button onclick="app.handleNoDataDay('${dateStr}')" 
                            class="px-4 py-2 bg-gray-600 hover:bg-gray-500 text-white rounded-lg transition-colors">
                        Back
                    </button>
                    <button onclick="app.saveCustomNonTradingReason('${dateStr}')" 
                            class="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition-colors">
                        Save Custom
                    </button>
                </div>
            </div>
        `;
    }

    selectNonTradingReason(dateStr, value, label) {
        this.saveNonTradingDay(dateStr, value, label);
    }

    saveCustomNonTradingReason(dateStr) {
        const customReason = document.getElementById('customReason').value.trim();
        if (!customReason) {
            uiComponents.showToast('Please enter a reason', 'warning');
            return;
        }
        
        this.saveNonTradingDay(dateStr, 'custom', `❓ ${customReason}`);
    }

    showUploadOption(dateStr) {
        document.getElementById('noDataModal').innerHTML = `
            <div class="bg-gray-800 rounded-xl border border-gray-700 p-6 max-w-md w-full mx-4">
                <h3 class="text-xl font-bold text-white mb-4">📊 Upload CSV for ${dateStr}</h3>
                <p class="text-gray-300 mb-6">Upload your trading data for this date to journal your trades.</p>
                
                
                <div class="border-2 border-dashed border-blue-600 rounded-lg p-6 text-center mb-6 hover:border-blue-500 transition-colors">
                    <input type="file" id="forgottenDateUpload" accept=".csv,.html" class="hidden" 
                           onchange="app.handleForgottenDateUpload('${dateStr}', this)">
                    <label for="forgottenDateUpload" class="cursor-pointer">
                        <svg class="w-12 h-12 mx-auto mb-4 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"></path>
                        </svg>
                        <div class="text-white font-medium mb-2">Click to Upload CSV</div>
                        <div class="text-sm text-gray-400">
                            Select your trading data file for ${dateStr}
                        </div>
                    </label>
                </div>
                
                <div class="text-xs text-gray-500 mb-6">
                    <p class="mb-2">📋 Supported formats:</p>
                    <ul class="list-disc list-inside space-y-1">
                        <li>CSV files from your broker</li>
                        <li>HTML files from trading platforms</li>
                    </ul>
                </div>
                
                <div class="flex justify-between space-x-3">
                    <button onclick="app.handleNoDataDay('${dateStr}')" 
                            class="px-4 py-2 bg-gray-600 hover:bg-gray-500 text-white rounded-lg transition-colors">
                        Back
                    </button>
                    <button onclick="app.closeNoDataModal()" 
                            class="px-4 py-2 bg-gray-600 hover:bg-gray-500 text-white rounded-lg transition-colors">
                        Cancel
                    </button>
                </div>
            </div>
        `;
    }

    handleForgottenDateUpload(dateStr, input) {
        const file = input.files[0];
        if (!file) return;

        console.log('📊 Smart forgotten date upload:', {
            targetDate: dateStr,
            fileName: file.name,
            fileSize: file.size,
            fileType: file.type
        });

        // Close the modal first
        this.closeNoDataModal();
        
        // Show processing message
        uiComponents.showToast(`📊 Processing ${file.name} for ${dateStr}...`, 'info');
        
        // Store the target date for smart filtering
        this.targetDateForUpload = dateStr;
        
        // Set up the uploaded files state correctly
        if (!this.state.uploadedFiles) {
            this.state.uploadedFiles = {};
        }
        this.state.uploadedFiles.positionHistory = file;
        
        // Process the file using the existing upload logic
        this.processFiles();
    }

    // Override the handleParsedData to filter by target date when doing forgotten date upload
    async handleParsedDataForSpecificDate(data, targetDate) {
        try {
            console.log('🎯 Smart filtering for target date:', targetDate);
            
            // Process all data first
            const validTransactions = data.filter(row => {
                return row && (row['Position ID'] || row['Instrument'] || row['Symbol']);
            });

            console.log('📋 Valid transactions before date filtering:', validTransactions.length);

            const allTrades = dataProcessor.buildCompleteTrades(validTransactions);
            console.log('🔨 All trades built:', allTrades.length);

            // Filter trades to only include the target date
            const targetDateObj = new Date(targetDate);
            const targetDateStr = targetDateObj.toISOString().split('T')[0]; // YYYY-MM-DD format

            const tradesForTargetDate = allTrades.filter(trade => {
                const tradeDate = trade.entryDate; // This should be in YYYY-MM-DD format
                const matches = tradeDate === targetDateStr;
                
                console.log('🔍 Date comparison:', {
                    tradeDate: tradeDate,
                    targetDate: targetDateStr,
                    matches: matches,
                    symbol: trade.symbol
                });
                
                return matches;
            });

            console.log('🎯 Trades filtered for target date:', {
                targetDate: targetDateStr,
                totalTrades: allTrades.length,
                filteredTrades: tradesForTargetDate.length,
                trades: tradesForTargetDate.map(t => ({ symbol: t.symbol, date: t.entryDate }))
            });

            // Close the processing modal first
            uiComponents.closeModal();

            if (tradesForTargetDate.length === 0) {
                // Show a proper modal with close button when no trades found
                const noTradesModal = `
                    <div class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50" id="noTradesFoundModal">
                        <div class="bg-gray-800 rounded-xl border border-gray-700 p-6 max-w-md w-full mx-4">
                            <h3 class="text-xl font-bold text-white mb-4">❌ No Trades Found</h3>
                            <div class="mb-6">
                                <p class="text-gray-300 mb-4">No trades found for <strong>${targetDate}</strong> in the uploaded CSV.</p>
                                <div class="bg-blue-900/30 border border-blue-600 rounded-lg p-4">
                                    <p class="text-blue-400 text-sm mb-2">📊 CSV Summary:</p>
                                    <ul class="text-sm text-gray-300 space-y-1">
                                        <li>• Total trades found: ${allTrades.length}</li>
                                        <li>• Date range: ${allTrades.length > 0 ? `${allTrades[0].entryDate} to ${allTrades[allTrades.length-1].entryDate}` : 'No trades'}</li>
                                        <li>• Target date: ${targetDateStr}</li>
                                    </ul>
                                </div>
                            </div>
                            
                            <div class="flex justify-between space-x-3">
                                <button onclick="app.closeNoTradesFoundModal(); app.handleNoDataDay('${targetDate}')" 
                                        class="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition-colors">
                                    Try Different Date
                                </button>
                                <button onclick="app.closeNoTradesFoundModal()" 
                                        class="px-4 py-2 bg-gray-600 hover:bg-gray-500 text-white rounded-lg transition-colors">
                                    Close
                                </button>
                            </div>
                        </div>
                    </div>
                `;
                
                document.body.insertAdjacentHTML('beforeend', noTradesModal);
                
                // Clear the target date flag
                this.targetDateForUpload = null;
                return;
            }

            // Group the filtered trades by date (should only be one date)
            const tradesByDate = dataProcessor.groupTradesByDate(tradesForTargetDate);
            
            // Set up the state for journaling this specific date
            this.state.daysToProcess = Object.entries(tradesByDate).map(([date, trades]) => ({
                date: date,
                trades: trades,
                isNew: true // Always treat forgotten dates as new
            }));

            console.log('📊 Days to process for target date:', this.state.daysToProcess);

            // Clear the target date flag
            this.targetDateForUpload = null;

            // Show success message
            uiComponents.showToast(
                `✅ Found ${tradesForTargetDate.length} trades for ${targetDate}`, 
                'success'
            );

            // Start journaling directly for this date
            if (this.state.daysToProcess.length > 0) {
                this.startJournalingForDay(targetDateStr);
            }

        } catch (error) {
            console.error('❌ Smart date filtering error:', error);
            
            // Close the processing modal
            uiComponents.closeModal();
            
            // Show error modal with close button
            const errorModal = `
                <div class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50" id="errorModal">
                    <div class="bg-gray-800 rounded-xl border border-gray-700 p-6 max-w-md w-full mx-4">
                        <h3 class="text-xl font-bold text-red-400 mb-4">❌ Processing Error</h3>
                        <div class="mb-6">
                            <p class="text-gray-300 mb-4">Error processing trades for the selected date:</p>
                            <div class="bg-red-900/30 border border-red-600 rounded-lg p-4">
                                <p class="text-red-400 text-sm">${error.message}</p>
                            </div>
                        </div>
                        
                        <div class="flex justify-end">
                            <button onclick="app.closeErrorModal()" 
                                    class="px-4 py-2 bg-gray-600 hover:bg-gray-500 text-white rounded-lg transition-colors">
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            `;
            
            document.body.insertAdjacentHTML('beforeend', errorModal);
            
            // Clear the target date flag
            this.targetDateForUpload = null;
        }
    }

    closeNoTradesFoundModal() {
        const modal = document.getElementById('noTradesFoundModal');
        if (modal) {
            modal.remove();
        }
    }

    closeErrorModal() {
        const modal = document.getElementById('errorModal');
        if (modal) {
            modal.remove();
        }
    }

    saveNonTradingDay(dateStr, reason, label) {
        const nonTradingDays = JSON.parse(localStorage.getItem('nonTradingDays') || '{}');
        const date = new Date(dateStr);
        const dayKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
        
        nonTradingDays[dayKey] = {
            reason: reason,
            label: label,
            date: dateStr,
            timestamp: new Date().toISOString()
        };
        
        localStorage.setItem('nonTradingDays', JSON.stringify(nonTradingDays));
        
        this.closeNoDataModal();
        this.renderDashboard(); // Refresh calendar
        
        uiComponents.showToast(`✅ Marked ${dateStr} as: ${label}`, 'success');
    }

    closeNoDataModal() {
        const modal = document.getElementById('noDataModal');
        if (modal) {
            modal.remove();
        }
    }

    async goToTradingDay(dateStr) {
        console.log('📅 Opening trading day view for:', dateStr);
        
        // Load completed journals for this specific date
        const journalsResult = await this.getCompletedJournalsDirectly();
        
        if (!journalsResult.success) {
            uiComponents.showToast('Error loading trading day data', 'error');
            return;
        }
        
        // Filter trades for this specific date
        const dayTrades = journalsResult.trades.filter(trade => trade.date === dateStr);
        
        console.log('📊 Trades found for', dateStr, ':', dayTrades.length);
        
        if (dayTrades.length === 0) {
            uiComponents.showToast(`No trades found for ${dateStr}`, 'warning');
            return;
        }
        
        // Calculate day statistics
        const dayStats = {
            totalTrades: dayTrades.length,
            totalPL: dayTrades.reduce((sum, trade) => sum + parseFloat(trade.pnl || 0), 0),
            winningTrades: dayTrades.filter(trade => parseFloat(trade.pnl || 0) > 0).length,
            losingTrades: dayTrades.filter(trade => parseFloat(trade.pnl || 0) < 0).length,
            winRate: 0,
            avgWin: 0,
            avgLoss: 0,
            largestWin: 0,
            largestLoss: 0
        };
        
        // Calculate win rate
        if (dayStats.totalTrades > 0) {
            dayStats.winRate = (dayStats.winningTrades / dayStats.totalTrades) * 100;
        }
        
        // Calculate average wins/losses
        const winners = dayTrades.filter(trade => parseFloat(trade.pnl || 0) > 0);
        const losers = dayTrades.filter(trade => parseFloat(trade.pnl || 0) < 0);
        
        if (winners.length > 0) {
            dayStats.avgWin = winners.reduce((sum, trade) => sum + parseFloat(trade.pnl || 0), 0) / winners.length;
            dayStats.largestWin = Math.max(...winners.map(trade => parseFloat(trade.pnl || 0)));
        }
        
        if (losers.length > 0) {
            dayStats.avgLoss = losers.reduce((sum, trade) => sum + parseFloat(trade.pnl || 0), 0) / losers.length;
            dayStats.largestLoss = Math.min(...losers.map(trade => parseFloat(trade.pnl || 0)));
        }
        
        // Set up the day view state
        this.state.currentPage = 'trading-day';
        this.state.selectedDate = dateStr;
        this.state.dayTrades = dayTrades;
        this.state.dayStats = dayStats;
        
        // Render the trading day view
        this.renderTradingDayView();
    }

    renderTradingDayView() {
        const mainContent = document.getElementById('main-content');
        const dateStr = this.state.selectedDate;
        const trades = this.state.dayTrades;
        const stats = this.state.dayStats;
        
        // Format date for display
        const date = new Date(dateStr);
        const formattedDate = date.toLocaleDateString('en-US', { 
            weekday: 'long', 
            year: 'numeric', 
            month: 'long', 
            day: 'numeric' 
        });
        
        // Generate trades HTML
        const tradesHTML = trades.map(trade => {
            const pnl = parseFloat(trade.pnl || 0);
            const pnlClass = pnl >= 0 ? 'text-green-400' : 'text-red-400';
            const pnlIcon = pnl >= 0 ? '📈' : '📉';
            
            return `
                <div class="bg-gray-800 rounded-lg border border-gray-700 p-4 hover:border-gray-600 transition-colors">
                    <div class="flex justify-between items-start mb-3">
                        <div>
                            <h3 class="text-lg font-bold text-white">${trade.symbol}</h3>
                            <p class="text-gray-400 text-sm">${trade.side} • ${trade.quantity} shares</p>
                        </div>
                        <div class="text-right">
                            <div class="text-lg font-bold ${pnlClass}">
                                ${pnlIcon} ${pnl >= 0 ? '+' : ''}$${pnl.toFixed(2)}
                            </div>
                            <p class="text-gray-400 text-sm">${trade.entryTime} - ${trade.exitTime}</p>
                        </div>
                    </div>
                    
                    <div class="grid grid-cols-2 gap-4 mb-3">
                        <div>
                            <p class="text-gray-400 text-xs">Entry Price</p>
                            <p class="text-white font-medium">$${parseFloat(trade.entryPrice || 0).toFixed(2)}</p>
                        </div>
                        <div>
                            <p class="text-gray-400 text-xs">Exit Price</p>
                            <p class="text-white font-medium">$${parseFloat(trade.exitPrice || 0).toFixed(2)}</p>
                        </div>
                    </div>
                    
                    <div class="border-t border-gray-700 pt-3">
                        <div class="grid grid-cols-2 gap-4 text-sm">
                            <div>
                                <span class="text-gray-400">Setup:</span>
                                <span class="text-blue-400 ml-2">${trade.journalSetupType || 'N/A'}</span>
                            </div>
                            <div>
                                <span class="text-gray-400">Strength:</span>
                                <span class="text-yellow-400 ml-2">${trade.journalPositionStrength || 'N/A'}</span>
                            </div>
                        </div>
                        <div class="mt-2">
                            <span class="text-gray-400">Duration:</span>
                            <span class="text-white ml-2">${trade.holdDurationMinutes || 0} minutes</span>
                        </div>
                    </div>
                    
                    <div class="mt-3 flex justify-end">
                        <button onclick="app.viewTradeDetails('${trade.id}')" 
                                class="px-3 py-1 bg-blue-600 hover:bg-blue-500 text-white text-sm rounded transition-colors">
                            View Details
                        </button>
                    </div>
                </div>
            `;
        }).join('');
        
        mainContent.innerHTML = `
            <div class="max-w-6xl mx-auto p-6">
                
                <div class="flex items-center justify-between mb-6">
                    <div>
                        <h1 class="text-3xl font-bold text-white mb-2">📅 ${formattedDate}</h1>
                        <p class="text-gray-400">Trading day analysis and insights</p>
                    </div>
                    <button onclick="app.showPage('dashboard')" 
                            class="px-4 py-2 bg-gray-600 hover:bg-gray-500 text-white rounded-lg transition-colors">
                        ← Back to Calendar
                    </button>
                </div>
                
                
                <div class="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
                    <div class="bg-gray-800 rounded-lg border border-gray-700 p-4">
                        <h3 class="text-gray-400 text-sm font-medium mb-1">Total Trades</h3>
                        <p class="text-2xl font-bold text-white">${stats.totalTrades}</p>
                    </div>
                    <div class="bg-gray-800 rounded-lg border border-gray-700 p-4">
                        <h3 class="text-gray-400 text-sm font-medium mb-1">Total P&L</h3>
                        <p class="text-2xl font-bold ${stats.totalPL >= 0 ? 'text-green-400' : 'text-red-400'}">
                            ${stats.totalPL >= 0 ? '+' : ''}$${stats.totalPL.toFixed(2)}
                        </p>
                    </div>
                    <div class="bg-gray-800 rounded-lg border border-gray-700 p-4">
                        <h3 class="text-gray-400 text-sm font-medium mb-1">Win Rate</h3>
                        <p class="text-2xl font-bold text-white">${stats.winRate.toFixed(1)}%</p>
                        <p class="text-xs text-gray-400">${stats.winningTrades}W / ${stats.losingTrades}L</p>
                    </div>
                    <div class="bg-gray-800 rounded-lg border border-gray-700 p-4">
                        <h3 class="text-gray-400 text-sm font-medium mb-1">Avg Win/Loss</h3>
                        <p class="text-sm text-green-400">+$${stats.avgWin.toFixed(2)}</p>
                        <p class="text-sm text-red-400">$${stats.avgLoss.toFixed(2)}</p>
                    </div>
                </div>
                
                
                <div class="mb-8">
                    <h2 class="text-xl font-bold text-white mb-4">📊 Trades (${trades.length})</h2>
                    <div class="space-y-4">
                        ${tradesHTML}
                    </div>
                </div>
                
                
                <div class="bg-gray-800 rounded-lg border border-gray-700 p-6">
                    <h2 class="text-xl font-bold text-white mb-4">💡 Day Insights</h2>
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div>
                            <h3 class="text-lg font-medium text-white mb-2">Performance</h3>
                            <ul class="space-y-2 text-sm">
                                <li class="text-gray-300">
                                    <span class="text-gray-400">Best Trade:</span> 
                                    ${stats.largestWin > 0 ? `+$${stats.largestWin.toFixed(2)}` : 'No winners'}
                                </li>
                                <li class="text-gray-300">
                                    <span class="text-gray-400">Worst Trade:</span> 
                                    ${stats.largestLoss < 0 ? `$${stats.largestLoss.toFixed(2)}` : 'No losers'}
                                </li>
                                <li class="text-gray-300">
                                    <span class="text-gray-400">Risk/Reward:</span> 
                                    ${stats.avgLoss !== 0 ? (Math.abs(stats.avgWin / stats.avgLoss)).toFixed(2) : 'N/A'}:1
                                </li>
                            </ul>
                        </div>
                        <div>
                            <h3 class="text-lg font-medium text-white mb-2">Trading Patterns</h3>
                            <ul class="space-y-2 text-sm">
                                <li class="text-gray-300">
                                    <span class="text-gray-400">Most Used Setup:</span> 
                                    ${this.getMostUsedSetup(trades)}
                                </li>
                                <li class="text-gray-300">
                                    <span class="text-gray-400">Avg Hold Time:</span> 
                                    ${this.getAvgHoldTime(trades)} minutes
                                </li>
                                <li class="text-gray-300">
                                    <span class="text-gray-400">Total Volume:</span> 
                                    ${trades.reduce((sum, t) => sum + parseInt(t.quantity || 0), 0)} shares
                                </li>
                            </ul>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    getMostUsedSetup(trades) {
        const setups = {};
        trades.forEach(trade => {
            const setup = trade.journalSetupType || 'Unknown';
            setups[setup] = (setups[setup] || 0) + 1;
        });
        
        const mostUsed = Object.entries(setups).sort((a, b) => b[1] - a[1])[0];
        return mostUsed ? `${mostUsed[0]} (${mostUsed[1]}x)` : 'N/A';
    }

    getAvgHoldTime(trades) {
        const totalMinutes = trades.reduce((sum, trade) => sum + parseInt(trade.holdDurationMinutes || 0), 0);
        return trades.length > 0 ? Math.round(totalMinutes / trades.length) : 0;
    }

    viewTradeDetails(tradeId) {
        // Find the trade and show detailed modal
        const trade = this.state.dayTrades.find(t => t.id === tradeId);
        if (!trade) return;
        
        console.log('📊 Trade details:', trade);
        
        // Format the trade data for display
        const pnl = parseFloat(trade.pnl || 0);
        const grossPL = parseFloat(trade.grossPL || 0);
        const fees = parseFloat(trade.totalFees || 0);
        const entryPrice = parseFloat(trade.entryPrice || 0);
        const exitPrice = parseFloat(trade.exitPrice || 0);
        const quantity = parseInt(trade.quantity || 0);
        
        const pnlClass = pnl >= 0 ? 'text-green-400' : 'text-red-400';
        const pnlIcon = pnl >= 0 ? '📈' : '📉';
        
        // Create detailed modal
        const modalHTML = `
            <div class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4" id="tradeDetailsModal">
                <div class="bg-gray-800 rounded-xl border border-gray-700 max-w-4xl w-full max-h-[90vh] overflow-y-auto">
                    
                    <div class="flex justify-between items-center p-6 border-b border-gray-700">
                        <div>
                            <h2 class="text-2xl font-bold text-white">${trade.symbol} Trade Details</h2>
                            <p class="text-gray-400">${trade.date} • ${trade.entryTime} - ${trade.exitTime}</p>
                        </div>
                        <button onclick="app.closeTradeDetailsModal()" 
                                class="text-gray-400 hover:text-white text-2xl">×</button>
                    </div>
                    
                    
                    <div class="p-6">
                        
                        <div class="bg-gray-900 rounded-lg p-4 mb-6">
                            <div class="flex items-center justify-between">
                                <div>
                                    <h3 class="text-lg font-bold text-white mb-2">Trade Result</h3>
                                    <div class="text-3xl font-bold ${pnlClass}">
                                        ${pnlIcon} ${pnl >= 0 ? '+' : ''}$${pnl.toFixed(2)}
                                    </div>
                                </div>
                                <div class="text-right">
                                    <p class="text-gray-400 text-sm">Gross P&L: ${grossPL >= 0 ? '+' : ''}$${grossPL.toFixed(2)}</p>
                                    <p class="text-gray-400 text-sm">Fees: -$${fees.toFixed(2)}</p>
                                    <p class="text-gray-400 text-sm">Hold Time: ${trade.holdDurationMinutes || 0} min</p>
                                </div>
                            </div>
                        </div>
                        
                        
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                            
                            <div class="bg-gray-900 rounded-lg p-4">
                                <h3 class="text-lg font-bold text-white mb-4">Trade Information</h3>
                                <div class="space-y-3">
                                    <div class="flex justify-between">
                                        <span class="text-gray-400">Symbol:</span>
                                        <span class="text-white font-medium">${trade.symbol}</span>
                                    </div>
                                    <div class="flex justify-between">
                                        <span class="text-gray-400">Side:</span>
                                        <span class="text-white font-medium">${trade.side}</span>
                                    </div>
                                    <div class="flex justify-between">
                                        <span class="text-gray-400">Quantity:</span>
                                        <span class="text-white font-medium">${quantity} shares</span>
                                    </div>
                                    <div class="flex justify-between">
                                        <span class="text-gray-400">Entry Price:</span>
                                        <span class="text-white font-medium">$${entryPrice.toFixed(2)}</span>
                                    </div>
                                    <div class="flex justify-between">
                                        <span class="text-gray-400">Exit Price:</span>
                                        <span class="text-white font-medium">$${exitPrice.toFixed(2)}</span>
                                    </div>
                                    <div class="flex justify-between">
                                        <span class="text-gray-400">Trade Type:</span>
                                        <span class="text-white font-medium">${trade.tradeType || 'Market'}</span>
                                    </div>
                                </div>
                            </div>
                            
                            
                            <div class="bg-gray-900 rounded-lg p-4">
                                <h3 class="text-lg font-bold text-white mb-4">Journal Analysis</h3>
                                <div class="space-y-3">
                                    <div class="flex justify-between">
                                        <span class="text-gray-400">Setup Type:</span>
                                        <span class="text-blue-400 font-medium">${trade.journalSetupType || 'N/A'}</span>
                                    </div>
                                    <div class="flex justify-between">
                                        <span class="text-gray-400">Position Strength:</span>
                                        <span class="text-yellow-400 font-medium">${trade.journalPositionStrength || 'N/A'}</span>
                                    </div>
                                    <div class="flex justify-between">
                                        <span class="text-gray-400">Position Size:</span>
                                        <span class="text-orange-400 font-medium">${trade.journalPositionSize || 'N/A'}</span>
                                    </div>
                                    <div class="flex justify-between">
                                        <span class="text-gray-400">Initial Stop:</span>
                                        <span class="text-red-400 font-medium">${trade.journalInitialStop || 'N/A'}</span>
                                    </div>
                                    <div class="flex justify-between">
                                        <span class="text-gray-400">Event Type:</span>
                                        <span class="text-purple-400 font-medium">${trade.journalEventType || 'N/A'}</span>
                                    </div>
                                    <div class="flex justify-between">
                                        <span class="text-gray-400">Stop Adjustments:</span>
                                        <span class="text-white font-medium">${trade.journalStopAdjustments || 'N/A'}</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                        
                        
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                            <div class="bg-gray-900 rounded-lg p-4">
                                <h3 class="text-lg font-bold text-white mb-4">Add Criteria</h3>
                                <p class="text-gray-300">${trade.journalAddCriteria || 'No criteria specified'}</p>
                            </div>
                            <div class="bg-gray-900 rounded-lg p-4">
                                <h3 class="text-lg font-bold text-white mb-4">Profit Criteria</h3>
                                <p class="text-gray-300">${trade.journalProfitCriteria || 'No criteria specified'}</p>
                            </div>
                        </div>
                        
                        
                        <div class="bg-gray-900 rounded-lg p-4 mb-6">
                            <h3 class="text-lg font-bold text-white mb-4">Technical Details</h3>
                            <div class="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                                <div>
                                    <span class="text-gray-400">Trade ID:</span>
                                    <p class="text-white font-mono">${trade.tradeId}</p>
                                </div>
                                <div>
                                    <span class="text-gray-400">Position ID:</span>
                                    <p class="text-white font-mono">${trade.positionId}</p>
                                </div>
                                <div>
                                    <span class="text-gray-400">Account:</span>
                                    <p class="text-white font-mono">${trade.account}</p>
                                </div>
                                <div>
                                    <span class="text-gray-400">Transactions:</span>
                                    <p class="text-white">${trade.transactionCount || 0}</p>
                                </div>
                                <div>
                                    <span class="text-gray-400">Max Position:</span>
                                    <p class="text-white">${trade.maxPosition || 0} shares</p>
                                </div>
                                <div>
                                    <span class="text-gray-400">Was Scaled:</span>
                                    <p class="text-white">${trade.wasScaled ? 'Yes' : 'No'}</p>
                                </div>
                                <div>
                                    <span class="text-gray-400">Completed:</span>
                                    <p class="text-white">${new Date(trade.completedAt).toLocaleDateString()}</p>
                                </div>
                                <div>
                                    <span class="text-gray-400">Progress:</span>
                                    <p class="text-green-400">${trade.journalProgress || 0}%</p>
                                </div>
                            </div>
                        </div>
                        
                        
                        ${trade.journalScreenshot ? `
                            <div class="bg-gray-900 rounded-lg p-4">
                                <h3 class="text-lg font-bold text-white mb-4">Trade Screenshot</h3>
                                <div class="border border-gray-700 rounded-lg overflow-hidden">
                                    <img src="${trade.journalScreenshot}" 
                                         alt="Trade Screenshot" 
                                         class="w-full h-auto max-h-96 object-contain bg-gray-800">
                                </div>
                            </div>
                        ` : ''}
                    </div>
                    
                    
                    <div class="flex justify-end p-6 border-t border-gray-700">
                        <button onclick="app.closeTradeDetailsModal()" 
                                class="px-6 py-2 bg-gray-600 hover:bg-gray-500 text-white rounded-lg transition-colors">
                            Close
                        </button>
                    </div>
                </div>
            </div>
        `;
        
        // Add modal to page
        document.body.insertAdjacentHTML('beforeend', modalHTML);
    }

    closeTradeDetailsModal() {
        const modal = document.getElementById('tradeDetailsModal');
        if (modal) {
            modal.remove();
        }
    }

    showNonTradingInfo(dateStr, reason) {
        const modalHTML = `
            <div class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50" id="nonTradingInfoModal">
                <div class="bg-gray-800 rounded-xl border border-gray-700 p-6 max-w-md w-full mx-4">
                    <h3 class="text-xl font-bold text-white mb-4">📅 ${dateStr}</h3>
                    <div class="mb-4">
                        <div class="text-red-400 font-medium mb-2">❌ Didn't Trade</div>
                        <div class="text-gray-300">${reason}</div>
                    </div>
                    
                    <div class="space-y-3 mb-6">
                        <button onclick="app.editNonTradingDay('${dateStr}')" class="w-full p-3 bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition-colors text-left">
                            ✏️ Change Reason
                        </button>
                        <button onclick="app.removeNonTradingDay('${dateStr}')" class="w-full p-3 bg-yellow-600 hover:bg-yellow-500 text-white rounded-lg transition-colors text-left">
                            📊 Actually, I want to upload CSV
                        </button>
                    </div>
                    
                    <div class="flex justify-end">
                        <button onclick="app.closeNonTradingInfoModal()" class="px-4 py-2 bg-gray-600 hover:bg-gray-500 text-white rounded-lg transition-colors">
                            Close
                        </button>
                    </div>
                </div>
            </div>
        `;

        document.body.insertAdjacentHTML('beforeend', modalHTML);
    }

    editNonTradingDay(dateStr) {
        this.closeNonTradingInfoModal();
        this.showNonTradingReasons(dateStr);
    }

    removeNonTradingDay(dateStr) {
        const nonTradingDays = JSON.parse(localStorage.getItem('nonTradingDays') || '{}');
        const date = new Date(dateStr);
        const dayKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
        
        delete nonTradingDays[dayKey];
        localStorage.setItem('nonTradingDays', JSON.stringify(nonTradingDays));
        
        this.closeNonTradingInfoModal();
        this.renderDashboard(); // Refresh calendar
        
        // Show upload option
        this.handleNoDataDay(dateStr);
        
        uiComponents.showToast(`✅ Removed non-trading status for ${dateStr}`, 'success');
    }

    closeNonTradingInfoModal() {
        const modal = document.getElementById('nonTradingInfoModal');
        if (modal) {
            modal.remove();
        }
    }

    navigateCalendar(month, year) {
        this.state.calendarMonth = month;
        this.state.calendarYear = year;
        this.renderDashboard(); // Refresh the dashboard to show new month
    }

    goToToday() {
        const currentDate = new Date();
        this.state.calendarMonth = currentDate.getMonth();
        this.state.calendarYear = currentDate.getFullYear();
        this.renderDashboard(); // Refresh the dashboard to show current month
    }
}

// Initialize and export the application
export const initializeApp = async () => {
    try {
        console.log('🚀 Initializing IFT Tracker Application...');
        const app = new IFTTracker();
        
        // Make app globally accessible for onclick handlers
        window.app = app;
        window.showPage = (pageId) => app.showPage(pageId);
        
        console.log('✅ IFT Tracker Application initialized successfully');
        return app;
    } catch (error) {
        console.error('❌ Failed to initialize IFT Tracker:', error);
        throw error;
    }
};

// Add missing tab rendering functions
IFTTracker.prototype.renderStrategyTab = function(date, tradeIndex, journalData) {
    console.log('📊 STRATEGY TAB RENDER - journalData:', journalData);
    console.log('📊 STRATEGY TAB RENDER - addCriteria:', journalData.addCriteria);
    console.log('📊 STRATEGY TAB RENDER - profitCriteria:', journalData.profitCriteria);
    console.log('📊 STRATEGY TAB RENDER - stopAdjustments:', journalData.stopAdjustments);
    
    // Get configured options from settings
    const addCriteriaOptions = this.state.settings.journalingConfig?.addCriteria || [
        { value: 'RBI/GBI (not far from 20)', label: 'RBI/GBI (not far from 20)' },
        { value: 'First PB (in top/bottom 50%)', label: 'First PB (in top/bottom 50%)' }
    ];
    
    const profitCriteriaOptions = this.state.settings.journalingConfig?.profitCriteria || [
        { value: 'Three pushes (before pullback)', label: 'Three pushes (before pullback)' },
        { value: 'New high/low (after pullback)', label: 'New high/low (after pullback)' }
    ];
    
    const stopAdjustmentsOptions = this.state.settings.journalingConfig?.stopAdjustments || [
        { value: 'Break even (after 3 pushes)', label: 'Break even (after 3 pushes)' },
        { value: 'Pivot (after 80% to prior H/L)', label: 'Pivot (after 80% to prior H/L)' }
    ];

    return `
        <div class="space-y-6">
            <div class="text-center mb-6">
                <h3 class="text-xl font-bold text-white mb-2">📊 Strategy & Criteria</h3>
                <p class="text-gray-400">Define your entry and exit criteria</p>
            </div>
            
            <!-- Add Criteria -->
            <div class="bg-gray-700 rounded-lg p-4">
                <div class="flex items-center mb-3">
                    <span class="text-lg">➕</span>
                    <span class="ml-2 font-medium text-white">Add Criteria</span>
                    ${journalData.addCriteria ? '<span class="ml-2 px-2 py-1 bg-green-600 text-green-100 text-xs rounded-full">✓</span>' : '<span class="ml-2 px-2 py-1 bg-red-600 text-red-100 text-xs rounded-full">Required</span>'}
                </div>
                <select class="w-full bg-gray-800 text-white p-3 rounded border border-gray-700 focus:border-blue-500"
                        onchange="app.updateAddCriteria('${date}', ${tradeIndex}, this.value)"
                        id="add-criteria-${date}-${tradeIndex}">
                    <option value="">Choose criteria...</option>
                    ${addCriteriaOptions.map(option => {
                        const isSelected = journalData.addCriteria === option.value;
                        console.log('📊 OPTION DEBUG - Comparing:', journalData.addCriteria, 'vs', option.value, '=', isSelected);
                        return `<option value="${option.value}" ${isSelected ? 'selected' : ''}>${option.label}</option>`;
                    }).join('')}
                </select>
            </div>

            <!-- Profit Criteria -->
            <div class="bg-gray-700 rounded-lg p-4">
                <div class="flex items-center mb-3">
                    <span class="text-lg">🎯</span>
                    <span class="ml-2 font-medium text-white">Profit Criteria</span>
                    ${journalData.profitCriteria ? '<span class="ml-2 px-2 py-1 bg-green-600 text-green-100 text-xs rounded-full">✓</span>' : '<span class="ml-2 px-2 py-1 bg-red-600 text-red-100 text-xs rounded-full">Required</span>'}
                </div>
                <select class="w-full bg-gray-800 text-white p-3 rounded border border-gray-700 focus:border-blue-500"
                        onchange="app.updateProfitCriteria('${date}', ${tradeIndex}, this.value)"
                        id="profit-criteria-${date}-${tradeIndex}">
                    <option value="">Choose criteria...</option>
                    ${profitCriteriaOptions.map(option => {
                        const isSelected = journalData.profitCriteria === option.value;
                        return `<option value="${option.value}" ${isSelected ? 'selected' : ''}>${option.label}</option>`;
                    }).join('')}
                </select>
            </div>

            <!-- Stop Adjustments -->
            <div class="bg-gray-700 rounded-lg p-4">
                <div class="flex items-center mb-3">
                    <span class="text-lg">🔄</span>
                    <span class="ml-2 font-medium text-white">Stop Adjustments</span>
                    ${journalData.stopAdjustments ? '<span class="ml-2 px-2 py-1 bg-green-600 text-green-100 text-xs rounded-full">✓</span>' : '<span class="ml-2 px-2 py-1 bg-red-600 text-red-100 text-xs rounded-full">Required</span>'}
                </div>
                <select class="w-full bg-gray-800 text-white p-3 rounded border border-gray-700 focus:border-blue-500"
                        onchange="app.updateStopAdjustments('${date}', ${tradeIndex}, this.value)"
                        id="stop-adjustments-${date}-${tradeIndex}">
                    <option value="">Choose adjustment...</option>
                    ${stopAdjustmentsOptions.map(option => {
                        const isSelected = journalData.stopAdjustments === option.value;
                        return `<option value="${option.value}" ${isSelected ? 'selected' : ''}>${option.label}</option>`;
                    }).join('')}
                </select>
            </div>
        </div>
    `;
};

IFTTracker.prototype.renderPsychologyTab = function(date, tradeIndex, journalData) {
    return `
        <div class="space-y-6">
            <div class="text-center mb-6">
                <h3 class="text-xl font-bold text-white mb-2">🧠 Psychology & Environment</h3>
                <p class="text-gray-400">Track your mental state and trading environment</p>
            </div>
            
            <!-- Trading Location -->
            <div class="bg-gray-700 rounded-lg p-4">
                <div class="flex items-center mb-3">
                    <span class="text-lg">📍</span>
                    <span class="ml-2 font-medium text-white">Trading Location</span>
                    ${journalData.tradingLocation ? '<span class="ml-2 px-2 py-1 bg-green-600 text-green-100 text-xs rounded-full">✓</span>' : '<span class="ml-2 px-2 py-1 bg-red-600 text-red-100 text-xs rounded-full">Required</span>'}
                </div>
                <select class="w-full bg-gray-800 text-white p-3 rounded border border-gray-700 focus:border-blue-500"
                        onchange="app.updateTradingEnvironment('${date}', ${tradeIndex}, 'location', this.value)">
                    <option value="">Select location...</option>
                    <option value="Home" ${journalData.tradingLocation === 'Home' ? 'selected' : ''}>🏠 Home</option>
                    <option value="Office" ${journalData.tradingLocation === 'Office' ? 'selected' : ''}>🏢 Office</option>
                    <option value="Coffee Shop" ${journalData.tradingLocation === 'Coffee Shop' ? 'selected' : ''}>☕ Coffee Shop</option>
                    <option value="Other" ${journalData.tradingLocation === 'Other' ? 'selected' : ''}>📍 Other</option>
                </select>
            </div>

            <!-- Pre-Trade Emotion -->
            <div class="bg-gray-700 rounded-lg p-4">
                <div class="flex items-center mb-3">
                    <span class="text-lg">🧠</span>
                    <span class="ml-2 font-medium text-white">Pre-Trade Emotion</span>
                    ${journalData.preTradeEmotion ? '<span class="ml-2 px-2 py-1 bg-green-600 text-green-100 text-xs rounded-full">✓</span>' : '<span class="ml-2 px-2 py-1 bg-red-600 text-red-100 text-xs rounded-full">Required</span>'}
                </div>
                <select class="w-full bg-gray-800 text-white p-3 rounded border border-gray-700 focus:border-blue-500"
                        onchange="app.updateTradingEnvironment('${date}', ${tradeIndex}, 'preEmotion', this.value)">
                    <option value="">Select emotion...</option>
                    <option value="Confident" ${journalData.preTradeEmotion === 'Confident' ? 'selected' : ''}>💪 Confident</option>
                    <option value="Calm" ${journalData.preTradeEmotion === 'Calm' ? 'selected' : ''}>😌 Calm</option>
                    <option value="Focused" ${journalData.preTradeEmotion === 'Focused' ? 'selected' : ''}>🎯 Focused</option>
                    <option value="Anxious" ${journalData.preTradeEmotion === 'Anxious' ? 'selected' : ''}>😰 Anxious</option>
                    <option value="Rushed" ${journalData.preTradeEmotion === 'Rushed' ? 'selected' : ''}>⚡ Rushed</option>
                    <option value="FOMO" ${journalData.preTradeEmotion === 'FOMO' ? 'selected' : ''}>😱 FOMO</option>
                </select>
            </div>

            <!-- Post-Trade Emotion -->
            <div class="bg-gray-700 rounded-lg p-4">
                <div class="flex items-center mb-3">
                    <span class="text-lg">💭</span>
                    <span class="ml-2 font-medium text-white">Post-Trade Emotion</span>
                    ${journalData.postTradeEmotion ? '<span class="ml-2 px-2 py-1 bg-green-600 text-green-100 text-xs rounded-full">✓</span>' : '<span class="ml-2 px-2 py-1 bg-red-600 text-red-100 text-xs rounded-full">Required</span>'}
                </div>
                <select class="w-full bg-gray-800 text-white p-3 rounded border border-gray-700 focus:border-blue-500"
                        onchange="app.updateTradingEnvironment('${date}', ${tradeIndex}, 'postEmotion', this.value)">
                    <option value="">Select emotion...</option>
                    <option value="Satisfied" ${journalData.postTradeEmotion === 'Satisfied' ? 'selected' : ''}>😊 Satisfied</option>
                    <option value="Relieved" ${journalData.postTradeEmotion === 'Relieved' ? 'selected' : ''}>😌 Relieved</option>
                    <option value="Disappointed" ${journalData.postTradeEmotion === 'Disappointed' ? 'selected' : ''}>😞 Disappointed</option>
                    <option value="Frustrated" ${journalData.postTradeEmotion === 'Frustrated' ? 'selected' : ''}>😤 Frustrated</option>
                    <option value="Regretful" ${journalData.postTradeEmotion === 'Regretful' ? 'selected' : ''}>😔 Regretful</option>
                    <option value="Neutral" ${journalData.postTradeEmotion === 'Neutral' ? 'selected' : ''}>😐 Neutral</option>
                </select>
            </div>
        </div>
    `;
};

IFTTracker.prototype.renderReflectionTab = function(date, tradeIndex, journalData) {
    return `
        <div class="space-y-6">
            <div class="text-center mb-6">
                <h3 class="text-xl font-bold text-white mb-2">💭 Reflection & Learning</h3>
                <p class="text-gray-400">Analyze mistakes and good points</p>
            </div>
            
            <!-- Mistakes Made -->
            <div class="bg-gray-700 rounded-lg p-4">
                <div class="flex items-center mb-3">
                    <span class="text-lg">❌</span>
                    <span class="ml-2 font-medium text-white">Mistakes Made</span>
                    <span class="ml-2 px-2 py-1 bg-gray-600 text-gray-300 text-xs rounded-full">Optional</span>
                </div>
                <select class="w-full bg-gray-800 text-white p-3 rounded border border-gray-700 focus:border-blue-500"
                        onchange="app.addMistake('${date}', ${tradeIndex}, this.value); this.value='';">
                    <option value="">Choose a mistake...</option>
                    <option value="Chasing Price">🏃 Chasing Price</option>
                    <option value="Too Big Size">📏 Too Big Size</option>
                    <option value="No Stop Loss">🛑 No Stop Loss</option>
                    <option value="Emotional Trading">😤 Emotional Trading</option>
                    <option value="FOMO Entry">😱 FOMO Entry</option>
                    <option value="Revenge Trading">😡 Revenge Trading</option>
                </select>
                <div class="mt-3">
                    ${journalData.mistakes && journalData.mistakes.length > 0 ? 
                        journalData.mistakes.map(mistake => `
                            <span class="inline-block bg-red-600 text-red-100 px-3 py-1 rounded-full text-sm mr-2 mb-2">
                                ${mistake} <button onclick="app.removeMistake('${date}', ${tradeIndex}, '${mistake}')" class="ml-1 text-red-200 hover:text-white">×</button>
                            </span>
                        `).join('') : 
                        '<p class="text-gray-400 text-sm">No mistakes recorded</p>'
                    }
                </div>
            </div>

            <!-- Good Points -->
            <div class="bg-gray-700 rounded-lg p-4">
                <div class="flex items-center mb-3">
                    <span class="text-lg">✅</span>
                    <span class="ml-2 font-medium text-white">Good Points</span>
                    <span class="ml-2 px-2 py-1 bg-gray-600 text-gray-300 text-xs rounded-full">Optional</span>
                </div>
                <select class="w-full bg-gray-800 text-white p-3 rounded border border-gray-700 focus:border-blue-500"
                        onchange="app.addGoodPoint('${date}', ${tradeIndex}, this.value); this.value='';">
                    <option value="">Choose a good point...</option>
                    <option value="Followed Plan">📋 Followed Plan</option>
                    <option value="Good Risk Management">🛡️ Good Risk Management</option>
                    <option value="Patient Entry">⏰ Patient Entry</option>
                    <option value="Disciplined Exit">🎯 Disciplined Exit</option>
                    <option value="Proper Position Size">📏 Proper Position Size</option>
                    <option value="Emotional Control">🧘 Emotional Control</option>
                </select>
                <div class="mt-3">
                    ${journalData.goodPoints && journalData.goodPoints.length > 0 ? 
                        journalData.goodPoints.map(point => `
                            <span class="inline-block bg-green-600 text-green-100 px-3 py-1 rounded-full text-sm mr-2 mb-2">
                                ${point} <button onclick="app.removeGoodPoint('${date}', ${tradeIndex}, '${point}')" class="ml-1 text-green-200 hover:text-white">×</button>
                            </span>
                        `).join('') : 
                        '<p class="text-gray-400 text-sm">No good points recorded</p>'
                    }
                </div>
            </div>

            <!-- Trade Rating -->
            <div class="bg-gray-700 rounded-lg p-4">
                <div class="flex items-center mb-3">
                    <span class="text-lg">⭐</span>
                    <span class="ml-2 font-medium text-white">Trade Rating</span>
                    ${journalData.tradeRating ? '<span class="ml-2 px-2 py-1 bg-green-600 text-green-100 text-xs rounded-full">✓</span>' : '<span class="ml-2 px-2 py-1 bg-red-600 text-red-100 text-xs rounded-full">Required</span>'}
                </div>
                <select class="w-full bg-gray-800 text-white p-3 rounded border border-gray-700 focus:border-blue-500"
                        onchange="app.updateTradeRating('${date}', ${tradeIndex}, this.value)">
                    <option value="">Rate this trade...</option>
                    <option value="5" ${journalData.tradeRating === '5' ? 'selected' : ''}>⭐⭐⭐⭐⭐ Excellent</option>
                    <option value="4" ${journalData.tradeRating === '4' ? 'selected' : ''}>⭐⭐⭐⭐ Good</option>
                    <option value="3" ${journalData.tradeRating === '3' ? 'selected' : ''}>⭐⭐⭐ Average</option>
                    <option value="2" ${journalData.tradeRating === '2' ? 'selected' : ''}>⭐⭐ Poor</option>
                    <option value="1" ${journalData.tradeRating === '1' ? 'selected' : ''}>⭐ Very Poor</option>
                </select>
            </div>
        </div>
    `;
};

IFTTracker.prototype.renderFinalTab = function(date, tradeIndex, journalData) {
    return `
        <div class="space-y-6">
            <div class="text-center mb-6">
                <h3 class="text-xl font-bold text-white mb-2">📝 Final Review</h3>
                <p class="text-gray-400">Add notes, screenshot, and complete your journal</p>
            </div>
            <div class="bg-gray-700 rounded-lg p-6">
                <p class="text-gray-300 text-center">Final tab content working...</p>
                <p class="text-gray-400 text-center text-sm mt-2">This will include Additional Notes and Screenshot Upload</p>
            </div>
            <div class="mt-6 p-4 bg-green-900/20 border border-green-600 rounded-lg">
                <div class="flex items-center justify-between">
                    <div>
                        <h4 class="text-lg font-bold text-white">Ready to Complete?</h4>
                        <p class="text-gray-400 text-sm">Save your journal entry to the database</p>
                    </div>
                    <button onclick="app.saveTradeJournal('${date}', ${tradeIndex})" 
                            class="px-6 py-2 bg-green-600 hover:bg-green-500 text-white rounded-lg transition-colors">
                        💾 Save Journal
                    </button>
                </div>
            </div>
        </div>
    `;
};

// Auto-initialize when module loads
initializeApp().catch(error => {
    console.error('❌ App initialization failed:', error);
});
