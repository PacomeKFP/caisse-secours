# Caisse Secours - Architectural & Code Review Report

## 1. Executive Summary
This report provides a comprehensive review of the `caisse-secours-monorepo` project, which includes a Web Application built with Next.js 15, React 19, and Drizzle ORM (using SQLite), as well as a Mobile Application built with React, Vite, and Capacitor for offline capabilities. The review highlights architectural flaws, structural issues, and potential bugs, with actionable recommendations for improving maintainability, performance, and security.

## 2. Architecture & Structure Critique

### 2.1 Monorepo Setup & Workspace Configuration
- **Strengths:** The separation into `web` and `mobile` workspaces allows for independent development cycles while maintaining a unified repository.
- **Weaknesses:**
  - **Code Duplication:** Business logic and types are duplicated between `web` and `mobile` (e.g., `web/src/types/index.ts` and `mobile/caisse-secours-distributed/src/types/index.ts`).
  - **Recommendation:** Leverage the existing but empty `shared` directory. Extract common types, interfaces, and shared utilities (e.g., UUID generation, data formatting) into a shared package that both `web` and `mobile` can import.

### 2.2 Web Architecture (Next.js 15)
- **Strengths:** Utilizes modern App Router architecture, with distinct API routes, structured component hierarchy, and clearly defined services layer (`lib/services`).
- **Weaknesses:**
  - **Dynamic Balance Calculations on Read:** The balance of a client is calculated dynamically via SQL `SUM` queries on every fetch (`web/src/lib/services/clientService.ts`). As the number of transactions grows, this approach will degrade performance significantly.
  - **N+1 Query Problems:** In methods like `ClientService.getAllClients`, nested subqueries are used within `SELECT` statements for calculating totals (`totalDepots`, `totalRetraits`, etc.), which is inefficient in SQLite compared to a proper `JOIN` with `GROUP BY` or maintaining pre-calculated columns.
  - **Recommendation:** Denormalize the `clients` table by adding a `solde` (balance) column. Update this column incrementally using database transactions whenever a deposit or withdrawal is made.

### 2.3 Mobile Architecture (Offline-First)
- **Strengths:** Implementing an offline-first architecture using `@capacitor-community/sqlite` is excellent for distributed/field usage.
- **Weaknesses:**
  - **Synchronization/Conflict Resolution:** The `importClients` method in `mobile/.../lib/storage-sqlite.ts` uses simple uniqueness checks (`OR id = ?`) but lacks a robust conflict resolution strategy (e.g., Last-Write-Wins, vector clocks, or sync timestamps).
  - **State Management:** Uses raw React Context and localized states (`useState`, `useEffect`) directly tied to storage methods.
  - **Recommendation:** Implement a proper state management library (like Zustand) coupled with a sync engine (like WatermelonDB or rxdb) that natively handles conflict resolution and background synchronization.

## 3. Code Quality & Security

### 3.1 Security Flaws
- **Hardcoded Credentials:** In `web/src/lib/auth/config.ts`, credentials (`admin` / `microfinance2025`) are hardcoded. While there is a note to change them in production, this is a security risk. They should be strictly managed via environment variables (`process.env`).
- **JWT Secret Key:** In `web/src/lib/auth/session.ts`, the JWT secret is hardcoded (`microfinance-secret-key-change-in-production`).
  - **Solution:** Use `process.env.JWT_SECRET` and ensure it's loaded securely on the server.
- **Password Hashing Implementation:** While `bcryptjs` is imported in `auth.ts`, the `login` function simply checks plain text against the hardcoded config. It bypasses the database and hashing entirely.
  - **Solution:** Move user accounts to a database table, hash passwords upon creation, and use `bcrypt.compare` for authentication.

### 3.2 Database Schema & Performance
- **Missing Indices:** The `web/src/lib/db/schema.ts` lacks indices on heavily queried fields, particularly date fields (`createdAt`, `updatedAt`) and foreign keys (`clientId`), despite them being queried frequently in dashboards and reports.
- **Date Handling:** Dates are stored as ISO strings. SQLite performs better with integer timestamps for comparisons.
- **Transactions Handling (Drizzle):** The custom `createTransactionInTx` passes `tx: any` indicating a lack of proper typing for Drizzle transactions.

## 4. Identified Bugs & Issues

1. **Bug in Matricule Generation (Race Condition):**
   - **File:** `web/src/lib/services/clientService.ts` (`generateMatricule()`)
   - **Issue:** Retrieves the last client and increments the ID. In a concurrent environment, two requests might generate the exact same `matricule`, resulting in a `UNIQUE constraint failed` error on insertion.
   - **Fix:** Rely on database auto-increment sequences or handle the generation within a locked database transaction.

2. **Error Masking in Client Creation:**
   - **File:** `web/src/lib/services/clientService.ts` (`createClient`)
   - **Issue:** Uses a `SELECT` to check if a matricule exists before inserting. Between the `SELECT` and `INSERT`, another process could insert the same matricule. The subsequent catch block assumes a specific string error message, which is fragile.

3. **Incomplete Error Handling in Auth API:**
   - **File:** `web/src/app/api/auth/login/route.ts`
   - **Issue:** Returns generic `500 Internal server error` without logging the actual error, making debugging production auth issues difficult.

## 5. Actionable Recommendations

1. **Refactor Database Schema:**
   - Add indices for `client_id` on `transactions` and `commissions`.
   - Add a `solde` column to `clients` to cache balances, updating via triggers or application-level atomic transactions.

2. **Improve Monorepo Structure:**
   - Move types to `shared/types`.
   - Implement `turbo` or `nx` to manage workspace builds and caching effectively.

3. **Enhance Security:**
   - Remove hardcoded secrets and credentials. Use `dotenv` and strictly validate environment variables on startup (e.g., using `zod`).

4. **Robust Synchronization:**
   - For the mobile app, implement CRDTs (Conflict-free Replicated Data Types) or a robust timestamp-based sync mechanism to ensure data consistency between devices and the central database.
