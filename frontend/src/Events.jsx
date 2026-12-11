import { useCallback, useEffect, useState } from "react";
import { api } from "./api";
import ConfirmModal from "./ConfirmModal";
import {
  canBook,
  computeTotalPrice,
  formatDateTime,
  formatPrice,
  isValidBookingQty,
} from "./rules";

const FILTERS = [
  { key: "name", label: "Event name", placeholder: "Search name...", type: "text" },
  { key: "venue", label: "Venue", placeholder: "City or hall...", type: "text" },
  { key: "category", label: "Category", placeholder: "Music, Tech...", type: "text" },
  { key: "date_from", label: "From date", type: "date" },
  { key: "date_to", label: "To date", type: "date" },
  { key: "min_price", label: "Min price (₹)", placeholder: "0", type: "number" },
  { key: "max_price", label: "Max price (₹)", placeholder: "5000", type: "number" },
];
const DAY_EDGE = { date_from: "T00:00:00", date_to: "T23:59:59" };

function SeatBadge({ seats, open }) {
  if (!open && seats > 0) {
    return (
      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
        Event started
      </span>
    );
  }
  if (seats === 0) {
    return (
      <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-medium text-rose-700">
        Sold out
      </span>
    );
  }
  if (seats <= 5) {
    return (
      <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800">
        Only {seats} left
      </span>
    );
  }
  return (
    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
      {seats} seats available
    </span>
  );
}

function EventCard({ event, onRequestBook }) {
  const [count, setCount] = useState("1");
  const open = canBook(event);
  const qtyNum = Number(count);
  const validQty = isValidBookingQty(qtyNum, event.seats);
  const previewTotal = computeTotalPrice(event.ticket_price, validQty ? qtyNum : 0);

  return (
    <article className="card flex flex-col justify-between gap-4 transition hover:border-indigo-200 hover:shadow-md">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
            {event.category}
          </span>
          <span className="font-mono text-xs font-medium text-slate-500">{event.code}</span>
        </div>

        <div>
          <h3 className="text-lg font-semibold text-slate-900">{event.name}</h3>
          <p className="mt-1 text-sm text-slate-600">{event.venue}</p>
          <p className="mt-0.5 text-xs font-medium text-slate-500">{formatDateTime(event.starts_at)}</p>
        </div>

        <div className="flex items-center justify-between border-t border-slate-100 pt-3">
          <div>
            <p className="text-xs text-slate-500">Ticket price</p>
            <p className="text-lg font-bold text-slate-900">{formatPrice(event.ticket_price)}</p>
          </div>
          <SeatBadge seats={event.seats} open={open} />
        </div>
      </div>

      <div className="space-y-2 border-t border-slate-100 pt-3">
        <div className="flex items-end gap-2">
          <div className="w-24">
            <label htmlFor={`qty-${event.id}`} className="label mb-1">
              Tickets
            </label>
            <input
              id={`qty-${event.id}`}
              aria-label={`Tickets for ${event.name}`}
              className="input"
              type="number"
              min="1"
              max={Math.max(event.seats, 1)}
              step="1"
              disabled={!open}
              value={count}
              onChange={(e) => setCount(e.target.value)}
            />
          </div>
          <button
            type="button"
            className="btn flex-1"
            disabled={!open || !validQty}
            onClick={() => onRequestBook(event, qtyNum)}
          >
            {open ? "Book tickets" : event.seats === 0 ? "Sold out" : "Unavailable"}
          </button>
        </div>
        {open && (
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-500">Booking total preview</span>
            {validQty ? (
              <span className="font-semibold text-indigo-700">
                {event.ticket_price === 0 ? "Free" : formatPrice(previewTotal)}
              </span>
            ) : (
              <span className="text-rose-600">Enter 1–{event.seats} whole tickets</span>
            )}
          </div>
        )}
      </div>
    </article>
  );
}

export default function Events({ userEmail, notify, onNavigateBookings }) {
  const [events, setEvents] = useState([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [pendingBooking, setPendingBooking] = useState(null);
  const [bookingBusy, setBookingBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await api(`/events/search?${query}`);
      setEvents(data);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [query]);

  useEffect(() => {
    load();
  }, [load]);

  function handleSearch(e) {
    e.preventDefault();
    const raw = Object.fromEntries(new FormData(e.target));
    if (
      raw.min_price !== "" &&
      raw.max_price !== "" &&
      Number(raw.min_price) > Number(raw.max_price)
    ) {
      setError("Min price cannot exceed max price.");
      return;
    }
    if (raw.date_from && raw.date_to && raw.date_from > raw.date_to) {
      setError("From date cannot be after To date.");
      return;
    }
    setError("");
    const entries = Object.entries(raw)
      .filter(([, v]) => String(v).trim() !== "")
      .map(([k, v]) => [k, DAY_EDGE[k] ? new Date(v + DAY_EDGE[k]).toISOString() : v.trim()]);
    setQuery(new URLSearchParams(entries).toString());
  }

  function handleReset(e) {
    e.target.reset();
    setError("");
    setQuery("");
  }

  async function confirmBooking() {
    if (!pendingBooking || bookingBusy) return;
    setBookingBusy(true);
    try {
      const { event, tickets } = pendingBooking;
      await api(`/events/${event.id}/book`, {
        method: "POST",
        body: { tickets },
      });
      setPendingBooking(null);
      notify({
        type: "success",
        text: `Booked ${tickets} ticket${tickets > 1 ? "s" : ""} for ${event.name}!`,
      });
      await load();
    } catch (e) {
      setPendingBooking(null);
      notify({ type: "error", text: e.message });
      await load();
    } finally {
      setBookingBusy(false);
    }
  }

  return (
    <section className="space-y-6">
      <div className="card bg-gradient-to-r from-indigo-600 to-blue-600 text-white border-0 shadow-md">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-100">
              Customer Dashboard
            </p>
            <h2 className="text-2xl font-bold">
              Welcome back{userEmail ? `, ${userEmail}` : ""}
            </h2>
            <p className="text-sm text-indigo-100">
              {loading
                ? "Loading upcoming events..."
                : `${events.length} upcoming event${events.length === 1 ? "" : "s"} ready to explore`}
            </p>
          </div>
          {onNavigateBookings && (
            <button
              type="button"
              onClick={onNavigateBookings}
              className="rounded-lg bg-white/15 px-4 py-2 text-sm font-medium text-white backdrop-blur-sm transition hover:bg-white/25"
            >
              View my bookings →
            </button>
          )}
        </div>
      </div>

      <form onSubmit={handleSearch} onReset={handleReset} className="card space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">Find upcoming events</h3>
          {query && (
            <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
              Filters active
            </span>
          )}
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {FILTERS.map(({ key, label, placeholder, type }) => (
            <div key={key}>
              <label htmlFor={`filter-${key}`} className="label mb-1">
                {label}
              </label>
              <input
                id={`filter-${key}`}
                className="input"
                name={key}
                type={type}
                min={type === "number" ? 0 : undefined}
                placeholder={placeholder}
              />
            </div>
          ))}
          <div className="flex items-end gap-2">
            <button type="submit" className="btn flex-1" disabled={loading}>
              Search
            </button>
            <button type="reset" className="btn-secondary">
              Clear
            </button>
          </div>
        </div>
      </form>

      {error && (
        <div role="alert" className="card border-rose-200 bg-rose-50 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
          {[1, 2, 3].map((n) => (
            <div key={n} className="card h-56 animate-pulse bg-slate-100" />
          ))}
        </div>
      ) : events.length === 0 ? (
        <div className="card py-12 text-center space-y-3">
          <p className="text-base font-medium text-slate-800">No upcoming events match your search.</p>
          <p className="text-sm text-slate-500">Try clearing filters or broadening your date and price range.</p>
          {query && (
            <button type="button" className="btn-secondary" onClick={() => setQuery("")}>
              Reset filters
            </button>
          )}
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((ev) => (
            <EventCard
              key={ev.id}
              event={ev}
              onRequestBook={(event, tickets) => setPendingBooking({ event, tickets })}
            />
          ))}
        </div>
      )}

      {pendingBooking && (
        <ConfirmModal
          title="Confirm booking"
          description="Please review your ticket details before confirming."
          confirmLabel="Confirm booking"
          busy={bookingBusy}
          onCancel={() => setPendingBooking(null)}
          onConfirm={confirmBooking}
        >
          <dl className="rounded-xl bg-slate-50 p-3.5 text-sm space-y-1.5 border border-slate-200">
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">Event</dt>
              <dd className="font-medium text-slate-900">{pendingBooking.event.name}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">Venue</dt>
              <dd className="text-slate-700">{pendingBooking.event.venue}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">Date & time</dt>
              <dd className="text-slate-700">{formatDateTime(pendingBooking.event.starts_at)}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">Tickets</dt>
              <dd className="font-medium text-slate-900">{pendingBooking.tickets}</dd>
            </div>
            <div className="flex justify-between gap-2 border-t border-slate-200 pt-2">
              <dt className="font-semibold text-slate-900">Total price</dt>
              <dd className="font-bold text-indigo-700">
                {pendingBooking.event.ticket_price === 0
                  ? "Free"
                  : formatPrice(
                      computeTotalPrice(pendingBooking.event.ticket_price, pendingBooking.tickets)
                    )}
              </dd>
            </div>
          </dl>
        </ConfirmModal>
      )}
    </section>
  );
}
