# IFT Performance Tracker

A professional trading journal and performance tracker for funded traders, built with vanilla JavaScript and Firebase.

## 🚨 URGENT: Need Help with Non-Trading Reasons Bug

**Live Demo**: https://ift-tracker.web.app

### Current Issue
The "Add Reason" button in Settings → Non-Trading Reasons causes:
1. JavaScript errors
2. Form submission cancellation 
3. User redirection to wrong tab

**Steps to reproduce:**
1. Go to https://ift-tracker.web.app
2. Navigate to Settings → 📅 Non-Trading Reasons
3. Click "+ Add Reason" button
4. Observe console errors and unwanted behavior

## 🎯 What's Working Perfectly (DON'T BREAK)

### ✅ Risk Management Section
Beautiful progress bar showing risk buffer and loss zones - **WORKING PERFECTLY**

### ✅ Target Level Section  
Three-phase progress tracking (Recovery → Progress → Achievement) - **WORKING PERFECTLY**

### ✅ Core Features
- CSV upload and trade analysis
- Real-time P&L calculations
- Trading calendar
- Performance analytics
- Firebase authentication

## 🏗️ Tech Stack

- **Frontend**: Vanilla JavaScript (ES6 modules), HTML5, CSS3, Tailwind CSS
- **Backend**: Firebase (Firestore, Authentication, Hosting)
- **Charts**: Chart.js
- **CSV Processing**: PapaParse

## 📁 Project Structure

```
├── public/                     # Frontend files
│   ├── js/
│   │   ├── app-fixed.js       # Main application (CURRENT ACTIVE)
│   │   ├── ui-components-v22.js # UI components (CURRENT ACTIVE)
│   │   ├── firebase-service.js # Firebase integration
│   │   ├── data-processor.js  # Data processing
│   │   └── config.js          # Configuration
│   ├── css/
│   ├── images/
│   └── index.html
├── firebase.json              # Firebase configuration
├── firestore.rules           # Database security rules
└── package.json              # Dependencies
```

## 🚀 Quick Start

```bash
# Clone the repository
git clone [REPO_URL]
cd ift-tracker

# Install dependencies
npm install

# Install Firebase CLI (if not already installed)
npm install -g firebase-tools

# Login to Firebase
firebase login

# Deploy to test
firebase deploy --only hosting
```

## 🐛 The Bug Details

### Location
- **File**: `public/js/app-fixed.js`
- **Function**: `addNonTradingReason()` (around line 5864)
- **HTML**: Settings form with "Add Reason" button

### Error Messages
```
Form submission canceled because the form is not connected
Uncaught TypeError: defaultConfigs.nonTradingReasons is not iterable
```

### What We've Tried
1. ✅ Safe array initialization in constructor
2. ✅ Try-catch error handling
3. ✅ Form submission prevention (`event.preventDefault()`, `type="button"`)
4. ✅ Tab state preservation
5. ✅ Multiple cache-busting strategies
6. ✅ Extensive debugging
7. ❌ Still not working

### Expected Behavior
- Click "+ Add Reason" button
- Add new custom reason to the list
- Stay on Non-Trading Reasons tab
- No JavaScript errors

### Actual Behavior
- Click "+ Add Reason" button
- Console shows debug messages (function executes)
- Form submission error occurs
- User gets redirected to Capital tab

## 🎯 What We Need

**A JavaScript/Firebase expert who can:**
1. Clone this repo
2. Run it locally
3. Debug the form submission issue
4. Fix the Non-Trading Reasons functionality
5. **Preserve the working Risk Management and Target Level sections**

## 📊 Current Status

- **Version**: V26 - AGGRESSIVE DEBUG
- **Live URL**: https://ift-tracker.web.app
- **Status**: 95% working, just this one bug blocking daily use
- **Priority**: High (affects daily trading workflow)

## 🤝 Contributing

We desperately need help with this specific bug! If you're a JavaScript expert:

1. Fork this repository
2. Test the issue locally
3. Fix the Non-Trading Reasons "Add Reason" button
4. Submit a pull request

**Reward**: Eternal gratitude from a frustrated trader! 😅

## 📞 Contact

- **Issue**: Non-Trading Reasons "Add Reason" button
- **Urgency**: High
- **Scope**: Single function fix needed

---

**Note**: The Risk Management and Target Level progress bars took significant effort to implement and are working perfectly. Please preserve these while fixing the Non-Trading Reasons issue.
