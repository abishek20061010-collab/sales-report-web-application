# Daily Sales Report

A web application for tracking daily sales and viewing revenue summaries. Data is synced with Firebase Firestore.

## Features

- **Add sales**: Enter amount, units sold, optional date (defaults to today), and optional notes
- **Revenue dashboard**: View period revenue, total units sold, daily, monthly, and yearly revenue
- **Date range filter**: View revenue from a specific date range
- **Sales history**: Table of all entries with delete option
- **Show more**: Paginate through large sale lists

## Setup

### 1. Firebase configuration

1. Paste your Firebase config into `js/firebase-config.js` (apiKey, projectId, appId, etc.)
2. In Firebase Console, go to **Firestore Database** and create a database (start in test mode if needed)
3. Set Firestore security rules (Firebase Console → Firestore → Rules). Use the contents of `firestore.rules`:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /sales/{saleId} {
      allow read, write: if true;
    }
  }
}
```

### 2. Run the app

Open `index.html` in a web browser, or use a local server:

```bash
# Using Python
python -m http.server 8080

# Using Node.js (npx)
npx serve .
```

Then visit `http://localhost:8080` (or the port shown).

## Data Storage

Data is stored in Firebase Firestore under the `sales` collection. Each document has: `amount`, `date`, `createdAt`, `unitsSold`, `notes`. Data syncs in real time across devices.

## Security

The provided `firestore.rules` allows open read/write for development. For production, add Firebase Authentication and restrict access:

```
allow read, write: if request.auth != null;
```
