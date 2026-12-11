import { useCallback, useEffect, useState } from "react";
import { api } from "./api";
import ConfirmModal from "./ConfirmModal";
import EventForm from "./EventForm";
import { formatDateTime, formatPrice, summarizeEvents } from "./rules";

const ADMIN_FILTERS = [
  { id: "all", label: "All" },
  { id: "upcoming", label: "Upcoming" },
  { id: "past", label: "Past" },
];

function StatCard({ label, value, hint }) {
  return (
    <div className="card space-y-1">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className="text-2xl font-bold text-slate-900">{value}</p>
      {hint && <p className="text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

export default function AdminDashboard({ notify }) {
  const [events, setEvents] = useState([]);
  const [timeFilter, setTimeFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(null);
  const [seatInputs, setSeatInputs] = useState({});
  const [seatBusyId, setSeatBusyId] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await api("/events?include_past=true");
      setEvents(data);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function saveEvent(body) {
    const isUpdate = Boolean(editing?.id);
    await api(isUpdate ? `/events/${editing.id}` : "/events", {
      method: isUpdate ? "PUT" : "POST",
      body,
    });
    setEditing(null);
    notify({ type: "success", text: isUpdate ? "Event updated." : "Event created." });
    await load();
  }

  async function addSeats(ev) {
    const raw = seatInputs[ev.id] ?? "10";
    const qty = Number(raw);
    if (!Number.isInteger(qty) || qty < 1) {
      notify({ type: "error", text: "Seats to add must be a positive whole number." });
      return;
    }
    setSeatBusyId(ev.id);
    try {
      await api(`/events/${ev.id}/add-seats`, { method: "POST", body: { seats: qty } });
      notify({ type: "success", text: `Added ${qty} seat${qty > 1 ? "s" : ""} to ${ev.name}.` });
      await load();
    } catch (e) {
      notify({ type: "error", text: e.message });
    } finally {
      setSeatBusyId(null);
    }
  }

  async function confirmDelete() {
    if (!pendingDelete || deleteBusy) return;
    setDeleteBusy(true);
    try {
      await api(`/events/${pendingDelete.id}`, { method: "DELETE" });
      notify({ type: "success", text: `Deleted event ${pendingDelete.name}.` });
      setPendingDelete(null);
      await load();
    } catch (e) {
      setPendingDelete(null);
      notify({ type: "error", text: e.message });
      await load();
    } finally {
      setDeleteBusy(false);
    }
  }

  const stats = summarizeEvents(events);
  const now = Date.now();
  const visibleEvents = events.filter((ev) => {
    const isPast = new Date(ev.starts_at).getTime() <= now;
    if (timeFilter === "upcoming") return !isPast;
    if (timeFilter === "past") return isPast;
    return true;
  });

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Admin Event Management</h2>
          <p className="text-sm text-slate-600">
            Create events, update pricing or schedules, top up seat capacity, and remove unused events.
          </p>
        </div>
        <button type="button" className="btn" onClick={() => setEditing({})}>
          + Create event
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Events"
          value={stats.totalEvents}
          hint={`${stats.upcomingEvents} upcoming · ${stats.totalEvents - stats.upcomingEvents} past`}
        />
        <StatCard label="Available Seats" value={stats.totalSeats} hint="Across all listed events" />
        <StatCard label="Sold-Out Upcoming" value={stats.soldOutUpcoming} hint="Need seat top-up" />
        <StatCard label="Total Bookings" value={stats.totalBookings} hint="Booking history records" />
      </div>

      {editing && (
        <EventForm
          key={editing.id || "new"}
          event={editing}
          onClose={() => setEditing(null)}
          onSave={saveEvent}
        />
      )}

      {error && (
        <div role="alert" className="card border-rose-200 bg-rose-50 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-medium text-slate-700">
          Showing {visibleEvents.length} of {events.length} event{events.length === 1 ? "" : "s"}
        </p>
        <div
          role="group"
          aria-label="Filter admin events"
          className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm"
        >
          {ADMIN_FILTERS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              aria-pressed={timeFilter === opt.id}
              onClick={() => setTimeFilter(opt.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                timeFilter === opt.id
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="card h-48 animate-pulse bg-slate-100" aria-busy="true" />
      ) : visibleEvents.length === 0 ? (
        <div className="card py-12 text-center space-y-3">
          <p className="text-base font-medium text-slate-800">
            {events.length === 0
              ? "No events created yet."
              : `No ${timeFilter} events found.`}
          </p>
          {events.length === 0 ? (
            <button type="button" className="btn" onClick={() => setEditing({})}>
              Create your first event
            </button>
          ) : (
            <button type="button" className="btn-secondary" onClick={() => setTimeFilter("all")}>
              Show all events
            </button>
          )}
        </div>
      ) : (
        <div className="card overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
                <tr>
                  <th className="px-4 py-3">Event</th>
                  <th className="px-4 py-3">Schedule</th>
                  <th className="px-4 py-3">Price</th>
                  <th className="px-4 py-3">Seats</th>
                  <th className="px-4 py-3">Bookings</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleEvents.map((ev) => {
                  const isPast = new Date(ev.starts_at).getTime() <= now;
                  const hasBookings = (ev.booking_count || 0) > 0;
                  return (
                    <tr key={ev.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-indigo-700">{ev.code}</span>
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                            {ev.category}
                          </span>
                        </div>
                        <p className="font-semibold text-slate-900">{ev.name}</p>
                        <p className="text-xs text-slate-500">{ev.venue}</p>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <p className="text-slate-700">{formatDateTime(ev.starts_at)}</p>
                        <span
                          className={`mt-1 inline-block rounded-full px-2 py-0.5 text-xs font-medium ${
                            isPast ? "bg-slate-200 text-slate-600" : "bg-emerald-100 text-emerald-700"
                          }`}
                        >
                          {isPast ? "Past" : "Upcoming"}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-900 whitespace-nowrap">
                        {formatPrice(ev.ticket_price)}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`font-semibold ${
                            ev.seats === 0 ? "text-rose-600" : "text-slate-900"
                          }`}
                        >
                          {ev.seats}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-slate-700">
                        {ev.booking_count || 0}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center justify-end gap-2">
                          <div className="flex items-center gap-1">
                            <input
                              aria-label={`Seats to add for ${ev.name}`}
                              className="input !w-16 py-1 px-2 text-xs"
                              type="number"
                              min="1"
                              step="1"
                              value={seatInputs[ev.id] ?? "10"}
                              onChange={(e) =>
                                setSeatInputs((prev) => ({ ...prev, [ev.id]: e.target.value }))
                              }
                            />
                            <button
                              type="button"
                              className="btn-secondary px-2.5 py-1 text-xs"
                              disabled={seatBusyId === ev.id}
                              onClick={() => addSeats(ev)}
                            >
                              {seatBusyId === ev.id ? "..." : "+ Seats"}
                            </button>
                          </div>
                          <button
                            type="button"
                            className="btn-secondary px-2.5 py-1 text-xs"
                            onClick={() => setEditing(ev)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn-danger px-2.5 py-1 text-xs"
                            disabled={hasBookings}
                            title={
                              hasBookings
                                ? "Events with existing bookings cannot be deleted to preserve history"
                                : "Delete event"
                            }
                            onClick={() => setPendingDelete(ev)}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {pendingDelete && (
        <ConfirmModal
          title="Delete event?"
          description={`Permanently delete "${pendingDelete.name}" (${pendingDelete.code})? This cannot be undone.`}
          confirmLabel="Delete event"
          danger
          busy={deleteBusy}
          onCancel={() => setPendingDelete(null)}
          onConfirm={confirmDelete}
        />
      )}
    </section>
  );
}
