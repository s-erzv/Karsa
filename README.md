# Karsa - Inventory & Sales Management System

Karsa is a modern, all-in-one Inventory and Sales Management System designed for distributors and wholesalers. It provides real-time tracking of logistics, stock control, and automated financial reporting.

## Features

- **Real-time Logistics & Delivery Tracking**: Efficiently manage and track product deliveries.
- **Inventory & Stock Control**: Monitor stock levels and movements across multiple categories.
- **Financial & Accounting Integration**: Automated synchronization of transactions, expenses, and payroll.
- **Multi-role Support**: Different access levels for Admins, Users, and Dropshippers.
- **Comprehensive Reports**: Generate PDF reports for invoices, payroll, and final financial statements.

## Tech Stack

- **Frontend**: React, Vite, Tailwind CSS
- **Backend**: Supabase (Database, Auth, Edge Functions)
- **Push Notifications**: OneSignal / Firebase Cloud Messaging
- **State Management & UI**: React Context, Radix UI

## Prerequisites

- [Node.js](https://nodejs.org/) (v18+)
- [Supabase CLI](https://supabase.com/docs/guides/cli)
- [Firebase account](https://firebase.google.com/) (for FCM)
- [OneSignal account](https://onesignal.com/) (optional for push)

## Local Setup

1. **Clone the repository**:
   ```bash
   git clone <repository-url>
   cd karsa
   ```

2. **Install dependencies**:
   ```bash
   pnpm install
   ```

3. **Supabase Setup**:
   - Initialize Supabase:
     ```bash
     supabase init
     ```
   - Start local Supabase:
     ```bash
     supabase start
     ```
   - Apply migrations:
     ```bash
     supabase db reset
     ```

4. **Environment Variables**:
   - Copy `.env.example` to `.env`.
   - Fill in your Supabase and Firebase credentials.

5. **Start the development server**:
   ```bash
   pnpm dev
   ```

## Database Schema

The initial database schema is located in `supabase/migrations/00_initial_schema.sql`. It includes tables for:
- Companies & Profiles
- Products & Categories
- Orders & Payments
- Financial Transactions
- Stock Reconciliations

## License

This project is licensed under the MIT License.
