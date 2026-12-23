import React, { useEffect, useState, useCallback, useRef } from "react";
import { io } from "socket.io-client";
import { Crown, X, ArrowRight, Film } from "lucide-react";
import { apiFetch, getToken, setToken } from "./lib/api.js";
import Navbar from "./components/Navbar.jsx";
import HomePage from "./components/HomePage.jsx";
import SeatSelectionPage from "./components/SeatSelectionPage.jsx";
import PrimeMembershipPage from "./components/PrimeMembershipPage.jsx";
import MyBookingsPage from "./components/MyBookingsPage.jsx";
import HiddenAdminPage from "./components/HiddenAdminPage.jsx";
import AuthModal from "./components/AuthModal.jsx";
import TicketModal from "./components/TicketModal.jsx";

export default function App() {
  const [route, setRoute] = useState(window.location.pathname || "/");
  const [catalog, setCatalog] = useState(null);
  const [user, setUser] = useState(null);
  const [demoAccounts, setDemoAccounts] = useState([]);
  const [authOpen, setAuthOpen] = useState(false);
  const [confirmedBooking, setConfirmedBooking] = useState(null);
  const [primeAlerts, setPrimeAlerts] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [liveToast, setLiveToast] = useState(null);
  const [nowMs, setNowMs] = useState(Date.now());
  const socketRef = useRef(null);

  // Live clock tick every second for countdowns & cancellation windows
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  // Client-side navigation
  const navigate = useCallback((path) => {
    if (window.location.pathname !== path) {
      window.history.pushState({}, "", path);
    }
    setRoute(path);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  useEffect(() => {
    const onPop = () => setRoute(window.location.pathname || "/");
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const fetchCatalog = useCallback(async () => {
    try {
      const data = await apiFetch("/api/catalog");
      setCatalog(data);
      if (data.primeAlerts) setPrimeAlerts(data.primeAlerts);
    } catch {}
  }, []);

  const fetchDemoAccounts = useCallback(async () => {
    try {
      const data = await apiFetch("/api/demo-accounts");
      setDemoAccounts(data.accounts || []);
    } catch {}
  }, []);

  // Restore session or auto-connect Priya? Let's restore saved token, else start signed in as Aarav?
  // Starting cleanly as guest OR restoring saved session lets users click Sign In or Demo Switcher!
  useEffect(() => {
    fetchCatalog();
    fetchDemoAccounts();
    const token = getToken();
    if (token) {
      apiFetch("/api/auth/me")
        .then((res) => setUser(res.user))
        .catch(() => setToken(""));
    }
  }, [fetchCatalog, fetchDemoAccounts]);

  // Persistent Socket.IO connection
  useEffect(() => {
    const s = io({ transports: ["websocket", "polling"] });
    socketRef.current = s;

    s.on("catalog:updated", () => {
      fetchCatalog();
    });
    s.on("pricing:updated", (settings) => {
      setCatalog((prev) => (prev ? { ...prev, settings } : prev));
    });
    s.on("alert:prime_priority_seats", (alert) => {
      setPrimeAlerts((prev) => [alert, ...prev.slice(0, 14)]);
      setUnreadCount((c) => c + 1);
      setLiveToast(alert);
      fetchCatalog();
    });

    return () => s.disconnect();
  }, [fetchCatalog]);

  // Register logged-in user into their private Socket.IO room for Prime alerts
  useEffect(() => {
    if (socketRef.current && user?.id) {
      socketRef.current.emit("register:user", { userId: user.id });
    }
  }, [user?.id]);

  async function handleSwitchAccount(userId) {
    try {
      const res = await apiFetch("/api/auth/demo-switch", {
        method: "POST",
        body: JSON.stringify({ userId }),
      });
      setToken(res.token);
      setUser(res.user);
      fetchCatalog();
    } catch {}
  }

  function handleAuthSuccess(token, nextUser) {
    setToken(token);
    setUser(nextUser);
    fetchCatalog();
    fetchDemoAccounts();
  }

  function handleLogout() {
    setToken("");
    setUser(null);
  }

  function handleUserUpdate(nextUser) {
    setUser(nextUser);
    fetchDemoAccounts();
    fetchCatalog();
  }

  // Parse routes
  const showMatch = route.match(/^\/shows\/([^/]+)$/);
  const adminMatch = route.match(/^\/_ops\/([^/]+)$/);

  return (
    <div className="min-h-screen bg-[#0B0F19] text-slate-100 flex flex-col">
      {!adminMatch && (
        <Navbar
          route={route}
          navigate={navigate}
          user={user}
          demoAccounts={demoAccounts}
          onSwitchAccount={handleSwitchAccount}
          onOpenAuth={() => setAuthOpen(true)}
          onLogout={handleLogout}
          primeAlerts={primeAlerts}
          unreadCount={unreadCount}
          onClearUnread={() => setUnreadCount(0)}
        />
      )}

      {/* Real-time Prime Priority Toast Notification */}
      {liveToast && (
        <div className="fixed bottom-5 right-5 z-50 w-[92vw] max-w-sm overflow-hidden rounded-2xl border border-amber-400/60 bg-[#131926] p-4 shadow-2xl shadow-amber-950/40">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-amber-300">
              <Crown className="h-4 w-4" /> Prime Priority Alert!
            </div>
            <button onClick={() => setLiveToast(null)} className="text-slate-400 hover:text-white">
              <X className="h-4 w-4" />
            </button>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-200">{liveToast.message}</p>
          <button
            onClick={() => {
              const target = liveToast.showId;
              setLiveToast(null);
              navigate(`/shows/${target}`);
            }}
            className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-amber-400 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-300"
          >
            Claim Seat Now (₹0 Handling Fee) <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <main className="flex-1">
        {adminMatch ? (
          <HiddenAdminPage
            adminSlug={adminMatch[1]}
            navigate={navigate}
            onCatalogRefresh={fetchCatalog}
          />
        ) : showMatch ? (
          <SeatSelectionPage
            showId={showMatch[1]}
            socket={socketRef.current}
            user={user}
            navigate={navigate}
            onOpenAuth={() => setAuthOpen(true)}
            onBookingConfirmed={(bk) => {
              setConfirmedBooking(bk);
              fetchCatalog();
            }}
            nowMs={nowMs}
          />
        ) : route === "/prime" ? (
          <PrimeMembershipPage
            user={user}
            catalog={catalog}
            navigate={navigate}
            onUserUpdate={handleUserUpdate}
            onOpenAuth={() => setAuthOpen(true)}
          />
        ) : route === "/bookings" ? (
          <MyBookingsPage
            user={user}
            onOpenAuth={() => setAuthOpen(true)}
            navigate={navigate}
            nowMs={nowMs}
            onBookingsChanged={fetchCatalog}
          />
        ) : (
          <HomePage catalog={catalog} user={user} navigate={navigate} nowMs={nowMs} />
        )}
      </main>

      {/* Clean Footer (No public admin link exposed!) */}
      {!adminMatch && (
        <footer className="border-t border-slate-800/80 bg-[#090D16] py-8">
          <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-600">
                <Film className="h-4 w-4 text-white" />
              </div>
              <div className="text-xs">
                <div className="font-bold text-white">CinePlus Cinema Platform</div>
                <div className="text-slate-400">
                  Prime Pass ₹200/mo · Cancel up to 30m before show · 18% GST common for all users
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-4 text-xs text-slate-400">
              <button onClick={() => navigate("/")} className="hover:text-white">Now Showing</button>
              <button onClick={() => navigate("/prime")} className="hover:text-amber-300">Prime Membership</button>
              <button onClick={() => navigate("/bookings")} className="hover:text-white">My Tickets</button>
            </div>
          </div>
        </footer>
      )}

      <AuthModal
        isOpen={authOpen}
        onClose={() => setAuthOpen(false)}
        onAuthSuccess={handleAuthSuccess}
        demoAccounts={demoAccounts}
        onSwitchAccount={handleSwitchAccount}
      />

      <TicketModal
        booking={confirmedBooking}
        onClose={() => setConfirmedBooking(null)}
        onViewBookings={() => navigate("/bookings")}
      />
    </div>
  );
}
