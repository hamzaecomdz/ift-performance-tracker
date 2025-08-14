// Data Processing Module
export class DataProcessor {
    constructor() {
        this.cache = new Map();
        this.cacheTimeout = 5 * 60 * 1000; // 5 minutes
    }

    // Enhanced Trade Building Logic - CSV Only
    buildCompleteTrades(transactions) {
        console.log("🔄 Processing", transactions.length, "transactions from CSV");
        
        if (!transactions || transactions.length === 0) {
            console.log("❌ No transactions provided");
            return [];
        }
        
        // Log sample transaction structure
        console.log("📋 Sample transaction structure:", Object.keys(transactions[0] || {}));
        console.log("📋 Sample transaction data:", transactions[0]);
        
        const positions = {};
        
        // Group transactions by Position ID
        transactions.forEach((tx, index) => {
            if (!tx || !tx['Position ID']) {
                console.log(`⚠️ Invalid transaction at index ${index}:`, tx);
                return;
            }
            
            const posId = tx['Position ID'];
            if (!positions[posId]) {
                positions[posId] = { 
                    id: posId, 
                    symbol: tx['Instrument'], 
                    account: tx['Account'],
                    transactions: [] 
                };
            }
            positions[posId].transactions.push(tx);
        });

        console.log("📊 Grouped into", Object.keys(positions).length, "positions");
        console.log("📋 Position IDs:", Object.keys(positions));

        // Build enhanced trades from positions
        const completeTrades = Object.values(positions).map(position => {
            console.log(`🔨 Building trade for position ${position.id} (${position.symbol})`);
            const trade = this.buildEnhancedTrade(position);
            if (trade) {
                console.log(`✅ Built trade for ${position.symbol}: ${trade.direction} $${trade.grossPL} (${trade.quantity} shares)`);
            } else {
                console.log(`❌ Failed to build trade for position ${position.id}`);
            }
            return trade;
        }).filter(trade => trade !== null);

        console.log("✅ Built", completeTrades.length, "complete trades with enhanced data");
        return completeTrades;
    }

    // Build enhanced trade with detailed analysis
    buildEnhancedTrade(position) {
        const transactions = position.transactions.sort((a, b) => 
            new Date(a.Date) - new Date(b.Date)
        );

        const openingTx = transactions.find(t => 
            t['Position status'] && t['Position status'].trim() === 'Opened'
        );
        const closingTx = transactions.find(t => 
            t['Position status'] && t['Position status'].trim() === 'Closed'
        );

        if (!openingTx || !closingTx) {
            console.log(`⚠️ Incomplete trade for Position ID ${position.id}`);
            return null;
        }

        // Calculate enhanced metrics
        const entryDateTime = this.parseDateTime(openingTx.Date);
        const exitDateTime = this.parseDateTime(closingTx.Date);
        const holdDuration = exitDateTime - entryDateTime; // milliseconds
        
        const openPrice = this.parseNumber(openingTx.Price);
        const closePrice = this.parseNumber(closingTx.Price);
        
        // Fix quantity calculation - use opening transaction Trade amount
        const quantity = this.parseNumber(openingTx['Trade amount']);
        console.log(`📊 ${position.symbol} quantity: ${quantity} (from opening Trade amount: ${openingTx['Trade amount']})`);
        
        const grossPL = this.parseNumber(closingTx['Gross P&L']);
        
        // Calculate fees using the configured fee structure
        // Count total transactions (entries + exits) for fee calculation
        const totalTransactions = transactions.length;
        const quantity = this.parseNumber(openingTx['Trade amount']);
        
        // Use default fee configuration (will be overridden by user settings)
        const commissionPerShare = 0.007;
        const minimumCommission = 1.5;
        
        // Calculate total fees: max(quantity × commission_per_share, minimum) × number_of_transactions
        const feePerTransaction = Math.max(quantity * commissionPerShare, minimumCommission);
        const totalFees = feePerTransaction * totalTransactions;
        
        // Calculate net P&L (Gross P&L - Total Fees)
        const netPL = grossPL - totalFees;
        
        console.log(`💰 P&L Calculation for ${position.symbol}:`, {
            grossPL: grossPL,
            totalTransactions: totalTransactions,
            quantity: quantity,
            feePerTransaction: feePerTransaction,
            totalFees: totalFees,
            netPL: netPL
        });
        
        // Detect scaling transactions
        const scalingTxs = transactions.filter(t => 
            t['Position status'] && t['Position status'].trim() === 'Increased'
        );

        // Calculate price movement and efficiency
        const direction = openingTx.Operation === 'Buy' ? 'Long' : 'Short';
        const priceMove = direction === 'Long' ? 
            ((closePrice - openPrice) / openPrice) * 100 :
            ((openPrice - closePrice) / openPrice) * 100;

        const maxPossiblePL = Math.abs(closePrice - openPrice) * quantity;
        const efficiency = maxPossiblePL > 0 ? (Math.abs(grossPL) / maxPossiblePL) * 100 : 0;

        return {
            // Basic trade info
            id: position.id,
            symbol: position.symbol,
            account: position.account,
            direction: direction,
            
            // Timing analysis
            entryDate: this.parseDate(openingTx.Date),
            entryTime: this.parseTime(openingTx.Date),
            exitDate: this.parseDate(closingTx.Date),
            exitTime: this.parseTime(closingTx.Date),
            holdDurationMs: holdDuration,
            holdDurationMinutes: Math.round(holdDuration / (1000 * 60)),
            
            // Price and execution data
            openPrice: openPrice,
            closePrice: closePrice,
            quantity: quantity,
            
            // Performance metrics
            grossPL: grossPL,
            netPL: netPL, // Calculated using fee configuration
            totalFees: totalFees,
            totalTransactions: totalTransactions,
            priceMovementPercent: priceMove,
            executionEfficiency: efficiency,
            
            // Position management
            wasScaled: scalingTxs.length > 0,
            scalingTransactions: scalingTxs.length,
            maxPosition: Math.max(...transactions.map(t => this.parseNumber(t['Position amount']))),
            
            // Market timing
            entryHour: entryDateTime.getHours(),
            entryDayOfWeek: entryDateTime.getDay(),
            
            // Trade type analysis
            tradeType: openingTx.Type || 'Market',
            
            // Raw transaction data for detailed analysis
            allTransactions: transactions,
            
            // Journal data (to be filled by user)
            journalData: null
        };
    }

    // Group trades by date
    groupTradesByDate(trades) {
        return trades.reduce((acc, trade) => {
            // Use entryDate from the enhanced trade object
            const date = trade.entryDate || trade.date;
            if (!date) {
                console.log('⚠️ Trade missing date:', trade);
                return acc;
            }
            if (!acc[date]) acc[date] = [];
            acc[date].push(trade);
            return acc;
        }, {});
    }

    // Analytics Calculation with starting capital
    calculateAnalytics(tradingData, startingCapital = 50000) {
        const cacheKey = 'analytics_' + JSON.stringify(tradingData.map(d => d.id)).slice(0, 50) + '_' + startingCapital;
        
        // Check cache
        if (this.cache.has(cacheKey)) {
            const cached = this.cache.get(cacheKey);
            if (Date.now() - cached.timestamp < this.cacheTimeout) {
                return cached.data;
            }
        }

        const analytics = this._computeAnalytics(tradingData, startingCapital);
        
        // Cache result
        this.cache.set(cacheKey, {
            data: analytics,
            timestamp: Date.now()
        });

        return analytics;
    }

    _computeAnalytics(data, startingCapital = 50000) {
        console.log('🔄 Computing analytics with starting capital:', startingCapital);
        
        const allTrades = data.flatMap(day => 
            day.trades ? day.trades.map(t => ({...t, date: day.date })) : []
        );
        
        if (allTrades.length === 0) {
            console.log('📊 No trades found, returning empty analytics');
            return { 
                totalNetPL: 0, 
                totalTrades: 0, 
                insights: [],
                winRate: 0,
                avgWin: 0,
                avgLoss: 0,
                profitFactor: 0,
                tradingDays: data.length,
                perfBySetup: {},
                dailyPLSeries: [],
                cumulativePLSeries: [],
                winLossDistribution: { wins: 0, losses: 0 },
                bestDay: null,
                worstDay: null,
                longestWinStreak: 0,
                longestLossStreak: 0,
                // Enhanced metrics
                currentCapital: startingCapital,
                totalReturn: 0,
                avgHoldTime: 0,
                executionEfficiency: 0,
                scalingFrequency: 0,
                timeOfDayPerformance: {},
                instrumentPerformance: {}
            };
        }

        console.log('📈 Processing', allTrades.length, 'trades');

        // Basic metrics
        const totalNetPL = allTrades.reduce((acc, t) => acc + (t.netPL || t.grossPL || 0), 0);
        const currentCapital = startingCapital + totalNetPL;
        const totalReturn = (totalNetPL / startingCapital) * 100;
        
        const winningTrades = allTrades.filter(t => (t.netPL || t.grossPL || 0) > 0);
        const losingTrades = allTrades.filter(t => (t.netPL || t.grossPL || 0) < 0);
        const totalProfit = winningTrades.reduce((acc, t) => acc + (t.netPL || t.grossPL || 0), 0);
        const totalLoss = losingTrades.reduce((acc, t) => acc + (t.netPL || t.grossPL || 0), 0);

        // Enhanced metrics (simplified)
        const avgHoldTime = allTrades.length > 0 ? 
            allTrades.reduce((acc, t) => acc + (t.holdDurationMinutes || 0), 0) / allTrades.length : 0;
        
        const scaledTrades = allTrades.filter(t => t.wasScaled).length;
        const scalingFrequency = allTrades.length > 0 ? (scaledTrades / allTrades.length) * 100 : 0;

        // Performance by setup
        const perfBySetup = allTrades.reduce((acc, t) => {
            const setup = (t.journalData && t.journalData.setupType) || 'NoEvent';
            
            if (!acc[setup]) acc[setup] = { totalPL: 0, count: 0, winRate: 0 };
            acc[setup].totalPL += (t.netPL || t.grossPL || 0);
            acc[setup].count++;
            return acc;
        }, {});

        // Calculate win rates for setups
        Object.keys(perfBySetup).forEach(setup => {
            const setupTrades = allTrades.filter(t => {
                const tradeSetup = (t.journalData && t.journalData.setupType) || 'NoEvent';
                return tradeSetup === setup;
            });
            const setupWins = setupTrades.filter(t => (t.netPL || t.grossPL || 0) > 0).length;
            perfBySetup[setup].winRate = setupTrades.length > 0 ? (setupWins / setupTrades.length) * 100 : 0;
        });

        // Daily P/L series
        const dailyPLSeries = data.map(day => ({
            date: day.date,
            pl: day.totalPL || 0,
            tradesCount: day.trades ? day.trades.length : 0
        }));

        // Cumulative P/L series
        let cumulative = 0;
        const cumulativePLSeries = dailyPLSeries.map(day => {
            cumulative += day.pl;
            return {
                date: day.date,
                cumulative: cumulative,
                capitalValue: startingCapital + cumulative
            };
        });

        // Best and worst days
        const bestDay = dailyPLSeries.reduce((best, day) => 
            day.pl > (best && best.pl || -Infinity) ? day : best, null);
        const worstDay = dailyPLSeries.reduce((worst, day) => 
            day.pl < (worst && worst.pl || Infinity) ? day : worst, null);

        // Streak calculations
        const streaks = this.calculateStreaks(allTrades);

        // Simple insights
        const insights = [];
        if (totalReturn > 5) {
            insights.push({ 
                type: 'success', 
                text: `Great performance! You have a ${totalReturn.toFixed(2)}% return on your account.` 
            });
        }
        if (allTrades.length > 0) {
            const winRate = (winningTrades.length / allTrades.length) * 100;
            insights.push({ 
                type: 'info', 
                text: `You have completed ${allTrades.length} trades with a ${winRate.toFixed(1)}% win rate.` 
            });
        }

        console.log('✅ Analytics computed successfully');

        return {
            // Basic metrics
            totalNetPL,
            currentCapital,
            totalReturn,
            totalTrades: allTrades.length,
            winRate: allTrades.length > 0 ? (winningTrades.length / allTrades.length) * 100 : 0,
            avgWin: winningTrades.length > 0 ? totalProfit / winningTrades.length : 0,
            avgLoss: losingTrades.length > 0 ? totalLoss / losingTrades.length : 0,
            profitFactor: totalLoss !== 0 ? Math.abs(totalProfit / totalLoss) : 0,
            tradingDays: data.length,
            
            // Enhanced metrics
            avgHoldTime,
            executionEfficiency: 0, // Simplified for now
            scalingFrequency,
            
            // Performance breakdowns
            perfBySetup,
            timeOfDayPerformance: {}, // Simplified for now
            instrumentPerformance: {}, // Simplified for now
            
            // Series data
            dailyPLSeries,
            cumulativePLSeries,
            winLossDistribution: { wins: winningTrades.length, losses: losingTrades.length },
            
            // Extremes
            bestDay,
            worstDay,
            longestWinStreak: streaks.longestWinStreak,
            longestLossStreak: streaks.longestLossStreak,
            
            // Insights
            insights
        };
    }

    calculateStreaks(trades) {
        let currentWinStreak = 0;
        let currentLossStreak = 0;
        let longestWinStreak = 0;
        let longestLossStreak = 0;

        trades.forEach(trade => {
            if (trade.netPL > 0) {
                currentWinStreak++;
                currentLossStreak = 0;
                longestWinStreak = Math.max(longestWinStreak, currentWinStreak);
            } else if (trade.netPL < 0) {
                currentLossStreak++;
                currentWinStreak = 0;
                longestLossStreak = Math.max(longestLossStreak, currentLossStreak);
            }
        });

        return { longestWinStreak, longestLossStreak };
    }

    generateInsights({ perfBySetup, winRate, totalTrades, bestDay, worstDay, streaks }) {
        const insights = [];

        // Setup performance insights
        const setups = Object.entries(perfBySetup).sort((a, b) => b[1].totalPL - a[1].totalPL);
        if (setups.length > 0) {
            const bestSetup = setups[0];
            insights.push({ 
                type: 'success', 
                text: `Your most profitable setup is <strong>${bestSetup[0]}</strong>, with a total P/L of $${bestSetup[1].totalPL.toFixed(2)} and ${bestSetup[1].winRate.toFixed(1)}% win rate.` 
            });

            const worstSetup = setups[setups.length - 1];
            if (worstSetup[1].totalPL < 0) {
                insights.push({ 
                    type: 'warning', 
                    text: `Consider reviewing your <strong>${worstSetup[0]}</strong> setup - it has a total P/L of $${worstSetup[1].totalPL.toFixed(2)}.` 
                });
            }
        }

        // Win rate insights
        if (winRate < 40) {
            insights.push({ 
                type: 'warning', 
                text: `Your win rate of ${winRate.toFixed(1)}% is below 40%. Focus on trade selection and entry timing.` 
            });
        } else if (winRate > 70) {
            insights.push({ 
                type: 'success', 
                text: `Excellent win rate of ${winRate.toFixed(1)}%! You're showing strong trade selection skills.` 
            });
        }

        // Best/worst day insights
        if (bestDay && worstDay) {
            insights.push({ 
                type: 'info', 
                text: `Your best trading day was ${bestDay.date} (+$${bestDay.pl.toFixed(2)}) and worst was ${worstDay.date} ($${worstDay.pl.toFixed(2)}).` 
            });
        }

        // Streak insights
        if (streaks.longestWinStreak >= 5) {
            insights.push({ 
                type: 'success', 
                text: `Impressive ${streaks.longestWinStreak}-trade winning streak! Your consistency is paying off.` 
            });
        }

        if (streaks.longestLossStreak >= 5) {
            insights.push({ 
                type: 'warning', 
                text: `You had a ${streaks.longestLossStreak}-trade losing streak. Consider reviewing your risk management during drawdowns.` 
            });
        }

        // Sample size insights
        if (totalTrades < 10) {
            insights.push({ 
                type: 'info', 
                text: `You have ${totalTrades} trades logged. More data will provide better insights and statistics.` 
            });
        }

        return insights;
    }

    // Enhanced utility functions
    parseDateTime(dateString) {
        if (!dateString) return new Date();
        
        // Handle format: "06/08/2025 09:32:06"
        const [datePart, timePart] = dateString.split(' ');
        const [day, month, year] = datePart.split('/');
        const [hours, minutes, seconds] = timePart.split(':');
        
        return new Date(year, month - 1, day, hours, minutes, seconds);
    }

    parseTime(dateString) {
        if (!dateString) return '';
        const timePart = dateString.split(' ')[1];
        return timePart || '';
    }

    parseNumber(value) {
        if (!value) return 0;
        const cleaned = value.toString().replace(/[,\s]/g, '').replace(',', '.');
        return parseFloat(cleaned) || 0;
    }

    parseDate(dateString) {
        if (!dateString) return new Date().toISOString().split('T')[0];
        
        // Handle format: "06/08/2025 09:32:06" -> "2025-08-06"
        const datePart = dateString.split(' ')[0];
        const [day, month, year] = datePart.split('/');
        return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
    }

    // Clear cache
    clearCache() {
        this.cache.clear();
    }

    // Get cache stats
    getCacheStats() {
        return {
            size: this.cache.size,
            keys: Array.from(this.cache.keys())
        };
    }

    // Enhanced analysis functions
    calculateTimeOfDayPerformance(trades) {
        const hourlyPerf = {};
        
        trades.forEach(trade => {
            const hour = trade.entryHour || 0;
            if (!hourlyPerf[hour]) {
                hourlyPerf[hour] = { totalPL: 0, count: 0, winRate: 0 };
            }
            hourlyPerf[hour].totalPL += (trade.netPL || trade.grossPL || 0);
            hourlyPerf[hour].count++;
        });

        // Calculate win rates
        Object.keys(hourlyPerf).forEach(hour => {
            const hourTrades = trades.filter(t => (t.entryHour || 0) === parseInt(hour));
            const wins = hourTrades.filter(t => (t.netPL || t.grossPL || 0) > 0).length;
            hourlyPerf[hour].winRate = hourTrades.length > 0 ? (wins / hourTrades.length) * 100 : 0;
        });

        return hourlyPerf;
    }

    calculateInstrumentPerformance(trades) {
        const instrumentPerf = {};
        
        trades.forEach(trade => {
            const symbol = trade.symbol;
            if (!instrumentPerf[symbol]) {
                instrumentPerf[symbol] = { 
                    totalPL: 0, 
                    count: 0, 
                    winRate: 0,
                    avgHoldTime: 0,
                    scalingFreq: 0
                };
            }
            instrumentPerf[symbol].totalPL += (trade.netPL || trade.grossPL || 0);
            instrumentPerf[symbol].count++;
        });

        // Calculate additional metrics per instrument
        Object.keys(instrumentPerf).forEach(symbol => {
            const symbolTrades = trades.filter(t => t.symbol === symbol);
            const wins = symbolTrades.filter(t => (t.netPL || t.grossPL || 0) > 0).length;
            const scaledTrades = symbolTrades.filter(t => t.wasScaled).length;
            const avgHold = symbolTrades.reduce((acc, t) => acc + (t.holdDurationMinutes || 0), 0) / symbolTrades.length;
            
            instrumentPerf[symbol].winRate = symbolTrades.length > 0 ? (wins / symbolTrades.length) * 100 : 0;
            instrumentPerf[symbol].avgHoldTime = avgHold;
            instrumentPerf[symbol].scalingFreq = symbolTrades.length > 0 ? (scaledTrades / symbolTrades.length) * 100 : 0;
        });

        return instrumentPerf;
    }

    generateEnhancedInsights({ perfBySetup, winRate, totalTrades, bestDay, worstDay, streaks, avgHoldTime, scalingFrequency, totalReturn, timeOfDayPerformance, instrumentPerformance }) {
        const insights = [];

        // Setup performance insights
        const setups = Object.entries(perfBySetup).sort((a, b) => b[1].totalPL - a[1].totalPL);
        if (setups.length > 0) {
            const bestSetup = setups[0];
            insights.push({ 
                type: 'success', 
                text: `Your most profitable setup is <strong>${bestSetup[0]}</strong>, with a total P/L of $${bestSetup[1].totalPL.toFixed(2)} and ${bestSetup[1].winRate.toFixed(1)}% win rate.` 
            });

            const worstSetup = setups[setups.length - 1];
            if (worstSetup[1].totalPL < 0) {
                insights.push({ 
                    type: 'warning', 
                    text: `Consider reviewing your <strong>${worstSetup[0]}</strong> setup - it has a total P/L of $${worstSetup[1].totalPL.toFixed(2)}.` 
                });
            }
        }

        // No Event (discipline) insights
        const noEventSetup = setups.find(([name, data]) => name === 'NoEvent');
        if (noEventSetup) {
            const [name, data] = noEventSetup;
            const noEventPercentage = ((data.count / totalTrades) * 100).toFixed(1);
            
            if (data.count > 0) {
                if (data.totalPL < 0) {
                    insights.push({
                        type: 'warning',
                        text: `🚫 <strong>${noEventPercentage}% of your trades</strong> (${data.count} trades) were entered without waiting for planned events, resulting in <strong>$${Math.abs(data.totalPL).toFixed(2)} loss</strong>. Focus on patience and waiting for your planned setups to improve consistency.`
                    });
                } else {
                    insights.push({
                        type: 'info',
                        text: `⚠️ <strong>${noEventPercentage}% of your trades</strong> (${data.count} trades) were entered without waiting for planned events. Even though they were profitable ($${data.totalPL.toFixed(2)}), sticking to your plan will improve long-term consistency.`
                    });
                }

                // Additional discipline insights
                if (data.count > totalTrades * 0.2) { // More than 20% of trades
                    insights.push({
                        type: 'warning',
                        text: `📊 <strong>Discipline Alert:</strong> Over 20% of your trades lack planned events. Consider reviewing your entry criteria and practicing more patience before entering positions.`
                    });
                } else if (data.count <= totalTrades * 0.1) { // Less than 10% of trades
                    insights.push({
                        type: 'success',
                        text: `🎯 <strong>Excellent Discipline:</strong> Only ${noEventPercentage}% of your trades were entered without planned events. You're showing great patience and plan adherence!`
                    });
                }
            }
        } else {
            // No "No Event" trades found - excellent discipline
            insights.push({
                type: 'success',
                text: `🏆 <strong>Perfect Discipline:</strong> All your trades were based on planned events! This shows excellent patience and adherence to your trading strategy.`
            });
        }

        // Win rate insights
        if (winRate < 40) {
            insights.push({ 
                type: 'warning', 
                text: `Your win rate of ${winRate.toFixed(1)}% is below 40%. Focus on trade selection and entry timing.` 
            });
        } else if (winRate > 70) {
            insights.push({ 
                type: 'success', 
                text: `Excellent win rate of ${winRate.toFixed(1)}%! You're showing strong trade selection skills.` 
            });
        }

        // Hold time insights
        if (avgHoldTime > 0) {
            if (avgHoldTime < 5) {
                insights.push({ 
                    type: 'info', 
                    text: `You're a scalper! Average hold time of ${avgHoldTime.toFixed(1)} minutes. Consider if you're giving trades enough time to develop.` 
                });
            } else if (avgHoldTime > 60) {
                insights.push({ 
                    type: 'info', 
                    text: `You hold positions for an average of ${(avgHoldTime/60).toFixed(1)} hours. Make sure you're not holding losing trades too long.` 
                });
            }
        }

        // Scaling insights
        if (scalingFrequency > 20) {
            insights.push({ 
                type: 'info', 
                text: `You scale into ${scalingFrequency.toFixed(1)}% of your positions. Monitor if this improves or hurts your performance.` 
            });
        }

        // Time of day insights
        const bestHour = Object.entries(timeOfDayPerformance).reduce((best, [hour, data]) => 
            data.totalPL > (best && best.data && best.data.totalPL || -Infinity) ? { hour, data } : best, null);
        
        if (bestHour) {
            insights.push({ 
                type: 'success', 
                text: `Your best trading hour is ${bestHour.hour}:00 with $${bestHour.data.totalPL.toFixed(2)} total P/L from ${bestHour.data.count} trades.` 
            });
        }

        // Instrument insights
        const bestInstrument = Object.entries(instrumentPerformance).reduce((best, [symbol, data]) => 
            data.totalPL > (best && best.data && best.data.totalPL || -Infinity) ? { symbol, data } : best, null);
        
        if (bestInstrument) {
            insights.push({ 
                type: 'success', 
                text: `<strong>${bestInstrument.symbol}</strong> is your most profitable instrument with $${bestInstrument.data.totalPL.toFixed(2)} from ${bestInstrument.data.count} trades.` 
            });
        }

        // Return insights
        if (totalReturn > 10) {
            insights.push({ 
                type: 'success', 
                text: `Outstanding ${totalReturn.toFixed(2)}% return! You're significantly outperforming most traders.` 
            });
        } else if (totalReturn < -5) {
            insights.push({ 
                type: 'warning', 
                text: `Current return of ${totalReturn.toFixed(2)}% needs attention. Review your risk management and trade selection.` 
            });
        }

        // Sample size insights
        if (totalTrades < 10) {
            insights.push({ 
                type: 'info', 
                text: `You have ${totalTrades} trades logged. More data will provide better insights and statistics.` 
            });
        }

        return insights;
    }
}

// Export singleton instance
export const dataProcessor = new DataProcessor();
