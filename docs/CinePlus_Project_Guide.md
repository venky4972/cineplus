# CinePlus — Complete Project Guide, Code Flow & Troubleshooting

> **Deployed Folder:** `c:\Users\VENKY\Desktop\cine`  
> **Live App:** `http://localhost:4000`  
> **Hidden Admin Console:** `http://localhost:4000/_ops/ops-vault-9f3a7c21`

---

## 1. Project Summary (30-Second Explanation)
**CinePlus** is a full-stack real-time movie ticket booking web application inspired by BookMyShow. It adds a **₹200/month Prime Membership** and a **30m → 15m two-stage cancellation priority system**:
- Users can cancel tickets up to **30 minutes before showtime**.
- Cancellations inside **30–60 minutes** (or admin urgent releases inside 30 mins) go **FIRST to ₹200/month Prime Subscribers** with **₹0 handling fee** and live Socket.IO alerts.
- At **15 minutes before showtime**, any unclaimed cancelled seats automatically open to **General Users (2nd Priority)**.
- **18% GST is strictly common** to both General Users and Prime Members — only the **handling fee** is reduced or waived.
- Admins can add **new venue places**, schedule **exact show timings**, **reduce seat booking availability** (cap + blocked seats), and adjust **common-user handling fee discounts** live.

---

## 2. Core Business Rules & Pricing Formula

| Window Before Showtime | Customer Cancel Allowed? | Who Can Book Cancelled Seats? |
| :--- | :--- | :--- |
| **> 60 minutes** | Yes | Everyone immediately (standard pool) |
| **30–60 minutes** | Yes | **1st Priority: Prime Subscribers (₹0 handling fee)** |
| **15–30 minutes** | Locked (Admin override only) | **1st Priority: Prime Subscribers** |
| **Last 15 minutes** | Locked | **2nd Priority: Open to General Users** (Prime keeps ₹0 fee) |

**Pricing formula (`server/pricing.js`):**
```text
taxableAmount = baseAmount + handlingFee
gstAmount     = Math.round(taxableAmount * 0.18)   // Common 18% GST for ALL users
totalPayable  = taxableAmount + gstAmount
```

---

## 3. Tech Stack Used
- **Backend:** Node.js, Express 4, Socket.IO 4, `bcryptjs`, `jsonwebtoken`
- **Storage:** Atomic JSON file store (`data/store.json`) — zero external DB/Docker needed
- **Frontend:** React 18, Vite 6, Tailwind CSS v4, `lucide-react`
- **Assets:** Offline custom posters in `public/posters/*.jpg`

---

## 4. Folder Structure
- `server/server.js` — Express REST APIs, Socket.IO events, 5-min seat locks, hidden admin guard, SPA static server
- `server/pricing.js` — Single source of truth for ₹200 Prime, 18% GST, handling fee discounts, 30m/15m rules
- `server/store.js` — Persistence (`.tmp` rename), seed data, `computeShowAvailability()`
- `src/App.jsx` — Client router, live clock, persistent Socket.IO, toast alerts
- `src/lib/api.js` — Fetch wrapper with JWT + INR/date/time formatters
- `src/components/` — `Navbar`, `HomePage`, `PriorityTimeline`, `SeatSelectionPage`, `PrimeMembershipPage`, `MyBookingsPage`, `HiddenAdminPage`, `AuthModal`, `TicketModal`
- `dist/` — Built production frontend served by Express
- `start.bat` — One-click Windows launcher

---

## 5. Step-by-Step Installation & Running Guide

**Option A (One-click Windows):**
Double-click `c:\Users\VENKY\Desktop\cine\start.bat`, then open `http://localhost:4000`.

**Option B (Manual Terminal):**
```powershell
node -v                                # Verify Node.js v18+
cd c:\Users\VENKY\Desktop\cine
npm install                            # Only once
npm run build                          # Builds React UI into dist/
npm start                              # Runs API + Socket.IO + UI on port 4000
```

**Development Mode (Hot Reload):**
- Terminal 1: `npm run dev:server` (port 4000)
- Terminal 2: `npm run dev:client` (port 5173, proxies `/api` & `/socket.io`)

---

## 6. Common Errors & Fixes
| Error | Cause | Fix |
| :--- | :--- | :--- |
| `EADDRINUSE :::4000` | Port 4000 already busy | Stop old Node process or run `$env:PORT=4001; npm start` |
| `404 Not Found` on Admin | Wrong slug / master key / non-admin login | Use `/_ops/ops-vault-9f3a7c21`, key `cineplus-admin-2026`, `admin@cineplus.in` / `admin123` |
| `403` clicking gold seat | General user before T-15m | Switch to Priya (Prime) or shift show to `12m` in Admin Console |
| Cancel blocked (`<30m`) | Inside last 30 mins | Expected cutoff; use Admin **Release → Prime** for urgent release |
| Demo shows say `Started` | Old timestamps in `data/store.json` | Click **Reset Demo Data** in Admin Console or delete `data\store.json` |
| Blank page on `:4000` | `dist/` not built yet | Run `npm run build` |
| `node is not recognized` | Node.js not installed | Install Node.js LTS from https://nodejs.org |

---

## 7. Demo Credentials
- **Prime Member (₹200/mo):** `priya@cineplus.in` / `demo123`
- **General User (has 30–60m + <30m tickets):** `kabir@cineplus.in` / `demo123`
- **General User:** `aarav@cineplus.in` / `demo123`
- **Hidden Admin Console:** `/_ops/ops-vault-9f3a7c21` | Key: `cineplus-admin-2026` | `admin@cineplus.in` / `admin123`

---

## 8. Key Promo Codes (Reduce Handling Fee Only — GST stays 18%)
- `SAVEFEE` → ₹15/seat off handling fee
- `CINE20` → ₹20/seat off handling fee
- `HANDLEZERO` → ₹0 handling fee for common users
