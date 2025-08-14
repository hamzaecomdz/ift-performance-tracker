#!/bin/bash

# IFT Tracker Deployment Script
echo "🚀 Starting IFT Tracker deployment..."

# Check if Firebase CLI is installed
if ! command -v firebase &> /dev/null; then
    echo "❌ Firebase CLI not found. Installing..."
    npm install -g firebase-tools
fi

# Check if logged in to Firebase
if ! firebase projects:list &> /dev/null; then
    echo "🔐 Please log in to Firebase..."
    firebase login
fi

# Validate Firebase project
echo "📋 Validating Firebase configuration..."
if [ ! -f "firebase.json" ]; then
    echo "❌ firebase.json not found. Please run 'firebase init' first."
    exit 1
fi

# Check if public directory exists
if [ ! -d "public" ]; then
    echo "❌ Public directory not found."
    exit 1
fi

# Validate required files
required_files=("public/index.html" "public/js/app.js" "public/css/styles.css" "firestore.rules")
for file in "${required_files[@]}"; do
    if [ ! -f "$file" ]; then
        echo "❌ Required file missing: $file"
        exit 1
    fi
done

echo "✅ All required files found."

# Build step (if needed)
echo "🔨 Running build process..."
# Add any build steps here if needed in the future

# Deploy to Firebase
echo "🚀 Deploying to Firebase..."

# Deploy Firestore rules first
echo "📄 Deploying Firestore rules..."
firebase deploy --only firestore:rules

# Deploy Firestore indexes
echo "📊 Deploying Firestore indexes..."
firebase deploy --only firestore:indexes

# Deploy hosting
echo "🌐 Deploying to Firebase Hosting..."
firebase deploy --only hosting

# Check deployment status
if [ $? -eq 0 ]; then
    echo "✅ Deployment successful!"
    echo "🌍 Your app is live at: https://$(firebase use | grep -o '[^[:space:]]*\.firebaseapp\.com')"
    echo ""
    echo "📊 Next steps:"
    echo "  - Test your app in production"
    echo "  - Monitor Firebase Console for usage"
    echo "  - Check Analytics for user engagement"
    echo ""
    echo "🔧 Useful commands:"
    echo "  firebase hosting:channel:deploy preview  # Deploy to preview channel"
    echo "  firebase functions:log                   # View function logs"
    echo "  firebase serve                          # Test locally"
else
    echo "❌ Deployment failed. Check the errors above."
    exit 1
fi
