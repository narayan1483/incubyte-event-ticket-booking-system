import { useCallback, useEffect, useState } from "react";
import { api } from "./api";
import ConfirmModal from "./ConfirmModal";
import { canCancel, formatDateTime, formatPrice } from "./rules";

const STATUS_FILTERS = [
  { id: "all", label: "All" },
  { id: "confirmed", label: "Confirmed" },
  { id: "cancelled", label: "Cancelled" },
];

export default function Bookings({ notify, onBrowseEvents }) {
  const [items, setItems] = useState([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [counts, setCounts] = useState({ total: 0, confirmed: 0, cancelled: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [pendingCancel, setPendingCancel] = useState(null);
  const [cancelBusy, setCancelBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const path =
        statusFilter === "all" ? "/bookings/me" : `/bookings/me?status=${statusFilter}`;
      const data = await api(path);
      setItems(data);
      if (statusFilter === "all") {
        setCounts({
          total: data.length,
          confirmed: data.filter((b) => b.status === "confirmed").length,
          cancelled: data.filter((b) => b.status === "cancelled").length,
        });
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    load();
  }, [load]);

  async function confirmCancel() {
    if (!pendingCancel || cancelBusy) return;
    setCancelBusy(true);
    try {
      await api(`/bookings/${pendingCancel.id}/cancel`, { method: "POST" });
      setPendingCancel(null);
      notify({ type: "success", text: `Cancelled booking for ${pendingCancel.event_name}. Seats restored.` });
      await load();
    } catch (e) {
      setPendingCancel(null);
      notify({ type: "error", text: e.message });
      await load();
    } finally {
      setCancelBusy(false);
    }
  }

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">My Bookings</h2>
          <p className="text-sm text-slate-600">
            Review your ticket purchases and cancel eligible upcoming reservations.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex flex-wrap gap-2 text-xs font-medium">
            <span className="rounded-full bg-slate-200/80 px-3 py-1 text-slate-700">
              Total: {counts.total}
            </span>
            <span className="rounded-full bg-emerald-100 px-3 py-1 text-emerald-800">
              Confirmed: {counts.confirmed}
            </span>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-600">
              Cancelled: {counts.cancelled}
            </span>
          </div>
          <div
            role="group"
            aria-label="Filter bookings by status"
            className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm"
          >
            {STATUS_FILTERS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={statusFilter === opt.id}
                onClick={() => setStatusFilter(opt.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  statusFilter === opt.id
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {error && (
        <div role="alert" className="card border-rose-200 bg-rose-50 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-3" aria-busy="true">
          {[1, 2].map((n) => (
            <div key={n} className="card h-28 animate-pulse bg-slate-100" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="card py-12 text-center space-y-3">
          <p className="text-base font-medium text-slate-800">
            {statusFilter === "all"
              ? "You have no bookings yet."
              : `No ${statusFilter} bookings found.`}
          </p>
          <p className="text-sm text-slate-500">
            {statusFilter === "all"
              ? "Explore upcoming events to book your first tickets."
              : "Switch filters to view your other bookings."}
          </p>
          {statusFilter !== "all" ? (
            <button type="button" className="btn-secondary" onClick={() => setStatusFilter("all")}>
              Show all bookings
            </button>
          ) : (
            onBrowseEvents && (
              <button type="button" className="btn" onClick={onBrowseEvents}>
                Browse events
              </button>
            )
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((b) => {
            const eligible = canCancel(b);
            return (
              <article
                key={b.id}
                className="card flex flex-col justify-between gap-4 sm:flex-row sm:items-center"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                        b.status === "confirmed"
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-slate-200 text-slate-700"
                      }`}
                    >
                      {b.status}
                    </span>
                    {b.event_category && (
                      <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
                        {b.event_category}
                      </span>
                    )}
                    {b.event_code && (
                      <span className="font-mono text-xs text-slate-500">{b.event_code}</span>
                    )}
                  </div>

                  <h3 className="text-lg font-semibold text-slate-900">{b.event_name}</h3>
                  <p className="text-sm text-slate-600">
                    {b.event_venue ? `${b.event_venue} · ` : ""}
                    Event starts {formatDateTime(b.starts_at)}
                  </p>
                  <p className="text-xs text-slate-500">
                    {b.tickets} ticket{b.tickets === 1 ? "" : "s"} · Paid{" "}
                    <span className="font-semibold text-slate-800">
                      {b.total_price === 0 ? "Free (₹0)" : formatPrice(b.total_price)}
                    </span>{" "}
                    · Booked {formatDateTime(b.booked_at)}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {eligible ? (
                    <button
                      type="button"
                      className="btn-secondary border-rose-200 text-rose-700 hover:bg-rose-50"
                      onClick={() => setPendingCancel(b)}
                    >
                      Cancel booking
                    </button>
                  ) : (
                    <span className="text-xs font-medium text-slate-500">
                      {b.status === "cancelled" ? "Already cancelled" : "Event already started"}
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {pendingCancel && (
        <ConfirmModal
          title="Cancel this booking?"
          description={`Cancelling restores ${pendingCancel.tickets} seat${
            pendingCancel.tickets === 1 ? "" : "s"
          } back to ${pendingCancel.event_name}. This action cannot be undone.`}
          confirmLabel="Confirm cancellation"
          cancelLabel="Keep booking"
          danger
          busy={cancelBusy}
          onCancel={() => setPendingCancel(null)}
          onConfirm={confirmCancel}
        />
      )}
    </section>
  );
}
