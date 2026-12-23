# CinePlus — Real-Time Movie Ticket Booking & Prime Priority System

A complete full-stack movie ticket booking web application built with **React 18**, **Vite**, **Tailwind CSS v4**, **Node.js**, **Express**, and **Socket.IO**. Zero external databases or Docker containers required — data persists automatically in `data/store.json`.

## Key Features Implemented

1. **Prime Membership Subscription — ₹200 / month**
   - Subscribe / cancel anytime under **Prime Pass** (`/prime`).
   - Active Prime Members receive **real-time WebSocket alerts** and **first priority access** to seats cancelled inside the **30–60 minute** window and urgent **last 30-minute** releases.
   - **₹0 Handling Fee** on Prime Priority cancelled seats (and configurable Prime rate on regular shows).

2. **30-Minute Cancellation Rule & Priority Re-Allocation**
   - **More than 60 mins before showtime**: Standard cancellation allowed → seats return to general availability.
   - **30–60 mins before showtime (Prime Priority Window)**: Cancellation allowed → seats **immediately move to the Prime Priority Pool** and push instant alerts to all active ₹200/month Prime Members.
   - **Last 30 mins before showtime (`< 30m`)**: Customer self-service cancellation is locked. Admin/emergency releases in this window also route directly to Prime Members with top priority.

3. **Transparent Handling Fees & Common 18% GST**
   - **18% GST is strictly COMMON** for **both General Users and Prime Members** (never waived).
   - Only **Handling Fees** are reduced:
     - **General Users**: Standard ₹35/seat, **reducible** via Admin controls or handling-fee promo codes (`SAVEFEE`, `CINE20`, `HANDLEZERO`).
     - **Prime Members (₹200/mo)**: **₹0 handling fee** on Prime Priority cancelled seats.

4. **Seat Booking Availability Control (Admin Facility)**
   - Admin can **reduce customer seat booking availability** per show using a live **Capacity Cap Slider** and/or by clicking individual seats to toggle **Unavailable Hold**.
   - Changes broadcast immediately to all open customer seat maps via Socket.IO.

5. **Real-Time Atomic Seat Locking**
   - Selecting a seat acquires a 5-minute live hold synced across browser tabs via Socket.IO (`seats:locked`, `seats:released`, `seats:booked`, `seats:freed`).

6. **Hidden Operations Admin Console**
   - Protected behind a non-public route slug + `x-admin-master-key` header + `ADMIN` JWT (returns `404` on invalid slug/keys).
   - **Local URL**: `http://localhost:4000/_ops/ops-vault-9f3a7c21`
   - **Admin Master Key**: `cineplus-admin-2026`
   - **Admin Login**: `admin@cineplus.in` / `admin123`

## Demo Customer Accounts (password: `demo123`)

- **Priya Nair** (`priya@cineplus.in`) — **Active Prime Member (₹200/mo)**
- **Aarav Sharma** (`aarav@cineplus.in`) — General User (has a standard >60m booking)
- **Kabir Rao** (`kabir@cineplus.in`) — General User (has a 30–60m booking ready to cancel → triggers Prime Priority alert!)

## Quick Start

```bash
npm install
npm run build
npm start
```

Or on Windows, simply double-click **`start.bat`**, then open **http://localhost:4000**.

## Folder Structure

```text
cine/
├── server/
│   ├── server.js       # Express API, Socket.IO real-time seat locks, hidden admin gate
│   ├── pricing.js      # Single source of truth: ₹200/mo Prime, 18% common GST, fee reductions
│   └── store.js        # Persistent JSON store + rich pre-seeded demo data
├── src/
│   ├── App.jsx
│   ├── index.css
│   ├── lib/api.js
│   └── components/     # HomePage, SeatSelectionPage, PrimeMembershipPage, MyBookingsPage, HiddenAdminPage, Navbar, AuthModal, TicketModal
├── public/posters/     # Custom generated movie poster artwork
├── dist/               # Production-built frontend bundle served by Express
├── data/store.json     # Auto-created persistent data file
├── start.bat           # One-click Windows launcher
└── package.json
```
