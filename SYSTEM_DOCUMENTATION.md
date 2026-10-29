# My TEC Center Manager - Complete System Documentation
**Comprehensive Technical Architecture, Functional Specifications, Database Schema & User Manual**

---

## 1. Executive Summary & System Overview

**My TEC Center Manager** is an enterprise-grade, standalone desktop management application engineered specifically for vocational computer training centers and educational institutes. The system automates the entire student lifecycle, including student registrations, session allocation, attendance tracking, multi-tier installment fee collection, operating expenditure tracking, instructor payroll, examination grading, automated certificate eligibility verification, and institutional financial reporting.

The system is delivered as a native, self-contained Windows desktop application (`.exe`) powered by **Electron** and an internal **Next.js 14** standalone runtime, communicating securely with a high-availability **MongoDB Atlas** cloud database cluster.

```mermaid
graph TD
    User([User / Admin / Teacher]) --> DesktopApp[Electron Desktop Shell - Windows Native Window]
    DesktopApp --> InternalServer[Internal Next.js 14 Standalone Server - 127.0.0.1]
    InternalServer --> AuthEngine[Stateless JWT Authentication & RBAC]
    InternalServer --> BusinessEngines[Business Logic Engines: Fees, Attendance, Certificates]
    BusinessEngines --> DNSResolver[Public DNS Fallback: Google 8.8.8.8 / Cloudflare 1.1.1.1]
    DNSResolver --> MongoAtlas[(MongoDB Atlas Cloud Replica Set)]
```

---

## 2. Technical Architecture & Technology Stack

### 2.1 Technology Stack Matrix

| Category | Component / Tool | Version | Purpose & Implementation Details |
|---|---|---|---|
| **Desktop Shell** | Electron | `45.0.0` | Provides the native Windows container, window controls, offline detection, and native print/PDF printing APIs. |
| **Packaging & Installer** | electron-builder / NSIS | `26.18.0` | Compiles a production-ready NSIS Windows installer (`Setup 0.1.0.exe`) bundled with embedded Node.js binaries. |
| **Frontend Framework** | Next.js (App Router) | `14.2.15` | Modern React 18 framework utilizing Server & Client components for high-performance UI rendering. |
| **Language** | TypeScript / JavaScript | `5.6.3` / ES2023 | 100% type-safe development across all client interfaces, API routes, database models, and utility libraries. |
| **Styling & Icons** | Tailwind CSS & Lucide Icons | `3.4.14` / `0.453` | Responsive, accessible UI with custom brand palettes, custom scrollbars, and visual status indicators. |
| **Database & ODM** | MongoDB Atlas / Mongoose | `9.11.4` | Fully managed cloud NoSQL database with connection pooling, document schema validations, and transactional integrity. |
| **Authentication** | `jose` (JWT) & `bcryptjs` | `6.2.13` / `3.0.3` | Cryptographically signed, stateless HTTP-only session cookies with salted bcrypt password hashing. |
| **Input Validation** | Zod | `4.6.7` | Strict runtime request body and form data validation schemas. |

### 2.2 Application Lifecycle & Standalone Node Server

When the user launches **My TEC Center Manager** on Windows:
1. **Electron Main Process (`electron/main.js`)**:
   - Detects an available local port (defaults to `3000`).
   - Spawns the internal standalone Node.js server child process (`.next/standalone/server.js`) using the embedded Node binary.
   - Probes the server health endpoint (`/api/auth/me`) until the server is ready.
   - Instantiates a frameless, hardware-accelerated `BrowserWindow` with native Windows window management controls (Minimize, Maximize, Close).
2. **Graceful Teardown**:
   - When the user closes the window, Electron signals `SIGTERM` to the internal Node.js child process, terminating all local port listeners and memory pools cleanly before quitting.

### 2.3 Connectivity Architecture & ISP DNS Fallback

To resolve common Sri Lankan ISP and local router DNS lookup failures on MongoDB SRV records (`_mongodb._tcp.cluster...` returning `querySrv ECONNREFUSED`), the system incorporates hardcoded public DNS servers:
```javascript
// src/lib/db/mongodb.ts & scripts/prepare-standalone.js
import dns from "dns";
try {
  dns.setServers(["8.8.8.8", "1.1.1.1", "8.8.4.4"]);
} catch (e) {
  // Graceful fallback if restricted
}
```
This ensures seamless, unhindered database synchronization across Dialog, SLT Mobitel, Bell, Airtel, and local office routers.

---

## 3. Security, Authentication & Role-Based Access Control (RBAC)

The system enforces strict multi-tenant Role-Based Access Control (RBAC) across both the user interface and backend API routes.

```mermaid
graph LR
    User[Logged-in User] --> RoleCheck{Role?}
    RoleCheck -->|Admin| AdminAccess[Full System Access: Finance, Reports, Expenses, User Accounts, Cohorts]
    RoleCheck -->|Teacher| TeacherAccess[Scoped Access: Assigned Classes, Assigned Students, Student Attendance & Payment Entry, Personal Payroll]
```

### 3.1 Security Matrix

| Feature / Page / Action | Administrator | Teacher / Instructor | Enforcement Mechanism |
|---|:---:|:---:|---|
| **Executive Dashboard** | Full Center View | Instructor Overview | API query filter + UI conditional widgets |
| **Student Registration** | Full Access | Full Access | Duplicate NIC/Phone prevention; Capacity check |
| **View Students List** | All Center Students | Only Assigned Students | `GET /api/students` filtered by assigned session IDs |
| **Courses Management** | Create / Edit / Delete | Hidden (No Access) | Sidebar hidden; `AdminGuard` active |
| **Cohorts & Sessions** | Full CRUD | **Read-Only** | Action buttons hidden; Backend API rejects mutations |
| **Attendance Recording** | All Sessions | **Only Assigned Sessions** | `POST /api/attendance` validates session ownership (403) |
| **Collect Student Payments** | All Students | **Only Assigned Students** | `POST /api/payments` checks student enrollment session (403) |
| **Reverse / Delete Payments** | Allowed (Audit Logged) | **Blocked (No Access)** | Buttons hidden; `POST /api/payments/reverse` checks Admin (403) |
| **Operating Expenses** | Full Access | **Blocked (No Access)** | Sidebar hidden; `AdminGuard` + API 403 Forbidden |
| **Teacher Payroll Records** | Full Center Payroll CRUD | **Personal View Only** | Teacher only views personal compensation & verified hours |
| **Examinations & Grading** | Full Access | Grade Assigned Students | Automatic Pass/Fail calculation (50% threshold) |
| **Issue Certificates** | Issue / Edit / Delete | View & Print (Assigned) | Strict 3-condition eligibility engine validation |
| **Financial Reports & CSV** | Full Export Access | **Blocked (No Access)** | Sidebar hidden; `AdminGuard` + API 403 Forbidden |
| **System Settings** | Full Access | **Blocked (No Access)** | Restricted to Administrator |

### 3.2 Session Security & Inactivity Timeout

1. **HTTP-Only Cookies (`tec_auth_token`)**: Tokens cannot be accessed via client-side JavaScript (`XSS-immune`).
2. **Ephemeral Boot Instance Check**: Each time the server starts, a random boot instance ID is generated. If the computer or server is restarted, all existing cookies are invalidated, preventing unauthorized session persistence.
3. **30-Minute Inactivity Auto-Logout**: An idle timer in `AppShell.tsx` monitors mouse movements, keystrokes, and touch events; after 30 minutes of inactivity, the session is terminated and redirected to `/login`.

---

## 4. Database Schema & Data Models

The database consists of 17 interrelated collections in MongoDB Atlas managed via Mongoose schemas.

```mermaid
erDiagram
    User ||--o{ SessionGroup : "assigned to teach"
    User ||--o{ FeePayment : "recorded by"
    User ||--o{ TeacherPayment : "receives"
    Course ||--o{ Cohort : "contains"
    Cohort ||--o{ SessionGroup : "divided into"
    Cohort ||--o{ Enrollment : "enrolls in"
    Student ||--o{ Enrollment : "has"
    SessionGroup ||--o{ Enrollment : "seated in"
    Enrollment ||--o{ FeePayment : "pays against"
    SessionGroup ||--o{ ClassMeeting : "conducts"
    ClassMeeting ||--o{ Attendance : "logs"
    Student ||--o{ Attendance : "marked for"
    Cohort ||--o{ Exam : "schedules"
    Exam ||--o{ ExamResult : "records"
    Student ||--o{ ExamResult : "receives mark"
    Student ||--o{ Certificate : "awarded to"
    Cohort ||--o{ Certificate : "pertains to"
```

### 4.1 Schema Field Details

#### `users`
- `_id`: ObjectId
- `name`: String (required)
- `email`: String (unique, required)
- `passwordHash`: String (bcrypt, required)
- `role`: Enum `["admin", "teacher"]`
- `phone`: String
- `isActive`: Boolean (default `true`)
- `assignedSessions`: Array of ObjectId (refs `SessionGroup`)
- `lastLogin`: Date

#### `students`
- `_id`: ObjectId
- `studentNumber`: String (unique, sequential, e.g. `TEC-2026-001`)
- `fullName`: String (required)
- `callingName`: String (required)
- `phone`: String (10-digit Sri Lankan phone number, indexed)
- `whatsappPhone`: String
- `nic`: String (sparse index, prevents duplicates)
- `guardianName`: String
- `guardianPhone`: String
- `status`: Enum `["active", "paused", "completed", "withdrawn"]`
- `registrationDate`: Date

#### `enrollments`
- `_id`: ObjectId
- `studentId`: ObjectId (ref `Student`, required)
- `cohortId`: ObjectId (ref `Cohort`, required)
- `sessionGroupId`: ObjectId (ref `SessionGroup`, required)
- `courseFullFee`: Number (default `30000`)
- `certificationFee`: Number (default `2500`)
- `isCertFeeIncludedInBalance`: Boolean (default `false`)
- `status`: Enum `["active", "completed", "dropped"]`

#### `feepayments`
- `_id`: ObjectId
- `receiptNumber`: String (unique, sequential, e.g. `REC-2026-0001`)
- `studentId`: ObjectId (ref `Student`, required)
- `enrollmentId`: ObjectId (ref `Enrollment`, required)
- `paymentType`: Enum `["down_payment", "monthly_payment", "certification_payment", "other"]`
- `targetMonth`: String (format `YYYY-MM`, for monthly installments)
- `amount`: Number (min: 1)
- `paymentDate`: Date
- `paymentMethod`: Enum `["cash", "bank_transfer", "cheque"]`
- `referenceNumber`: String
- `notes`: String
- `recordedBy`: Object `{ userId, userName, role }`
- `status`: Enum `["valid", "reversed"]`
- `reversedAt`: Date
- `reversedBy`: ObjectId (ref `User`)
- `reversalReason`: String

#### `classmeetings` & `attendances`
- `ClassMeeting`: Holds `sessionGroupId`, `teacherId`, `classDate` (normalized to UTC midnight), `lessonTopic`, `notes`, `isCompleted`.
- `Attendance`: Holds `classMeetingId`, `studentId`, `status` (`present`, `absent`, `late`, `excused`), `markedBy`, `remarks`. Enforces unique compound index `{ classMeetingId: 1, studentId: 1 }` ensuring idempotent upserts.

#### `certificates`
- `_id`: ObjectId
- `studentId`: ObjectId (ref `Student`, required)
- `cohortId`: ObjectId (ref `Cohort`, required)
- `certificateNumber`: String (unique, e.g. `MYTEC-DIT26-2026-0001`)
- `status`: Enum `["not_eligible", "eligible", "prepared", "issued", "reprint_requested"]`
- `issueDate`: Date
- `eligibilityCheck`: Object `{ examPassed: Boolean, courseFeeSettled: Boolean, certFeePaid: Boolean }`
- `issuedBy`: ObjectId (ref `User`)

---

## 5. Functional Modules & Business Logic Engines

### 5.1 Student Registration & Capacity Validation Engine

When a new student is registered via `/students`:
1. **Required Fields & Phone Format Check**: Validates that Full Name, Phone, Cohort, and Session Group are provided, and ensures telephone numbers comply with Sri Lankan 10-digit mobile (`07XXXXXXXX`) or landline (`0XXXXXXXXX`) formats.
2. **Duplicate Prevention**:
   - If NIC is entered, verifies no existing student holds the same NIC.
   - Verifies no active student is already registered with the same contact phone.
3. **Session Capacity Enforcement**:
   - Queries `Enrollment.countDocuments({ sessionGroupId, status: { $ne: "dropped" } })`.
   - If the active count matches or exceeds the session's configured capacity (e.g., 5 students), the registration is blocked with:
     > `Session slot is full! (5/5 seats occupied). Please choose another session group.`

### 5.2 Fee Payment & Course Balance Engine

The core financial calculation engine (`src/lib/calculations/fees.ts`) computes balances dynamically from valid payment records:
$$\text{Total Course Fee Paid} = \text{Down Payments} + \text{Monthly Payments}$$
$$\text{Course Balance} = \max(0, \text{Course Full Fee} - \text{Total Course Fee Paid})$$
$$\text{Cert Fee Paid} = \text{Total Certification Payments} \ge \text{Certification Fee}$$

**Rules Enforced in API (`POST /api/payments`)**:
- **Split Monthly Payments**: A student can pay a monthly fee in multiple partial installments for the same month (e.g., Rs. 5,000 + Rs. 5,000 for October). Both payments are recorded with unique receipt numbers and reduce the remaining balance accordingly.
- **Overpayment Guard**: If an entered amount exceeds the remaining course balance, the transaction is rejected with an error stating the exact maximum allowable payment.
- **Audit Logging & Non-Destructive Reversal**: Payments can never be hard-deleted from the database. Reversals change status to `"reversed"`, log the administrator's ID and reason, display with a strikethrough in the table, and subtract the amount from active totals.
- **Teacher Notifications**: Whenever a teacher collects a student payment, an automated notification is dispatched to the Administrator's Notification Bell.

### 5.3 Automated 3-Tier Certificate Eligibility Engine

The Certificate Engine (`src/app/api/certificates/route.ts` & `issue/route.ts`) checks 3 prerequisite conditions before a certificate can be awarded:
1. **Final Exam Passed**: Student must have an `ExamResult` record marked `"pass"` (minimum score $\ge 50\%$).
2. **Course Fee Settled**: Student's active `courseBalance` must be exactly `0`.
3. **Certification Fee Settled**: Student must have paid the full certification fee (e.g., LKR 2,500).

> [!IMPORTANT]
> The system strictly blocks attempts to issue certificates to unqualified students, returning HTTP 400 with the exact pending criteria (e.g. *"Final Exam not passed, Course fee unsettled"*). Note that **Attendance Percentage** is not currently an eligibility criterion for certificate generation.

### 5.4 Operating Expenses & Utilities Tracking

Operating expenses (`/expenses`) are restricted to Administrators:
- **Categories**: Electricity, Internet/Wi-Fi, Facility Rent, Hardware & Lab Maintenance, Office Supplies, Advertising, Miscellaneous.
- Records title, vendor name, amount, date, payment method, receipt/bill reference number, and notes.
- Aggregated in the **Executive Income vs Outflows Report** to calculate institutional net margins.

### 5.5 Teacher Payroll & Verified Teaching Hours Engine

Teacher compensation and hours are computed via `/api/teachers/payroll`:
- **Teaching Hours**: Automatically calculated from completed `ClassMeeting` logs conducted by the instructor (defaulting to 2.5 hours per session), or derived from assigned batches.
- **Instructor View (`/teachers`)**: When logged in as a Teacher, the page displays their personal compensation history, verified hours taught, completed sessions count, and payment method details without exposing other instructors' payrolls.
- **Admin Management**: Administrators have full permissions to add, edit, or delete honorarium payments and manage instructor accounts.

---

## 6. User Manual & Operational Guide

### 6.1 Administrator Operations Guide

#### Task 1: Registering a New Student
1. Navigate to **Students** in the left sidebar.
2. Click the **+ Register Student** button.
3. Enter the student's Full Name, Calling Name, Phone Number, optional NIC, and Guardian details.
4. Select the target **Cohort** and choose an available **Session Group** (the badge shows current seat occupancy, e.g. `3/5 seats`).
5. Confirm Course Full Fee (default: `LKR 30,000`) and Certification Fee (default: `LKR 2,500`).
6. If the student pays an initial down payment at the counter, enter the amount in **Initial Down Payment**.
7. Click **Complete Registration**. The system automatically assigns a sequential Student ID (e.g. `TEC-2026-015`) and prints/displays the confirmation receipt.

#### Task 2: Recording Student Installments
1. Navigate to **Student Payments**.
2. Click **+ Record Payment**.
3. Select the student from the searchable dropdown (shows their current balance).
4. Select Payment Type:
   - *Down Payment*
   - *Monthly Installment* (select target month, e.g., `2026-10`)
   - *Certification Fee*
5. Enter the Amount (cannot exceed remaining balance).
6. Select Method (*Cash*, *Bank Transfer*, *Cheque*) and enter Bank Reference / Deposit slip number if applicable.
7. Click **Save & Issue Receipt**.

#### Task 3: Evaluating & Issuing Certificates
1. Navigate to **Certificates**.
2. Check the student's row in the Live Eligibility Register:
   - Green pill: **Eligible** (Exam passed, fees settled).
   - Yellow/Red pill: **Not Eligible** (Hover to see pending requirements).
3. For eligible students, click **Issue Certificate**.
4. Confirm or enter the serial number and issue date, then click **Confirm Issue**.
5. Click the **Print Preview** or **Save PDF** icon to print the certificate in landscape A4.

#### Task 4: Generating Financial Reports & CSV Export
1. Navigate to **Reports & CSV**.
2. Choose from the available reports:
   - *Fee Collection Ledger*
   - *Student Master Register*
   - *Operating Expenses & Utilities Register*
   - *Teacher Payroll Ledger*
   - *Executive Income vs Outflows Summary*
3. Click **Preview on Screen** to review figures.
4. Click **Export CSV** to download a spreadsheet for audit or Excel accounting.

---

### 6.2 Teacher / Instructor Operations Guide

#### Task 1: Marking Class Attendance
1. Log in with your instructor email and password.
2. Navigate to **Attendance** (the badge indicates classes scheduled for today).
3. Select your assigned session from the dropdown.
4. Choose the class date and enter the **Lesson Topic** covered (e.g. *"Database Design & Normalization"*).
5. For each enrolled student, mark their status:
   - **Present**
   - **Late**
   - **Absent**
   - **Excused**
6. Click **Save Attendance**. If you make changes later on the same date, re-saving updates the existing record without creating duplicate entries.

#### Task 2: Collecting Payments from Students in Your Class
1. Navigate to **Student Payments**.
2. Click **+ Record Payment**.
3. The dropdown displays **only the students in your assigned classes**.
4. Select the student, enter the amount collected, select Cash/Bank Transfer, and click **Record Payment**.
5. The payment is immediately logged, the student's balance updates, and an automated alert is sent to the Center Administrator.

#### Task 3: Checking Your Teaching Hours & Compensation
1. Navigate to **My Payroll & Hours** in the sidebar.
2. Review the metric cards:
   - **Total Compensation Received (LKR)**
   - **Total Teaching Hours Conducted**
   - **Sessions Completed**
3. Inspect your payment breakdown table for period descriptions, payment dates, bank reference numbers, and notes.

---

## 7. Offline Resilience & Network Handling

The application is engineered to operate resiliently in environments with intermittent internet:
- **Live Connection Listener**: `AppShell.tsx` monitors connection health in real time via browser events (`online`, `offline`).
- **Visual Alert**: If internet connectivity is interrupted, a persistent banner appears at the top:
  > ⚠️ **No Internet Connection: Please check your network to sync live data with MongoDB Atlas.**
- **Crash Prevention**: Database write operations that fail due to connection timeouts return user-friendly error dialogs without freezing or crashing the desktop application.
- **Cloud Persistence**: All data is stored in the MongoDB Atlas cloud cluster; closing and reopening the desktop application preserves all records immediately upon reconnection.

---

## 8. Standalone Desktop Build & Deployment Information

The desktop installer is generated using `electron-builder` with an embedded Node.js standalone server runtime.

- **Installer File Name:** `My TEC Center Manager Setup 0.1.0.exe`
- **Output Directory:** `d:\final project files\My tec computer dekstop system\dist\`
- **Package Size:** `~195 MB` (Includes full Chromium engine, embedded Node.js binary, and Next.js standalone assets)
- **Target OS:** Windows 10 / Windows 11 (64-bit architecture)
- **Installation Mode:** Standard NSIS setup with customizable installation path, desktop icon, and start menu shortcut.

### Rebuilding the Application:
To compile an updated desktop installer from source:
```powershell
npm run dist
```
*(Executes Next.js static compilation, syncs standalone assets, patches public DNS fallbacks, and packages the NSIS executable).*
