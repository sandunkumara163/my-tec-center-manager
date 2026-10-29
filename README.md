# My TEC Center Manager — Desktop System

Desktop application for **My TEC Computer Learning Center**, built with **Next.js 14 (App Router, TypeScript)**, **Tailwind CSS**, wrapped in **Electron**, and backed by **MongoDB Atlas** cloud database.

---

## 💻 How to Run the Desktop Application

### Option A: Run as Native Windows Desktop App (Electron)
In one command, starts both the Next.js server and launches the native Electron desktop window:
```bash
npm run electron:dev
```

### Option B: Run in Web Browser
```bash
npm run dev
# Open http://localhost:3000 in your browser
```

### Option C: Production Desktop Window
```bash
npm run build
npm run electron:start
```

---

## 🔐 Default Demo Accounts (Live MongoDB Atlas)

| Role | Email | Password | Permissions & Scope |
| :--- | :--- | :--- | :--- |
| **Administrator** | `admin@mytec.lk` | `admin123` | Full access: All cohorts, live student registration, full fee ledger, payment reversals, operating expenses, teacher payroll, and CSV report exports. |
| **Teacher (Lead)**| `nuwan@mytec.lk` | `teacher123`| Scoped access: View assigned Saturday & Sunday sessions, mark daily attendance, enter student payments. Restricted from center financial reports. |
| **Teacher (Lab)** | `sanduni@mytec.lk`| `teacher123`| Scoped access: View assigned practical sessions, mark attendance, enter student payments. |

---

## 🎯 Completed Modules & Architectural Highlights

### 1. Electron Desktop Shell Security
* Strict sandbox and context isolation enabled (`contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`).
* Clean desktop IPC bridge for window controls (Minimize, Maximize, Close, Print, Open External).
* Prevents arbitrary code execution in the renderer window.

### 2. Specialized Student Fee & Balance Module
* **Payment Types**:
  * `Down Payment` — Initial advance payment upon enrollment.
  * `Monthly Payment` — Installment payments with target month selector (e.g. `2026-10`).
  * `Certification Payment` — Milestone fee required before certificate issuance.
* **Core Balance Formula**:
  $$\text{Course Balance} = \text{Course Full Fee} - (\text{Down Payments} + \text{Monthly Payments})$$
* **Auditable Reversals**: Payments cannot be silently deleted; admins can reverse payments with a mandatory audit reason.

### 3. Cohorts & Weekend Session Groups
* Saturday & Sunday class slots (4 sessions/day, target capacity 5 seats).
* Real-time capacity guard blocks over-enrollment when a session reaches capacity.

### 4. Class Meetings & Duplicate-Safe Attendance
* Unique index constraint on `(classMeetingId, studentId)` guarantees zero duplicate attendance records.
* One-click "Mark All Present" button.
* Lesson topic tracking for daily audit logs.

### 5. Automated Certificate Eligibility Engine
Automated 3-part verification:
1. **Exam Assessment Passed** ($\ge 50\%$)
2. **Course Full Fee Settled** ($\text{Course Balance} = 0$)
3. **Certification Fee Settled**
* Generates official serial numbers (e.g. `MYTEC-DIT-2026-0002`).
* Built-in printable certificate view.

### 6. Center Expenses & Teacher Payroll
* Categorized operational costs: Electricity, Internet/Wi-Fi, Building Rent, Computer Supplies & Hardware.
* Distinct Teacher compensation payroll ledger.
* Real CSV spreadsheet download for all modules.
