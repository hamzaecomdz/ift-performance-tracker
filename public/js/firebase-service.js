class FirebaseService {
    constructor() {
        this.app = null;
        this.db = null;
        this.auth = null;
        this.userId = null;
        this.isInitialized = false;
    }

    async initialize() {
        if (this.isInitialized) return;

        try {
            console.log('🔥 Initializing Firebase...');
            
            // Import Firebase modules
            const { initializeApp } = await import("https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js");
            const { getFirestore } = await import("https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js");
            const { getAuth, signInAnonymously } = await import("https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js");

            // Firebase configuration
            const firebaseConfig = {
                apiKey: "AIzaSyBKqKZKqKZKqKZKqKZKqKZKqKZKqKZKqKZ",
                authDomain: "ift-tracker.firebaseapp.com",
                projectId: "ift-tracker",
                storageBucket: "ift-tracker.appspot.com",
                messagingSenderId: "123456789012",
                appId: "1:123456789012:web:abcdefghijklmnop"
            };

            // Initialize Firebase
            this.app = initializeApp(firebaseConfig);
            this.db = getFirestore(this.app);
            this.auth = getAuth(this.app);

            // Sign in anonymously
            const userCredential = await signInAnonymously(this.auth);
            this.userId = userCredential.user.uid;
            
            console.log('✅ Firebase initialized successfully');
            console.log('👤 User ID:', this.userId);
            
            this.isInitialized = true;
            
        } catch (error) {
            console.error('❌ Firebase initialization failed:', error);
            throw error;
        }
    }

    // Save user settings
    async saveUserSettings(settings) {
        if (!this.userId) return;
        
        try {
            const { doc, setDoc } = await import("https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js");
            const settingsRef = doc(this.db, 'users', this.userId, 'settings', 'journaling');
            await setDoc(settingsRef, settings);
            console.log('✅ Settings saved');
        } catch (error) {
            console.error('❌ Error saving settings:', error);
        }
    }

    // Load user settings
    async loadUserSettings() {
        if (!this.userId) return null;
        
        try {
            const { doc, getDoc } = await import("https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js");
            const settingsRef = doc(this.db, 'users', this.userId, 'settings', 'journaling');
            const settingsDoc = await getDoc(settingsRef);
            
            if (settingsDoc.exists()) {
                console.log('✅ Settings loaded');
                return settingsDoc.data();
            }
            return null;
        } catch (error) {
            console.error('❌ Error loading settings:', error);
            return null;
        }
    }

    // Get all completed journals
    async getAllCompletedJournals() {
        if (!this.userId) {
            return { success: false, error: 'User not authenticated', trades: [] };
        }
        
        try {
            console.log('🔍 Fetching completed journals for user:', this.userId);
            
            const { collection, getDocs } = await import("https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js");
            const journalsRef = collection(this.db, 'users', this.userId, 'completedJournals');
            const snapshot = await getDocs(journalsRef);
            
            const journals = [];
            snapshot.forEach(doc => {
                const data = doc.data();
                journals.push({ 
                    id: doc.id, 
                    ...data,
                    // Ensure required fields exist
                    symbol: data.symbol || 'UNKNOWN',
                    date: data.date || 'Unknown',
                    pnl: data.pnl || 0,
                    entryTime: data.entryTime || '00:00:00'
                });
            });
            
            console.log(`✅ Loaded ${journals.length} completed journals`);
            return { success: true, trades: journals };
            
        } catch (error) {
            console.error('❌ Error loading journals:', error);
            return { success: false, error: error.message, trades: [] };
        }
    }

    // Fetch all trading data
    async fetchAllTradingData() {
        // Placeholder for trading data fetching
        return [];
    }

    // Save trading day
    async saveTradingDay(tradingDay) {
        if (!this.userId) return;
        
        try {
            const { doc, setDoc } = await import("https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js");
            const dayRef = doc(this.db, 'users', this.userId, 'tradingDays', tradingDay.date);
            await setDoc(dayRef, tradingDay);
            console.log('✅ Trading day saved');
        } catch (error) {
            console.error('❌ Error saving trading day:', error);
        }
    }

    // Error handling
    handleError(error, context) {
        console.error(`❌ Firebase error in ${context}:`, error);
        return `Error in ${context}: ${error.message}`;
    }
}

// Create and export singleton instance
const firebaseService = new FirebaseService();
export { firebaseService };
