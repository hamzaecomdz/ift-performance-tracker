// Simplified calendar function that ONLY uses Trade Log database
async getTradingCalendarHTML() {
    console.log('🎨 Calendar: Loading ONLY from Trade Log database');
    
    // Get current month/year or from state if navigating
    const currentDate = new Date();
    const displayMonth = this.state.calendarMonth !== undefined ? this.state.calendarMonth : currentDate.getMonth();
    const displayYear = this.state.calendarYear !== undefined ? this.state.calendarYear : currentDate.getFullYear();
    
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
    
    // Initialize calendar data - ONLY from Trade Log
    const tradingDays = {};
    const dayProfits = {};
    const journaledDays = {};
    const nonTradingDays = JSON.parse(localStorage.getItem('nonTradingDays') || '{}');
    
    // Load ONLY completed journals from Firebase (Trade Log)
    console.log('📊 Loading Trade Log for calendar display...');
    const journalsResult = await this.getCompletedJournalsDirectly();
    
    let hasAnyTradingData = false;
    let firstTradingDay = null;
    const tradingMonths = new Set();
    
    if (journalsResult.success && journalsResult.trades.length > 0) {
        console.log('📊 Found', journalsResult.trades.length, 'trades in Trade Log for calendar');
        hasAnyTradingData = true;
        
        // Process ONLY completed journals (Trade Log entries)
        journalsResult.trades.forEach(trade => {
            const tradeDate = trade.date; // Should be in YYYY-MM-DD format
            console.log('📅 Processing trade date:', tradeDate, 'Symbol:', trade.symbol, 'P&L:', trade.pnl);
            
            const tradeDateObj = new Date(tradeDate);
            const tradeMonth = tradeDateObj.getMonth();
            const tradeYear = tradeDateObj.getFullYear();
            
            // Add to trading months for navigation
            const monthKey = `${tradeYear}-${tradeMonth}`;
            tradingMonths.add(monthKey);
            
            // Only process trades for the current display month
            if (tradeMonth === displayMonth && tradeYear === displayYear) {
                const day = tradeDateObj.getDate();
                console.log('📅 Adding trade to calendar day:', day, 'P&L:', trade.pnl);
                
                tradingDays[day] = true;
                
                // Initialize day P&L if not exists
                if (!dayProfits[day]) {
                    dayProfits[day] = 0;
                }
                
                // Add to day's P&L (trade.pnl should already be net P&L)
                dayProfits[day] += parseFloat(trade.pnl || 0);
                
                // Mark as journaled (Trade Log entries are always journaled)
                journaledDays[day] = true;
            }
        });
        
        // Find first trading day from all completed journals
        const allTradingDates = journalsResult.trades.map(t => t.date).sort();
        if (allTradingDates.length > 0) {
            firstTradingDay = new Date(allTradingDates[0]);
        }
        
        console.log('📊 Calendar data processed:', {
            displayMonth: displayMonth,
            displayYear: displayYear,
            tradingDays: Object.keys(tradingDays),
            dayProfits: dayProfits,
            journaledDays: Object.keys(journaledDays)
        });
    } else {
        console.log('📊 No Trade Log entries found for calendar');
    }

    // Rest of the calendar HTML generation code stays the same...
    // (This is just the data loading part that needed to be fixed)
}
