import { useCallback, useEffect, useState } from "react";
import { api } from "./api";
import { canBook } from "./rules";
import EventForm from "./EventForm";

const FILTERS = [["name", "Name"], ["venue", "Venue"], ["category", "Category"], ["date_from", "From", "date"],
  ["date_to", "To", "date"], ["min_price", "Min ₹", "number"], ["max_price", "Max ₹", "number"]];
const DAY_EDGE = { date_from: "T00:00:00", date_to: "T23:59:59" };

function EventCard({ event, isAdmin, run, onEdit }) {
  const [count, setCount] = useState(1);
  const [seats, setSeats] = useState(10);
  const path = `/events/${event.id}`;
  const open = canBook(event);
  return (
    <article className="card space-y-2">
      <span className="rounded-full bg-indigo-100 px-2 py-1 text-xs text-indigo-800">{event.category}</span>
      <h2 className="text-lg font-semibold">{event.name}</h2>
      <p className="text-sm text-slate-600">{event.venue} · {new Date(event.starts_at).toLocaleString()} · {event.code}</p>
      <p>₹{event.ticket_price} · {event.seats ? `${event.seats} seats left` : "Sold out"}</p>
      <div className="flex gap-2">
        <input aria-label="Tickets" className="input !w-20" type="number" min="1" max={event.seats} value={count} onChange={(e) => setCount(e.target.value)} />
        <button className="btn" disabled={!open} onClick={() => run(`${path}/book`, { method: "POST", body: { tickets: Number(count) } }, "Booked!")}>Book</button>
      </div>
      {isAdmin && (
        <div className="flex flex-wrap items-center gap-3 border-t pt-2">
          <button className="link" onClick={onEdit}>Edit</button>
          <button className="link !text-red-600" onClick={() => confirm("Delete this event?") && run(path, { method: "DELETE" }, "Deleted")}>Delete</button>
          <input aria-label="Seats to add" className="input !w-20" type="number" min="1" value={seats} onChange={(e) => setSeats(e.target.value)} />
          <button className="link" onClick={() => run(`${path}/add-seats`, { method: "POST", body: { seats: Number(seats) } }, "Seats added")}>Add seats</button>
        </div>
      )}
    </article>
  );
}

export default function Events({ isAdmin, notify }) {
  const [events, setEvents] = useState([]);
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState(null);

  const load = useCallback(() => api(`/events/search?${query}`).then(setEvents).catch((e) => notify(e.message)), [query, notify]);
  useEffect(() => { load(); }, [load]);

  async function run(path, options, message) {
    try {
      await api(path, options);
      notify(message);
      setEditing(null);
    } catch (e) { notify(e.message); }
    load();
  }
  function search(e) {
    e.preventDefault();
    const entries = [...new FormData(e.target)].filter(([, v]) => v)
      .map(([k, v]) => [k, DAY_EDGE[k] ? new Date(v + DAY_EDGE[k]).toISOString() : v]);
    setQuery(new URLSearchParams(entries).toString());
  }
  return (
    <section className="space-y-4">
      <form onSubmit={search} onReset={() => setQuery("")} className="card grid grid-cols-2 gap-2 md:grid-cols-4">
        {FILTERS.map(([key, label, type = "text"]) => (
          <label key={key} className="text-sm">{label}<input className="input" name={key} type={type} /></label>
        ))}
        <div className="flex items-end gap-3"><button className="btn">Search</button><button type="reset" className="link">Clear</button></div>
      </form>
      {isAdmin && <button className="btn" onClick={() => setEditing({})}>Add event</button>}
      {editing && <EventForm key={editing.id || "new"} event={editing} onClose={() => setEditing(null)}
        onSave={(body) => run(editing.id ? `/events/${editing.id}` : "/events", { method: editing.id ? "PUT" : "POST", body }, "Event saved")} />}
      {!events.length && <p>No upcoming events found.</p>}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {events.map((ev) => <EventCard key={ev.id} event={ev} isAdmin={isAdmin} run={run} onEdit={() => setEditing(ev)} />)}
      </div>
    </section>
  );
}
