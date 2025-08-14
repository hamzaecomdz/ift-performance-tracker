// Configuration for IFT Tracker
export const firebaseConfig = {
    apiKey: "AIzaSyCc6R0ox6sxKf94k_inQ9tWdmpN3iuej2E",
    authDomain: "ift-tracker.firebaseapp.com",
    projectId: "ift-tracker",
    storageBucket: "ift-tracker.firebasestorage.app",
    messagingSenderId: "332699717270",
    appId: "1:332699717270:web:c45fb3e1a7e6fe906afcb7",
    measurementId: "G-17YMJFM0Z0"
};

// Default application configurations
export const defaultConfigs = {
    challengeConfig: {
        profitTarget: 5000,
        maxTotalDrawdown: -3000,
        maxDailyDrawdown: -2000,
        minTradingDays: 4,
        startingCapital: 50000,
    },
    
    iftWatchlist: ['EBAY', 'UBER', 'GOOG', 'JD', 'JPM', 'PYPL', 'SBUX', 'MU'],
    
    strategyDefinitions: {
        identify: ['Elephant', 'Tail', '180', 'RBI/GBI'],
        position: ['+++', '++', '+', 'Trap', '-', '--', '---'],
        event: ['Anticipate', 'Confirm'],
        initialStop: ['Event', 'MLPT'],
        add: ['None', 'RBI/GBI', 'First PB'],
        profits: ['Three pushes', 'New high/low'],
        stopAdjusts: ['Break even', 'Pivot', 'Big bar', 'Bar/bar', 'Color', 'Power Trend', 'Time']
    },
    
    // Default Non-Trading Reasons
    nonTradingReasons: [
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
    ],
    
    // Enhanced Journaling Configuration
    journalingConfig: {
        setupTypes: [
            { value: 'Elephant', label: '🐘 Elephant', description: 'Large momentum move' },
            { value: 'Tail', label: '🦎 Tail', description: 'Reversal at extreme' },
            { value: '180', label: '🔄 180', description: 'Complete reversal pattern' },
            { value: 'RBI', label: '📈 RBI', description: 'Relative Buying Interest' },
            { value: 'GBI', label: '📉 GBI', description: 'Relative Selling Interest' }
        ],
        
        positionSizes: [
            { value: 'S', label: 'S', description: 'Small position' },
            { value: 'M', label: 'M', description: 'Medium position' },
            { value: 'L', label: 'L', description: 'Large position' }
        ],
        
        positionStrengths: [
            { value: '+++', label: '+++ Strong', description: 'Very strong setup', color: 'green' },
            { value: '++', label: '++ Good', description: 'Good setup', color: 'green' },
            { value: '+', label: '+ Average', description: 'Average setup', color: 'yellow' },
            { value: 'Trap', label: '🪤 Trap', description: 'Trap setup', color: 'orange' },
            { value: '-', label: '- Weak', description: 'Weak setup', color: 'red' },
            { value: '--', label: '-- Poor', description: 'Poor setup', color: 'red' },
            { value: '---', label: '--- Bad', description: 'Very bad setup', color: 'red' }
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
            { value: 'RBI/GBI (not far from 20)', label: 'RBI/GBI (not far from 20)', description: 'Relative interest near 20 level' },
            { value: 'First PB (in top/bottom 50%)', label: 'First PB (in top/bottom 50%)', description: 'First pullback in range' },
            { value: 'Volume spike', label: 'Volume spike', description: 'Unusual volume activity' },
            { value: 'Gap play', label: 'Gap play', description: 'Gap-based setup' },
            { value: 'News catalyst', label: 'News catalyst', description: 'News-driven setup' }
        ],
        
        profitCriteria: [
            { value: 'Three pushes (before pullback)', label: 'Three pushes (before pullback)', description: 'Three momentum pushes' },
            { value: 'New high/low (after pullback)', label: 'New high/low (after pullback)', description: 'New extreme after pullback' },
            { value: 'Target level reached', label: 'Target level reached', description: 'Predetermined target hit' },
            { value: 'Time-based exit', label: 'Time-based exit', description: 'Time-based profit taking' },
            { value: 'Momentum exhaustion', label: 'Momentum exhaustion', description: 'Loss of momentum signal' }
        ],
        
        stopAdjustments: [
            { value: 'Break even (after 3 pushes)', label: 'Break even (after 3 pushes)', description: 'Move stop to break even' },
            { value: 'Pivot (after 80% to prior H/L)', label: 'Pivot (after 80% to prior H/L)', description: 'Pivot-based adjustment' },
            { value: 'Trailing stop', label: 'Trailing stop', description: 'Trailing stop adjustment' },
            { value: 'No adjustment', label: 'No adjustment', description: 'Keep original stop' },
            { value: 'Big bar (not far from 20)', label: 'Big bar (not far from 20)', description: 'Big bar adjustment' }
        ],
        
        // Additional criteria for advanced analysis
        barAnalysis: [
            { value: 'Bar/bar', label: 'Bar/bar (only far from 20)', description: 'Bar-to-bar analysis' },
            { value: 'Color', label: 'Color (after 2 pushes beyond)', description: 'Color change analysis' },
            { value: 'Power Trend', label: 'Power Trend (only 8ma)', description: 'Power trend with 8MA' },
            { value: 'Time', label: 'Time (8-10 bars)', description: 'Time-based analysis' }
        ],
        
        // Reference notes
        notes: {
            profitTargets: 'Note: No PT\'s on a power bar',
            general: 'Based on your trading methodology checklist'
        }
    },
    
    feedbackDefinitions: {
        mistakes: ['Chased the price', 'Exited too early', 'Exited too late', 'Oversized position'],
        psychology: ['Focused', 'Anxious / FOMO', 'Tired / Distracted', 'Angry / Revenge Trading']
    }
};

// App constants
export const APP_CONSTANTS = {
    VERSION: '8.0.0',
    CACHE_DURATION: 5 * 60 * 1000, // 5 minutes
    MAX_FILE_SIZE: 10 * 1024 * 1024, // 10MB
    SUPPORTED_FILE_TYPES: ['.csv', '.html'],
    TOAST_DURATION: 3000,
    ANIMATION_DURATION: 300
};

// Environment detection
export const ENV = {
    isDevelopment: window.location.hostname === 'localhost',
    isProduction: window.location.hostname.includes('firebaseapp.com'),
    version: APP_CONSTANTS.VERSION
};
