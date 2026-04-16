# Storage Implementation Guide

This directory contains two interchangeable storage implementations with identical APIs. The application uses whichever is exported from `storage.ts`.

## Storage Options

### 1. SQLite (Recommended for Production)
**File:** `storage-sqlite.ts`

**Characteristics:**
- Uses `@capacitor-community/sqlite` for persistent device storage
- Creates a database file on the device (`caisse-secours.db`)
- Survives app restart and device reboot
- More efficient for large datasets
- Truly offline-first with full synchronization support
- **Best for:** Production builds, Android deployment

**Database:**
- Name: `caisse-secours.db`
- Location: Device-specific storage directory
- Tables: `clients`, `transactions`, `commission_config`

### 2. localStorage (Development/Testing Fallback)
**File:** `storage-localStorage.ts`

**Characteristics:**
- Uses browser's localStorage API
- Data persists only during the current application session
- Limited by browser storage quota (~5-10MB)
- Easier to inspect and debug (visible in browser DevTools)
- Works in web browsers for testing
- **Best for:** Development, testing, debugging, web-based testing

**Storage:**
- Keys: `clients`, `transactions`, `commissionConfig`
- Format: JSON strings
- Scope: Browser localStorage for current domain

## How to Switch Implementations

### Quick Switch
1. Open `storage.ts`
2. Comment out the SQLite export block
3. Uncomment the localStorage export block

Example:
```typescript
// Disable SQLite
/*
export { ... } from './storage-sqlite'
*/

// Enable localStorage
export { ... } from './storage-localStorage'
```

### Environment-Based Switching (Optional)
For automatic switching based on environment, you can modify `storage.ts` to use conditional imports:

```typescript
const useLocalStorage = process.env.STORAGE_TYPE === 'localStorage'

if (useLocalStorage) {
  export { ... } from './storage-localStorage'
} else {
  export { ... } from './storage-sqlite'
}
```

Then set the environment variable:
```bash
STORAGE_TYPE=localStorage npm run dev  # Use localStorage
# or
STORAGE_TYPE=sqlite npm run dev        # Use SQLite
```

## API Compatibility

Both implementations export the exact same functions with identical signatures:

```typescript
export async function initDB(): Promise<void>
export async function getClients(): Promise<Client[]>
export async function saveClient(client: Omit<Client, 'id' | 'createdAt' | 'updatedAt'>): Promise<Client>
export async function getTransactions(clientId?: string): Promise<Transaction[]>
export async function saveTransaction(transaction: Omit<Transaction, ...>): Promise<Transaction>
export async function calculateClientBalance(clientId: string): Promise<number>
// ... and more
```

**Important:** All functions return Promises, even for localStorage operations, to maintain a consistent async API.

## Data Migration

### From localStorage to SQLite
1. Export data from localStorage-based app: `exportAllData()`
2. Switch to SQLite implementation
3. Import exported data: `importClients()` and restore transactions manually

### From SQLite to localStorage
1. Export data from SQLite-based app: `exportAllData()`
2. Switch to localStorage implementation
3. Manually restore data through the application UI or import function

## Testing Recommendations

| Scenario | Best Choice | Reason |
|----------|-------------|--------|
| Development | localStorage | Easier debugging, visible in DevTools |
| Feature testing | localStorage | Quick reset with browser cache clear |
| Production build | SQLite | Persistent, true offline support |
| Android APK | SQLite | Device storage required |
| Web browser testing | localStorage | No native module dependencies |
| Synchronization testing | SQLite | Better represents production behavior |

## Troubleshooting

### localStorage Full Error
localStorage has limited quota. If you see quota errors:
1. Clear application data in browser DevTools
2. Switch to SQLite for production with larger datasets

### SQLite Connection Failed
On development machines without proper Capacitor setup:
1. Ensure `@capacitor-community/sqlite` is installed
2. Switch to localStorage for testing without device
3. Set up Android Studio and Capacitor SDK properly

### Data Loss on Refresh (localStorage)
This is expected behavior for localStorage in development:
- localStorage is cleared when browser cache is cleared
- Switch to SQLite for production where data survives app restart

## Default Configuration

- **Current Default:** SQLite (`storage-sqlite.ts`)
- **Reason:** Suitable for production Android builds
- **Override for Development:** Comment SQLite, uncomment localStorage in `storage.ts`
