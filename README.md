# 📱 Accessories Planet — Inventory & Sales Management System

![License](https://img.shields.io/badge/license-ISC-blue.svg)
![React](https://img.shields.io/badge/React-19.2-blue?logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-6.0-blue?logo=typescript)
![Node.js](https://img.shields.io/badge/Node.js-Express_5-green?logo=nodedotjs)
![MySQL](https://img.shields.io/badge/Database-MySQL-orange?logo=mysql)
![TailwindCSS](https://img.shields.io/badge/Styling-TailwindCSS_v4-38bdf8?logo=tailwindcss)
![Vite](https://img.shields.io/badge/Tooling-Vite_8-646cff?logo=vite)

**Accessories Planet** is a full-stack inventory management and point-of-sale (POS) web application designed specifically for tech and mobile accessory retail businesses. It provides real-time financial tracking, purchase/sale transaction logging, automated stock updates with low-stock alerts, customer purchase tagging, and multi-criteria sales history filtering.

---

## 📋 Table of Contents
- [Project Overview](#-project-overview)
- [Key Features](#-key-features)
- [Technology Stack](#-technology-stack)
- [System Architecture & Database Schema](#-system-architecture--database-schema)
- [API Endpoints Reference](#-api-endpoints-reference)
- [Getting Started & Installation](#-getting-started--installation)
- [License](#-license)

---

## 🎯 Project Overview

### **What it does**
Accessories Planet is a desktop-deployable inventory and sales management system. It enables shop owners and cashiers to manage product catalogs, record incoming purchases and outgoing sales, track customer details, and observe real-time profit and stock metrics.

### **Problem Solved**
Manual inventory record-keeping and standalone POS registers often lead to stockout surprises, undetected inventory shrinkage, and lack of real-time profitability tracking. Accessories Planet solves this by tying sales directly to stock counts, calculating Cost of Goods Sold (COGS) instantly, and enforcing stock reconciliation rules when transactions are edited.

### **Intended Audience & Business Use Case**
Designed for mobile phone accessory store owners, cashiers, and retail inventory managers needing a zero-friction, automated desktop system to handle daily POS activity and business accounting.

---

## ✨ Key Features

1. **📊 Real-Time Financial Dashboard**
   - **Net Profit:** Dynamic calculation `(Total Revenue - Cost of Goods Sold)`.
   - **Cost of Goods Sold (COGS):** Total purchase value of items that have been sold.
   - **Inventory Asset Value:** Wholesale monetary valuation of items currently sitting in stock.
   - **Total Revenue (Income):** Gross income generated from all sales transactions.
   - Pending payment count and recent sales without an entered sold rate.

2. **📦 Automated Inventory & Stock Control**
   - Product categorizations with quick filtering.
   - Optional per-item JPG, PNG, or WebP photos (up to 5 MB), resized and optimized in the browser, with owner controls to add, replace, or remove images later. Photos are stored locally in `backend/uploads/`, loaded on demand, and cached by the browser.
   - Automated visual low-stock alerts highlighted when stock drops below 2 units.
   - Dynamic inventory stock additions on restock and decrements on customer sales.

3. **🧾 POS Transaction & Customer Management**
   - Modal-driven transaction entry supporting custom item selling rates and optional customer name tagging.
   - Leave a sale rate blank to record the sale as pending; enter the rate later from Pending Payments.
   - Validation controls preventing sales when current stock is insufficient.

4. **🔄 Transaction Editing & Reconciliation**
   - Update previous purchase or sale transaction quantities and unit rates.
   - Automated backend stock recalculation (`diffQuantity = newQty - oldQty`) with safety checks ensuring stock level cannot drop below zero.

5. **🔎 Sold History & Filtering Analytics**
   - Sold History contains sales with an entered rate; sales without a rate remain in Pending Payments until updated.
   - Multi-criteria filtering by item/customer search query, product category, customer dropdown, and date range (`From` / `To`).
   - Summary statistics row updating dynamically based on active filter criteria.
   - Dynamic HTML5 `<datalist>` auto-suggestions generated from past customer names.

6. **📁 Relational Category Management**
   - Full CRUD operations for product categories.
   - Safety constraints preventing category deletion when items are actively assigned to it.

7. **⚡ 1-Click Local Desktop Deployment**
   - Automated Windows Batch launch script (`Start Accessories Planet.bat`) that verifies MySQL (XAMPP), runs schema creation scripts, fires background servers, and opens the browser automatically.

---

## 🛠️ Technology Stack

### **Frontend**
- **React 19 (`react` v19.2.7):** Modern component-based UI layer built with hooks (`useState`, `useEffect`, `useMemo`).
- **TypeScript (`typescript` v6.0.2):** Static type checking across UI components and data interfaces (`Accessory`, `Category`, `Transaction`).
- **Vite (`vite` v8.1.1):** Next-gen frontend tooling providing fast Hot Module Replacement (HMR) and optimized build bundles.
- **TailwindCSS v4 (`@tailwindcss/vite` v4.3.2):** Utility-first styling framework with custom theme CSS variables (`--color-brand-cyan`, `--color-brand-darkest`), glassmorphism utility classes (`glass-panel`, `glass-input`), and dark mode responsive layout grids.
- **Lucide React (`lucide-react` v1.24.0):** Clean icon system for navigation tabs, action buttons, status cards, and modal dialogs.

### **Backend**
- **Node.js:** Asynchronous JavaScript runtime engine.
- **Express.js 5 (`express` v5.2.1):** Web API framework serving RESTful endpoints for categories, accessories, and transactions.
- **CORS (`cors` v2.8.6):** Cross-Origin Resource Sharing middleware enabling safe cross-domain communication between client and server.

### **Database & Security**
- **MySQL / MariaDB:** Relational database (`accessories_planet`) hosting relational tables with primary keys, foreign keys (`ON DELETE RESTRICT`, `ON DELETE CASCADE`), and decimal financial precision (`DECIMAL(10,2)`).
- **mysql2 (`mysql2` v3.22.6):** Asynchronous Promise-based driver utilizing connection pooling (`mysql.createPool`) and parameterized queries to block SQL injection vulnerabilities.

### **DevOps & Local Tooling**
- **Windows Batch Scripting (`Start Accessories Planet.bat`):** Automated startup orchestration script.
- **PowerShell (`CreateShortcut.ps1`):** Desktop application shortcut generator using `WScript.Shell`.
- **Oxlint (`oxlint` v1.71.0):** High-speed JavaScript/TypeScript linter configured for React codebases.

---

## 🏗️ System Architecture & Database Schema

```mermaid
erDiagram
    categories ||--o{ accessories : "contains"
    accessories ||--o{ transactions : "logs"

    categories {
        string id PK "VARCHAR(255)"
        string name "VARCHAR(255)"
    }

    accessories {
        string id PK "VARCHAR(255)"
        string categoryId FK "VARCHAR(255)"
        string name "VARCHAR(255)"
        int stock "INT DEFAULT 0"
        decimal purchasePrice "DECIMAL(10,2)"
    }

    transactions {
        string id PK "VARCHAR(255)"
        string accessoryId FK "VARCHAR(255)"
        enum type "ENUM('purchase', 'sale')"
        int quantity "INT"
        decimal price "DECIMAL(10,2)"
        datetime date "DATETIME"
        string customerName "VARCHAR(255) NULL"
    }
```

---

## 📡 API Endpoints Reference

### **Categories**
- `GET /api/categories` — Fetch all categories.
- `POST /api/categories` — Create a new category.
- `DELETE /api/categories/:id` — Delete category (fails if items attached).
- `PUT /api/categories/:id` — Rename category.

### **Accessories (Inventory)**
- `GET /api/accessories` — Fetch all inventory items.
- `POST /api/accessories` — Add a new accessory.
- `PUT /api/accessories/:id` — Update accessory details or stock.
- `DELETE /api/accessories/:id` — Delete an accessory.
- `POST /api/accessories/:id/purchase` — Add stock and record a purchase transaction.
- `POST /api/accessories/:id/sale` — Deduct stock and record a sale transaction (validates stock availability).

### **Transactions**
- `GET /api/transactions` — Fetch latest transactions (ordered by date descending).
- `PUT /api/transactions/:id` — Edit transaction quantity, price, or customer name with automatic inventory stock reconciliation.

---

## 🚀 Getting Started & Installation

### **Prerequisites**
- [Node.js](https://nodejs.org/) (v18 or higher)
- [XAMPP](https://www.apachefriends.org/) (or standalone MySQL server)

---

### **Option 1: 1-Click Automated Launch (Windows)**

Simply double-click **`Start Accessories Planet.bat`** located in the root project folder.

**What the script does automatically:**
1. Checks if XAMPP MySQL daemon (`mysqld.exe`) is running and starts it if necessary.
2. Initializes or migrates the database without removing existing records.
3. Starts backend server on `http://localhost:5000` and frontend Vite server on `http://localhost:5173`.
4. Opens the app after both servers are ready.

Configure the owner password once by running this from the project folder in PowerShell:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File '.\Configure Privacy Password.ps1'
```

The script securely prompts for and confirms your password, then saves it as a Windows user environment variable. Restart the backend before unlocking. It reads the saved setting directly, so launches from Explorer and desktop shortcuts work without requiring sign-out. The password is not stored in the repository.

---

### **Option 2: Manual Development Setup**

1. **Start MySQL Database:**
   Ensure MySQL service is running on `localhost:3306` with default user `root` (empty password).

2. **Initialize Database Schema:**
   ```bash
   cd backend
   npm install
   node init_db.js
   ```

3. **Start Backend Server:**
   ```bash
   node server.js
   ```
   *Backend will run at http://localhost:5000*

4. **Start Frontend Client:**
   Open a new terminal window:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
   *Frontend will run at http://localhost:5173*

---

## 📄 License

This project is licensed under the [ISC License](backend/package.json).
