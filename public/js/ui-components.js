// UI Components Module - Updated with Risk Management Progress Bar - v2.1
// Cache bust: 2025-01-14-13:40 - RISK MGMT PROGRESS BAR UPDATE
console.log('🔄 UI Components v2.1 - Risk Management Progress Bar Loaded!');

export const uiComponents = {
    // Modal Management
    openModal(content) {
        const modal = document.getElementById('journalModal');
        const contentArea = document.getElementById('modal-content-area');
        if (modal && contentArea) {
            contentArea.innerHTML = content;
            modal.classList.remove('hidden');
        }
    },

    closeModal() {
        const modal = document.getElementById('journalModal');
        if (modal) {
            modal.classList.add('hidden');
        }
    },

    // Toast Notifications
    showToast(message, type = 'success') {
        const toast = document.getElementById('toast');
        if (!toast) return;

        const colors = {
            success: 'bg-green-500',
            error: 'bg-red-500',
            warning: 'bg-yellow-500',
            info: 'bg-blue-500'
        };

        toast.className = `fixed bottom-5 right-5 text-white py-2 px-4 rounded-lg shadow-lg ${colors[type] || colors.success}`;
        toast.textContent = message;
        toast.classList.remove('hidden');

        setTimeout(() => {
            toast.classList.add('hidden');
        }, 3000);
    },

    // Loading State
    showLoading(message = 'Loading...') {
        const element = document.getElementById('main-content');
        if (!element) return;

        element.innerHTML = `
            <div class="flex items-center justify-center min-h-[200px]">
                <div class="text-center">
                    <div class="loader mx-auto mb-4"></div>
                    <p class="text-gray-400">${message}</p>
                </div>
            </div>
        `;
    },

    // Dashboard HTML
    getDashboardHTML(analytics, challengeConfig) {
        console.log('🎯 getDashboardHTML called with analytics:', analytics);
        console.log('🎯 Challenge config:', challengeConfig);
        
        const startingCapital = challengeConfig.startingCapital || 50000;
        const originalProfitTarget = challengeConfig.profitTarget || 5000;
        const currentCapital = analytics.currentCapital || startingCapital;
        const drawdownLimit = startingCapital + challengeConfig.maxTotalDrawdown;
        const totalReturn = analytics.totalReturn || 0;
        
        // Dynamic Target Calculation - accounts for losses!
        const targetCapital = startingCapital + originalProfitTarget; // $55,000
        const remainingNeeded = Math.max(0, targetCapital - currentCapital); // How much more needed
        const capitalRecoveryProgress = (currentCapital / targetCapital) * 100; // Progress toward target capital
        
        console.log('🎯 Dynamic Target Calculation:', {
            startingCapital,
            originalProfitTarget,
            currentCapital,
            targetCapital,
            remainingNeeded,
            capitalRecoveryProgress
        });
        
        const insightsHTML = analytics.insights && analytics.insights.length > 0 
            ? analytics.insights.map(insight => `
                <div class="insight-card ${insight.type === 'success' ? 'border-green-500' : insight.type === 'warning' ? 'border-amber-500' : 'border-blue-500'}">
                    <p class="text-gray-300">${insight.text}</p>
                </div>
            `).join('')
            : '<p class="text-gray-500">No insights yet. Upload your trading data to see personalized analysis.</p>';

        return `
            <header class="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
                <div>
                    <h1 class="text-3xl font-bold text-white">Trading Dashboard</h1>
                    <p class="text-gray-400">Deep performance analysis and insights</p>
                </div>
                <button id="openModalBtn" class="btn-primary flex items-center">
                    <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                    </svg>
                    Upload CSV & Analyze
                </button>
            </header>
            
            <div class="responsive-grid mb-8">
                <div class="card">
                    <h3 class="text-gray-400 font-medium mb-2">Account Value</h3>
                    <p class="text-3xl font-bold text-white">$${currentCapital.toFixed(2)}</p>
                    <p class="text-sm text-gray-400">Starting: $${startingCapital.toLocaleString()}</p>
                    <div class="mt-2">
                        <span class="text-lg font-semibold ${totalReturn >= 0 ? 'text-green-400' : 'text-red-400'}">
                            ${totalReturn >= 0 ? '+' : ''}${totalReturn.toFixed(2)}% Return
                        </span>
                    </div>
                </div>
                
                <div class="card">
                    <h3 class="text-gray-400 font-medium mb-4">🎯 Target Level</h3>
                    
                    <!-- Target Progress Display -->
                    ${(() => {
                        const startingCapital = 50000;
                        const profitTarget = challengeConfig.profitTarget || 5000; // $5,000 target from settings
                        const currentProfit = Math.max(0, currentCapital - startingCapital); // Only positive profits
                        const currentLoss = Math.max(0, startingCapital - currentCapital); // Only losses
                        const targetPercentage = Math.max(0, (currentProfit / profitTarget) * 100);
                        
                        // Determine zone and status
                        let zoneColor, zoneText, statusIcon, statusMessage;
                        
                        if (currentCapital >= startingCapital + profitTarget) {
                            // TARGET ACHIEVED!
                            zoneColor = 'bg-green-500';
                            zoneText = 'TARGET ACHIEVED';
                            statusIcon = '🎉';
                            statusMessage = `Congratulations! Target reached!`;
                        } else if (currentCapital > startingCapital) {
                            // PROFIT ZONE - Making progress toward target
                            zoneColor = 'bg-blue-500';
                            zoneText = 'PROFIT ZONE';
                            statusIcon = '📈';
                            statusMessage = `Great! $${currentProfit.toFixed(2)} profit earned`;
                        } else {
                            // LOSS ZONE - Need to recover before targeting profit
                            zoneColor = 'bg-red-500';
                            zoneText = 'RECOVERY NEEDED';
                            statusIcon = '🔄';
                            statusMessage = `Recover $${currentLoss.toFixed(2)} loss first`;
                        }
                        
                        return `
                            <div class="mb-4">
                                <div class="flex justify-between items-center mb-2">
                                    <span class="text-sm text-gray-400">Target Progress</span>
                                    <span class="text-lg font-bold text-white">$${currentProfit.toFixed(2)} / $${profitTarget.toLocaleString()}</span>
                                </div>
                                
                                <!-- Progress Bar -->
                                <div class="w-full bg-gray-700 rounded-full h-4 mb-3">
                                    <div class="${zoneColor} h-4 rounded-full transition-all duration-500" style="width: ${Math.min(targetPercentage, 100)}%"></div>
                                </div>
                                
                                <!-- Status Display -->
                                <div class="text-center p-3 rounded-lg ${currentCapital >= startingCapital + profitTarget ? 'bg-green-900/30 border border-green-500/30' : currentCapital > startingCapital ? 'bg-blue-900/30 border border-blue-500/30' : 'bg-red-900/30 border border-red-500/30'}">
                                    <div class="text-lg font-bold ${currentCapital >= startingCapital + profitTarget ? 'text-green-400' : currentCapital > startingCapital ? 'text-blue-400' : 'text-red-400'}">
                                        ${statusIcon} ${zoneText}
                                    </div>
                                    <div class="text-sm text-gray-300 mt-1">
                                        ${statusMessage}
                                    </div>
                                </div>
                            </div>
                        `;
                    })()}
                </div>
                
                <div class="card">
                    <h3 class="text-gray-400 font-medium mb-4">🛡️ Risk Management</h3>
                    
                    <!-- Risk Buffer Display -->
                    ${(() => {
                        const startingCapital = 50000;
                        const maxDrawdown = 3000; // Maximum allowed loss
                        const currentLoss = Math.max(0, startingCapital - currentCapital);
                        const riskBuffer = maxDrawdown - currentLoss;
                        const riskPercentage = Math.max(0, (riskBuffer / maxDrawdown) * 100);
                        
                        // Determine zone and status
                        let zoneColor, zoneText, statusIcon, statusMessage;
                        
                        if (currentCapital >= startingCapital) {
                            // TRUE SAFE ZONE - Making profit
                            const profit = currentCapital - startingCapital;
                            zoneColor = 'bg-green-500';
                            zoneText = 'PROFIT ZONE';
                            statusIcon = '🟢';
                            statusMessage = `Excellent! You're up $${profit.toFixed(2)}`;
                        } else {
                            // RED ZONE - Any loss is red zone
                            zoneColor = 'bg-red-500';
                            zoneText = 'LOSS ZONE';
                            statusIcon = '🔴';
                            
                            if (riskPercentage >= 80) {
                                statusMessage = `Small Loss - You're down $${currentLoss.toFixed(2)}`;
                            } else if (riskPercentage >= 60) {
                                statusMessage = `Medium Loss - Monitor closely`;
                            } else if (riskPercentage >= 20) {
                                statusIcon = '🚨';
                                statusMessage = `DANGER ZONE - Reduce risk immediately!`;
                            } else {
                                statusIcon = '💀';
                                statusMessage = `CRITICAL - Stop trading now!`;
                            }
                        }
                        
                        return `
                            <div class="mb-4">
                                <div class="flex justify-between items-center mb-2">
                                    <span class="text-sm text-gray-400">Risk Buffer Remaining</span>
                                    <span class="text-lg font-bold text-white">$${riskBuffer.toFixed(2)} / $${maxDrawdown.toLocaleString()}</span>
                                </div>
                                
                                <!-- Progress Bar -->
                                <div class="w-full bg-gray-700 rounded-full h-4 mb-3">
                                    <div class="${zoneColor} h-4 rounded-full transition-all duration-500" style="width: ${riskPercentage}%"></div>
                                </div>
                                
                                <!-- Status Display -->
                                <div class="text-center p-3 rounded-lg ${currentCapital >= startingCapital ? 'bg-green-900/30 border border-green-500/30' : 'bg-red-900/30 border border-red-500/30'}">
                                    <div class="text-lg font-bold ${currentCapital >= startingCapital ? 'text-green-400' : 'text-red-400'}">
                                        ${statusIcon} ${zoneText}
                                    </div>
                                    <div class="text-sm text-gray-300 mt-1">
                                        ${statusMessage}
                                    </div>
                                </div>
                            </div>
                        `;
                    })()}
                </div>
                
                <div class="card">
                    <h3 class="text-gray-400 font-medium mb-2">Performance Stats</h3>
                    <div class="space-y-2">
                        <div class="flex justify-between">
                            <span class="text-gray-400">Win Rate:</span>
                            <span class="font-bold text-white">${analytics.winRate && analytics.winRate.toFixed(1) || '0.0'}%</span>
                        </div>
                        <div class="flex justify-between">
                            <span class="text-gray-400">Profit Factor:</span>
                            <span class="font-bold text-white">${analytics.profitFactor && analytics.profitFactor.toFixed(2) || '0.00'}</span>
                        </div>
                        <div class="flex justify-between">
                            <span class="text-gray-400">Trading Days:</span>
                            <span class="font-bold text-white">${analytics.tradingDays || 0}</span>
                        </div>
                        <div class="flex justify-between">
                            <span class="text-gray-400">Total Trades:</span>
                            <span class="font-bold text-white">${analytics.totalTrades || 0}</span>
                        </div>
                    </div>
                </div>
            </div>
            
            <div class="card mb-8">
                <h2 class="text-xl font-bold mb-4 text-amber-400 flex items-center">
                    <svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                    </svg>
                    AI-Powered Insights
                </h2>
                <div class="space-y-4">
                    ${insightsHTML}
                </div>
            </div>
            
            ${analytics.dailyPLSeries && analytics.dailyPLSeries.length > 0 ? `
                <div class="card">
                    <h2 class="text-xl font-bold mb-4 text-white">Performance Chart</h2>
                    <div class="chart-container">
                        <canvas id="dailyPLChart"></canvas>
                    </div>
                </div>
            ` : ''}
        `;
    },

    // Upload Step HTML
    getUploadStepHTML() {
        return `
            <div class="p-6 border-b border-gray-700">
                <h2 class="text-2xl font-bold text-white">Upload Trade History</h2>
            </div>
            <div class="p-6">
                <p class="text-gray-400 mb-4">
                    Upload your CSV file from your trading platform to analyze your performance:
                </p>
                <div class="space-y-2 text-center mb-6">
                    <p class="font-mono bg-gray-700 text-green-400 rounded-md px-3 py-1 inline-block">
                        Position History Simplified.csv
                    </p>
                    <p class="text-sm text-gray-500 mt-2">
                        ✅ Contains all trade data needed for deep analysis<br>
                        ✅ Entry/exit times, prices, P/L, position scaling<br>
                        ✅ No additional files required
                    </p>
                </div>
                <div id="drop-zone" class="border-2 border-dashed border-gray-600 rounded-lg p-12 text-center bg-gray-900 transition-colors">
                    <svg xmlns="http://www.w3.org/2000/svg" class="h-12 w-12 mx-auto mb-4 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                    </svg>
                    <p class="text-gray-400 text-lg">Drag & Drop CSV File Here</p>
                    <p class="text-sm text-gray-500 my-2">or</p>
                    <input type="file" id="file-input" accept=".csv" class="hidden">
                    <label for="file-input" class="btn-secondary cursor-pointer">Browse Files</label>
                </div>
                <div id="file-list" class="mt-4 space-y-2"></div>
            </div>
            <div class="p-6 bg-gray-900 rounded-b-lg text-right">
                <button id="cancelBtn" class="btn-secondary mr-4">Cancel</button>
                <button id="analyzeBtn" class="btn-primary opacity-50 cursor-not-allowed" disabled>
                    Analyze CSV Data
                </button>
            </div>
        `;
    },

    // Settings HTML
    getSettingsHTML(challengeConfig, journalingConfig) {
        return `
            <h1 class="text-3xl font-bold text-white mb-8">Settings</h1>
            
            <!-- Challenge Configuration -->
            <div class="card mb-8">
                <h2 class="text-xl font-bold text-white mb-6">Challenge Configuration</h2>
                <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                        <label class="block text-sm font-medium text-gray-300 mb-2">Starting Capital ($)</label>
                        <input type="number" id="startingCapital" class="form-input" value="${challengeConfig.startingCapital}" min="1000" step="1000">
                    </div>
                    <div>
                        <label class="block text-sm font-medium text-gray-300 mb-2">Profit Target ($)</label>
                        <input type="number" id="profitTarget" class="form-input" value="${challengeConfig.profitTarget}" min="100" step="100">
                    </div>
                    <div>
                        <label class="block text-sm font-medium text-gray-300 mb-2">Max Total Drawdown ($)</label>
                        <input type="number" id="maxTotalDrawdown" class="form-input" value="${challengeConfig.maxTotalDrawdown}" max="-100" step="100">
                    </div>
                    <div>
                        <label class="block text-sm font-medium text-gray-300 mb-2">Max Daily Drawdown ($)</label>
                        <input type="number" id="maxDailyDrawdown" class="form-input" value="${challengeConfig.maxDailyDrawdown}" max="-50" step="50">
                    </div>
                    <div>
                        <label class="block text-sm font-medium text-gray-300 mb-2">Minimum Trading Days</label>
                        <input type="number" id="minTradingDays" class="form-input" value="${challengeConfig.minTradingDays}" min="1" max="30">
                    </div>
                </div>
            </div>

            <!-- Journaling Configuration -->
            <div class="card mb-8">
                <h2 class="text-xl font-bold text-white mb-6">📝 Journaling Configuration</h2>
                <p class="text-gray-400 mb-6">Customize your trading methodology checklist items. These will appear as options in your trade journaling interface.</p>
                
                <!-- Setup Types -->
                <div class="mb-8">
                    <h3 class="text-lg font-semibold text-white mb-4">🎯 Setup Types</h3>
                    <div class="space-y-3">
                        ${(journalingConfig.setupTypes || []).map((setup, index) => `
                            <div class="flex items-center space-x-4 p-3 bg-gray-700 rounded-lg">
                                <input type="text" class="form-input flex-1" value="${setup.label}" 
                                       onchange="app.updateJournalingConfig('setupTypes', ${index}, 'label', this.value)">
                                <input type="text" class="form-input flex-1" value="${setup.description}" placeholder="Description"
                                       onchange="app.updateJournalingConfig('setupTypes', ${index}, 'description', this.value)">
                                <button onclick="app.removeJournalingConfigItem('setupTypes', ${index})" class="text-red-400 hover:text-red-300">
                                    <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path>
                                    </svg>
                                </button>
                            </div>
                        `).join('')}
                        <button onclick="app.addJournalingConfigItem('setupTypes')" class="btn-secondary">
                            + Add Setup Type
                        </button>
                    </div>
                </div>

                <!-- Position Strengths -->
                <div class="mb-8">
                    <h3 class="text-lg font-semibold text-white mb-4">💪 Position Strengths</h3>
                    <div class="space-y-3">
                        ${(journalingConfig.positionStrengths || []).map((strength, index) => `
                            <div class="flex items-center space-x-4 p-3 bg-gray-700 rounded-lg">
                                <input type="text" class="form-input flex-1" value="${strength.label}" 
                                       onchange="app.updateJournalingConfig('positionStrengths', ${index}, 'label', this.value)">
                                <input type="text" class="form-input flex-1" value="${strength.description}" placeholder="Description"
                                       onchange="app.updateJournalingConfig('positionStrengths', ${index}, 'description', this.value)">
                                <button onclick="app.removeJournalingConfigItem('positionStrengths', ${index})" class="text-red-400 hover:text-red-300">
                                    <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path>
                                    </svg>
                                </button>
                            </div>
                        `).join('')}
                        <button onclick="app.addJournalingConfigItem('positionStrengths')" class="btn-secondary">
                            + Add Position Strength
                        </button>
                    </div>
                </div>

                <!-- Add Criteria -->
                <div class="mb-8">
                    <h3 class="text-lg font-semibold text-white mb-4">➕ Add Criteria</h3>
                    <div class="space-y-3">
                        ${(journalingConfig.addCriteria || []).map((criteria, index) => `
                            <div class="flex items-center space-x-4 p-3 bg-gray-700 rounded-lg">
                                <input type="text" class="form-input flex-1" value="${criteria.label}" 
                                       onchange="app.updateJournalingConfig('addCriteria', ${index}, 'label', this.value)">
                                <input type="text" class="form-input flex-1" value="${criteria.description}" placeholder="Description"
                                       onchange="app.updateJournalingConfig('addCriteria', ${index}, 'description', this.value)">
                                <button onclick="app.removeJournalingConfigItem('addCriteria', ${index})" class="text-red-400 hover:text-red-300">
                                    <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path>
                                    </svg>
                                </button>
                            </div>
                        `).join('')}
                        <button onclick="app.addJournalingConfigItem('addCriteria')" class="btn-secondary">
                            + Add Criteria
                        </button>
                    </div>
                </div>
            </div>

            <!-- Save Button -->
            <div class="flex justify-end">
                <button id="saveSettingsBtn" class="btn-primary">Save Settings</button>
            </div>
        `;
    },

    // Trade Log HTML - Database Frontend
    getTradeLogHTML(journaledTrades = []) {
        console.log('📊 Generating Trade Log HTML for', journaledTrades.length, 'trades');
        
        if (journaledTrades.length === 0) {
            return `
                <div class="text-center py-12">
                    <div class="mb-6">
                        <svg class="w-16 h-16 text-gray-400 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path>
                        </svg>
                        <h3 class="text-xl font-semibold text-gray-300 mb-2">No Journaled Trades Yet</h3>
                        <p class="text-gray-500 mb-6">Complete your trade journals to see them here</p>
                        <button onclick="app.showPage('dashboard')" class="btn-primary">
                            📝 Start Journaling
                        </button>
                    </div>
                </div>
            `;
        }
        
        // Calculate summary stats
        const totalTrades = journaledTrades.length;
        const totalPnL = journaledTrades.reduce((sum, trade) => sum + (parseFloat(trade.pnl) || 0), 0);
        const winningTrades = journaledTrades.filter(trade => (parseFloat(trade.pnl) || 0) > 0).length;
        const winRate = totalTrades > 0 ? Math.round((winningTrades / totalTrades) * 100) : 0;
        
        return `
            <header class="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
                <div>
                    <h1 class="text-3xl font-bold text-white">📊 Trade Log</h1>
                    <p class="text-gray-400">Your journaled trades database</p>
                </div>
                <div class="flex items-center space-x-4">
                    <button onclick="app.refreshTradeLog()" class="btn-secondary flex items-center">
                        <svg class="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"></path>
                        </svg>
                        Refresh
                    </button>
                    <button onclick="app.exportTradeLog()" class="btn-primary flex items-center">
                        <svg class="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path>
                        </svg>
                        Export
                    </button>
                </div>
            </header>
            
            <!-- Summary Stats -->
            <div class="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
                <div class="card">
                    <h3 class="text-gray-400 font-medium mb-2">Total Trades</h3>
                    <p class="text-3xl font-bold text-white">${totalTrades}</p>
                </div>
                <div class="card">
                    <h3 class="text-gray-400 font-medium mb-2">Total P&L</h3>
                    <p class="text-3xl font-bold ${totalPnL >= 0 ? 'text-green-400' : 'text-red-400'}">
                        ${totalPnL >= 0 ? '+' : ''}$${totalPnL.toFixed(2)}
                    </p>
                </div>
                <div class="card">
                    <h3 class="text-gray-400 font-medium mb-2">Win Rate</h3>
                    <p class="text-3xl font-bold text-blue-400">${winRate}%</p>
                </div>
                <div class="card">
                    <h3 class="text-gray-400 font-medium mb-2">Avg P&L</h3>
                    <p class="text-3xl font-bold text-purple-400">$${totalTrades > 0 ? (totalPnL / totalTrades).toFixed(2) : '0.00'}</p>
                </div>
            </div>
            
            <!-- Trade Log Table -->
            <div class="card overflow-hidden">
                <div class="overflow-x-auto">
                    <table class="w-full">
                        <thead class="bg-gray-700">
                            <tr>
                                <th class="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">Date</th>
                                <th class="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">Symbol</th>
                                <th class="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">Side</th>
                                <th class="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">Quantity</th>
                                <th class="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">Price</th>
                                <th class="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">P&L</th>
                                <th class="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">Setup</th>
                                <th class="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">Status</th>
                                <th class="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">Actions</th>
                            </tr>
                        </thead>
                        <tbody class="bg-gray-800 divide-y divide-gray-700">
                            ${journaledTrades.map(trade => `
                                <tr class="hover:bg-gray-700 transition-colors">
                                    <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-300">
                                        <div class="flex flex-col">
                                            <span class="font-medium">${trade.date}</span>
                                            <span class="text-xs text-gray-500">${trade.time}</span>
                                        </div>
                                    </td>
                                    <td class="px-6 py-4 whitespace-nowrap text-sm font-medium text-white">
                                        ${trade.symbol}
                                    </td>
                                    <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-300">
                                        <span class="px-2 py-1 text-xs rounded-full ${trade.side === 'BUY' ? 'bg-green-900 text-green-200' : 'bg-red-900 text-red-200'}">
                                            ${trade.side}
                                        </span>
                                    </td>
                                    <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-300">
                                        ${trade.quantity}
                                    </td>
                                    <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-300">
                                        $${parseFloat(trade.price || 0).toFixed(2)}
                                    </td>
                                    <td class="px-6 py-4 whitespace-nowrap text-sm font-medium">
                                        <span class="${parseFloat(trade.pnl || 0) >= 0 ? 'text-green-400' : 'text-red-400'}">
                                            ${parseFloat(trade.pnl || 0) >= 0 ? '+' : ''}$${parseFloat(trade.pnl || 0).toFixed(2)}
                                        </span>
                                    </td>
                                    <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-300">
                                        <span class="px-2 py-1 text-xs rounded-full bg-blue-900 text-blue-200">
                                            ${trade.journalData && trade.journalData.setupType || 'N/A'}
                                        </span>
                                    </td>
                                    <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-300">
                                        <span class="px-2 py-1 text-xs rounded-full bg-green-900 text-green-200">
                                            ✓ Journaled
                                        </span>
                                    </td>
                                    <td class="px-6 py-4 whitespace-nowrap text-sm font-medium">
                                        <div class="flex items-center space-x-2">
                                            <button onclick="app.viewTradeDetails('${trade.tradeId || trade.id}')" 
                                                    class="text-blue-400 hover:text-blue-300 transition-colors" title="View Details">
                                                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path>
                                                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"></path>
                                                </svg>
                                            </button>
                                            <button onclick="app.editTrade('${trade.tradeId || trade.id}')" 
                                                    class="text-yellow-400 hover:text-yellow-300 transition-colors" title="Edit Trade">
                                                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path>
                                                </svg>
                                            </button>
                                            <button onclick="app.deleteTrade('${trade.tradeId || trade.id}')" 
                                                    class="text-red-400 hover:text-red-300 transition-colors" title="Delete Trade">
                                                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path>
                                                </svg>
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            </div>
        `;
    }
};
