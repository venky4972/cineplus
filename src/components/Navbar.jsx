import React, { useState, useRef, useEffect } from "react";
import {
  Film,
  Crown,
  Ticket,
  Bell,
  User,
  LogOut,
  ChevronDown,
  Sparkles,
  Check,
  ArrowRight,
  Clock,
} from "lucide-react";

export default function Navbar({
  route,
  navigate,
  user,
  demoAccounts,
  onSwitchAccount,
  onOpenAuth,
  onLogout,
  primeAlerts,
  unreadCount,
  onClearUnread,
}) {
  const [showAlerts, setShowAlerts] = useState(false);
  const [showAccountMenu, setShowAccountMenu] = useState(false);
  const alertRef = useRef(null);
  const accountRef = useRef(null);

  useEffect(() => {
    function handleOutside(e) {
      if (alertRef.current && !alertRef.current.contains(e.target)) setShowAlerts(false);
      if (accountRef.current && !accountRef.current.contains(e.target)) setShowAccountMenu(false);
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const navItems = [
    { label: "Movies", path: "/", icon: Film, match: (r) => r === "/" || r.startsWith("/shows/") },
    { label: "Prime Pass", path: "/prime", icon: Crown, badge: "₹200/mo", match: (r) => r === "/prime" },
    { label: "My Tickets", path: "/bookings", icon: Ticket, match: (r) => r === "/bookings" },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-[#0B0F19]/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Brand */}
        <button
          onClick={() => navigate("/")}
          className="group flex items-center gap-2.5 text-left focus:outline-none"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-rose-500 to-rose-700 shadow-lg shadow-rose-900/40 transition group-hover:scale-105">
            <Film className="h-5 w-5 text-white" />
          </div>
          <div className="leading-none">
            <div className="flex items-center gap-1.5">
              <span className="text-lg font-extrabold tracking-tight text-white">
                Cine<span className="text-rose-500">Plus</span>
              </span>
              {user?.isPrime && (
                <span className="inline-flex items-center gap-0.5 rounded-full border border-amber-400/40 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                  <Crown className="h-2.5 w-2.5" /> Prime
                </span>
              )}
            </div>
            <p className="text-[10px] font-medium text-slate-400">Live Seat Booking</p>
          </div>
        </button>

        {/* Center Navigation */}
        <nav className="hidden items-center gap-1 rounded-full border border-slate-800 bg-[#131926]/90 p-1 md:flex">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = item.match(route);
            return (
              <button
                key={item.path}
                onClick={() => navigate(item.path)}
                className={`inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-4 py-1.5 text-sm font-medium transition ${
                  active
                    ? "bg-rose-600 text-white shadow-md shadow-rose-900/40"
                    : "text-slate-300 hover:bg-slate-800/80 hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
                {item.badge && !active && (
                  <span className="rounded-full bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-2.5">
          {/* Prime Priority Alerts Bell */}
          <div className="relative" ref={alertRef}>
            <button
              onClick={() => {
                setShowAlerts((v) => !v);
                onClearUnread();
              }}
              aria-label="Prime priority alerts"
              className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-slate-800 bg-[#131926] text-slate-300 transition hover:border-amber-500/40 hover:text-amber-300"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-extrabold text-slate-950">
                  {unreadCount}
                </span>
              )}
            </button>

            {showAlerts && (
              <div className="absolute right-0 mt-2 w-80 sm:w-96 overflow-hidden rounded-2xl border border-slate-700/80 bg-[#131926] shadow-2xl shadow-black/60">
                <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-amber-400" />
                    <span className="text-sm font-bold text-white">Prime Priority Alerts</span>
                  </div>
                  <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
                    30–60m &amp; Last 30m
                  </span>
                </div>
                <div className="max-h-80 divide-y divide-slate-800/80 overflow-y-auto">
                  {primeAlerts.length === 0 ? (
                    <div className="px-4 py-6 text-center text-xs text-slate-400">
                      No cancelled priority seats right now. Active ₹200/mo Prime members receive instant alerts here!
                    </div>
                  ) : (
                    primeAlerts.map((alert) => (
                      <button
                        key={alert.id}
                        onClick={() => {
                          setShowAlerts(false);
                          navigate(`/shows/${alert.showId}`);
                        }}
                        className="block w-full px-4 py-3 text-left transition hover:bg-slate-800/60"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="inline-flex items-center gap-1 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-300">
                            <Crown className="h-2.5 w-2.5" />
                            {alert.windowType === "LAST_30" ? "Last 30m Urgent" : "30–60m Priority"}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[10px] text-slate-400">
                            <Clock className="h-2.5 w-2.5" /> Live
                          </span>
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-slate-200">{alert.message}</p>
                        <span className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-rose-400">
                          Open seat map <ArrowRight className="h-3 w-3" />
                        </span>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Account Switcher / Sign In */}
          {user ? (
            <div className="relative" ref={accountRef}>
              <button
                onClick={() => setShowAccountMenu((v) => !v)}
                className="flex items-center gap-2 rounded-xl border border-slate-800 bg-[#131926] px-3 py-1.5 text-left transition hover:border-slate-700"
              >
                <div
                  className={`flex h-7 w-7 items-center justify-center rounded-lg text-xs font-bold ${
                    user.isPrime
                      ? "bg-gradient-to-br from-amber-400 to-amber-600 text-slate-950"
                      : "bg-slate-800 text-slate-200"
                  }`}
                >
                  {user.name?.[0]?.toUpperCase() || "U"}
                </div>
                <div className="hidden sm:block leading-tight">
                  <div className="text-xs font-semibold text-white">{user.name}</div>
                  <div className={`text-[10px] font-medium ${user.isPrime ? "text-amber-300" : "text-slate-400"}`}>
                    {user.isPrime ? "Prime · ₹0 Fee Priority" : "General User"}
                  </div>
                </div>
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
              </button>

              {showAccountMenu && (
                <div className="absolute right-0 mt-2 w-64 overflow-hidden rounded-2xl border border-slate-700/80 bg-[#131926] shadow-2xl shadow-black/60">
                  <div className="border-b border-slate-800 px-4 py-3">
                    <p className="text-xs font-bold text-white">{user.name}</p>
                    <p className="truncate text-[11px] text-slate-400">{user.email}</p>
                    <div className="mt-2 flex items-center gap-1.5">
                      {user.isPrime ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                          <Crown className="h-3 w-3" /> Active ₹200/mo Prime
                        </span>
                      ) : (
                        <button
                          onClick={() => {
                            setShowAccountMenu(false);
                            navigate("/prime");
                          }}
                          className="inline-flex items-center gap-1 rounded-full bg-rose-600/20 px-2.5 py-0.5 text-[10px] font-bold text-rose-300 hover:bg-rose-600/30"
                        >
                          Upgrade to Prime ₹200/mo <ArrowRight className="h-2.5 w-2.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Quick Switch Demo Accounts */}
                  {demoAccounts.length > 0 && (
                    <div className="border-b border-slate-800 px-2 py-2">
                      <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                        Quick Switch Demo Account
                      </p>
                      {demoAccounts.map((acc) => {
                        const isCurrent = acc.id === user.id;
                        return (
                          <button
                            key={acc.id}
                            onClick={() => {
                              setShowAccountMenu(false);
                              onSwitchAccount(acc.id);
                            }}
                            className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
                              isCurrent ? "bg-slate-800 text-white" : "text-slate-300 hover:bg-slate-800/60"
                            }`}
                          >
                            <div>
                              <div className="font-medium">{acc.name}</div>
                              <div className={`text-[10px] ${acc.isPrime ? "text-amber-300" : "text-slate-400"}`}>
                                {acc.label}
                              </div>
                            </div>
                            {isCurrent && <Check className="h-3.5 w-3.5 text-emerald-400" />}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <div className="p-2">
                    <button
                      onClick={() => {
                        setShowAccountMenu(false);
                        navigate("/bookings");
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-slate-200 transition hover:bg-slate-800"
                    >
                      <Ticket className="h-3.5 w-3.5 text-rose-400" /> My Tickets &amp; Cancellations
                    </button>
                    <button
                      onClick={() => {
                        setShowAccountMenu(false);
                        onLogout();
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-slate-400 transition hover:bg-slate-800 hover:text-rose-300"
                    >
                      <LogOut className="h-3.5 w-3.5" /> Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <button
              onClick={onOpenAuth}
              className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-rose-900/40 transition hover:bg-rose-500"
            >
              <User className="h-3.5 w-3.5" />
              <span>Sign In</span>
            </button>
          )}
        </div>
      </div>

      {/* Mobile Nav */}
      <div className="flex items-center justify-around border-t border-slate-800/80 bg-[#0B0F19] py-2 md:hidden">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = item.match(route);
          return (
            <button
              key={item.path}
              onClick={() => navigate(item.path)}
              className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition ${
                active ? "bg-rose-600 text-white" : "text-slate-400 hover:text-white"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>
    </header>
  );
}
