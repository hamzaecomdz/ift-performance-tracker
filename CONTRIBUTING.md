# Contributing to IFT Performance Tracker

## 🚨 URGENT: Non-Trading Reasons Bug Fix Needed

We need help fixing a specific bug in the Non-Trading Reasons functionality.

### The Problem

**Location**: Settings → 📅 Non-Trading Reasons → "+ Add Reason" button

**Symptoms**:
1. Button click triggers form submission error
2. Console error: "Form submission canceled because the form is not connected"
3. User gets redirected to Capital tab instead of staying on Non-Trading Reasons
4. Function executes (debug messages show) but form submission interferes

### How to Reproduce

1. **Clone and run locally**:
   ```bash
   git clone [REPO_URL]
   cd ift-tracker
   npm install
   firebase serve --only hosting
   ```

2. **Or test on live site**: https://ift-tracker.web.app

3. **Steps**:
   - Go to Settings
   - Click "📅 Non-Trading Reasons" tab
   - Click "+ Add Reason" button
   - Open browser console to see errors

### Key Files to Focus On

1. **`public/js/app-fixed.js`** (line ~5864):
   ```javascript
   addNonTradingReason() {
       // This function executes but form submission interferes
   }
   ```

2. **Settings HTML** (line ~5338):
   ```html
   <form id="settings-form">
       <!-- Add Reason button is inside this form -->
   </form>
   ```

3. **Button HTML** (line ~5446):
   ```html
   <button type="button" onclick="event.stopPropagation(); event.preventDefault(); app.addNonTradingReason(); return false;">
       + Add Reason
   </button>
   ```

### What We've Tried

- ✅ `type="button"` on button
- ✅ `event.preventDefault()` and `event.stopPropagation()`
- ✅ `return false` from onclick
- ✅ Try-catch error handling
- ✅ Safe array initialization
- ✅ Tab state preservation
- ❌ Still getting form submission errors

### Debugging Available

The current version has extensive console logging. When you click the button, you'll see:
- `🚀 BUTTON CLICKED - Calling addNonTradingReason`
- `🚀 ADD REASON BUTTON CLICKED - Starting function`
- Various debug messages showing the function executes
- `🏁 ADD REASON FUNCTION COMPLETED`
- Then the form submission error occurs

### What We Need

**A solution that**:
1. Prevents the form submission when clicking "+ Add Reason"
2. Allows the function to complete without interference
3. Keeps the user on the Non-Trading Reasons tab
4. **Preserves all other working functionality** (especially Risk Management and Target Level sections)

### Possible Solutions to Try

1. **Move button outside the form**
2. **Use event delegation instead of inline onclick**
3. **Replace form with div container**
4. **Add form submission handler that ignores Add Reason clicks**
5. **Use different event handling approach**

### Testing Your Fix

After implementing a fix:

1. **Test the Add Reason button** - should work without errors
2. **Test other settings** - should still save properly
3. **Test Risk Management section** - should show progress bars correctly
4. **Test Target Level section** - should show progress bars correctly
5. **Test tab switching** - should work smoothly

### Submitting Your Fix

1. Fork the repository
2. Create a branch: `git checkout -b fix-non-trading-reasons`
3. Make your changes
4. Test thoroughly
5. Commit: `git commit -m "Fix: Non-Trading Reasons Add Reason button"`
6. Push: `git push origin fix-non-trading-reasons`
7. Create a Pull Request

### Questions?

If you need clarification on any part of the codebase or the bug, please:
1. Open an issue with your questions
2. Reference the specific file and line numbers
3. Include any console errors you're seeing

**Thank you for helping fix this frustrating bug!** 🙏
