import { useState } from "react";

const toLocal = (iso) => {
  const d = new Date(iso);
  return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

export default function EventForm({ event, onSave, onClose }) {
  const isEditing = Boolean(event?.id);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function submit(e) {
    e.preventDefault();
    if (submitting) return;
    setError("");

    const data = Object.fromEntries(new FormData(e.target));
    const code = String(data.code || "").trim();
    const name = String(data.name || "").trim();
    const venue = String(data.venue || "").trim();
    const category = String(data.category || "").trim();

    if (!code || !name || !venue || !category) {
      setError("Code, name, venue, and category cannot be blank.");
      return;
    }

    const parsedDate = new Date(data.starts_at);
    if (Number.isNaN(parsedDate.getTime())) {
      setError("Please select a valid event date and time.");
      return;
    }

    const payload = {
      code,
      name,
      venue,
      category,
      starts_at: parsedDate.toISOString(),
      ticket_price: Number(data.ticket_price),
    };
    if (!isEditing) {
      payload.seats = Number(data.seats);
    }

    setSubmitting(true);
    try {
      await onSave(payload);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={submit} className="card animate-fade-in space-y-4 border-indigo-200">
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            {isEditing ? `Edit event · ${event.code}` : "Create new event"}
          </h3>
          <p className="text-xs text-slate-500">
            {isEditing
              ? "Seat count stays preserved during edits so live customer bookings are never overwritten."
              : "All fields are required. Event codes must be unique."}
          </p>
        </div>
        <button type="button" className="btn-secondary px-3 py-1.5 text-xs" onClick={onClose}>
          Close
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <label htmlFor="ev-code" className="label mb-1">Event code</label>
          <input id="ev-code" className="input" name="code" defaultValue={event?.code || ""} placeholder="CONF26" required disabled={submitting} />
        </div>
        <div>
          <label htmlFor="ev-name" className="label mb-1">Event name</label>
          <input id="ev-name" className="input" name="name" defaultValue={event?.name || ""} placeholder="Craftsmanship Summit" required disabled={submitting} />
        </div>
        <div>
          <label htmlFor="ev-venue" className="label mb-1">Venue</label>
          <input id="ev-venue" className="input" name="venue" defaultValue={event?.venue || ""} placeholder="Bengaluru Convention Hall" required disabled={submitting} />
        </div>
        <div>
          <label htmlFor="ev-category" className="label mb-1">Category</label>
          <input id="ev-category" className="input" name="category" defaultValue={event?.category || ""} placeholder="Tech" required disabled={submitting} />
        </div>
        <div>
          <label htmlFor="ev-starts" className="label mb-1">Date & time</label>
          <input
            id="ev-starts"
            className="input"
            name="starts_at"
            type="datetime-local"
            defaultValue={isEditing ? toLocal(event.starts_at) : ""}
            required
            disabled={submitting}
          />
        </div>
        <div>
          <label htmlFor="ev-price" className="label mb-1">Ticket price (₹)</label>
          <input
            id="ev-price"
            className="input"
            name="ticket_price"
            type="number"
            min="0"
            step="1"
            defaultValue={event?.ticket_price ?? 500}
            required
            disabled={submitting}
          />
        </div>
        {!isEditing && (
          <div>
            <label htmlFor="ev-seats" className="label mb-1">Initial seats</label>
            <input
              id="ev-seats"
              className="input"
              name="seats"
              type="number"
              min="0"
              step="1"
              defaultValue={50}
              required
              disabled={submitting}
            />
          </div>
        )}
      </div>

      {isEditing && (
        <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600 border border-slate-200">
          Current available seats: <strong className="text-slate-900">{event.seats}</strong>. Use the{" "}
          <strong>Add seats</strong> control in the table to add capacity safely.
        </p>
      )}

      {error && (
        <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="flex justify-end gap-2">
        <button type="button" className="btn-secondary" onClick={onClose} disabled={submitting}>
          Cancel
        </button>
        <button type="submit" className="btn" disabled={submitting}>
          {submitting ? "Saving..." : isEditing ? "Save changes" : "Create event"}
        </button>
      </div>
    </form>
  );
}
