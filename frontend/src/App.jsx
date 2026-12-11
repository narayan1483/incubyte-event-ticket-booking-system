import { useState } from "react";
import AdminDashboard from "./AdminDashboard";
import Auth from "./Auth";
import Bookings from "./Bookings";
import Events from "./Events";

function readSession() {
  const token = sessionStorage.getItem("token");
  if (!token) return null;
  return {
    is_admin: sessionStorage.getItem("admin") === "true",
    email: sessionStorage.getItem("email") || "",
  };
}

export default function App() {
  const [session, setSession] = useState(readSession);
  const [page, setPage] = useState("events");
  const [notice, setNotice] = useState(null);

  function login({ token, is_admin, email }) {
    sessionStorage.setItem("token", token);
    sessionStorage.setItem("admin", String(Boolean(is_admin)));
    if (email) sessionStorage.setItem("email", email);
    setSession({ is_admin: Boolean(is_admin), email: email || "" });
    setPage("events");
    setNotice(null);
  }

  function logout() {
    sessionStorage.clear();
    setSession(null);
    setPage("events");
    setNotice(null);
  }

  if (!session) {
    return (
      <main className="min-h-screen pb-12">
        <Auth onLogin={login} />
      </main>
    );
  }

  const navItems = [
    { id: "events", label: "Events" },
    { id: "bookings", label: "My Bookings" },
    ...(session.is_admin ? [{ id: "admin", label: "Admin Dashboard" }] : []),
  ];

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
              <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 5v2m0 4v2m0 4v2M5 5a2 2 0 00-2 2v3a2 2 0 110 4v3a2 2 0 002 2h14a2 2 0 002-2v-3a2 2 0 110-4V7a2 2 0 00-2-2H5z" />
              </svg>
            </div>
            <span className="text-lg font-bold tracking-tight text-slate-900">EventSphere</span>
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                session.is_admin
                  ? "bg-indigo-100 text-indigo-800"
                  : "bg-slate-100 text-slate-700"
              }`}
            >
              {session.is_admin ? "Admin" : "Customer"}
            </span>
          </div>

          <nav aria-label="Primary navigation" className="flex flex-wrap items-center gap-1.5">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setPage(item.id)}
                aria-current={page === item.id ? "page" : undefined}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                  page === item.id
                    ? "bg-indigo-50 text-indigo-700"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                {item.label}
              </button>
            ))}
            <div className="ml-2 flex items-center gap-2 border-l border-slate-200 pl-3">
              {session.email && (
                <span className="hidden text-xs text-slate-500 sm:inline">{session.email}</span>
              )}
              <button type="button" className="btn-secondary px-3 py-1.5 text-xs" onClick={logout}>
                Log out
              </button>
            </div>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-6">
        {notice && (
          <div
            role={notice.type === "error" ? "alert" : "status"}
            className={`animate-fade-in flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
              notice.type === "error"
                ? "border-rose-200 bg-rose-50 text-rose-800"
                : "border-emerald-200 bg-emerald-50 text-emerald-800"
            }`}
          >
            <span>{notice.text}</span>
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={() => setNotice(null)}
              className="rounded px-2 py-0.5 text-xs font-semibold hover:bg-black/5"
            >
              ✕
            </button>
          </div>
        )}

        {page === "events" && (
          <Events
            userEmail={session.email}
            notify={setNotice}
            onNavigateBookings={() => setPage("bookings")}
          />
        )}
        {page === "bookings" && (
          <Bookings notify={setNotice} onBrowseEvents={() => setPage("events")} />
        )}
        {page === "admin" && session.is_admin && <AdminDashboard notify={setNotice} />}
      </main>
    </div>
  );
}
