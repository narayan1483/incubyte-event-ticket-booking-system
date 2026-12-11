import { useCallback, useEffect, useState } from "react";
import { api } from "./api";
import { canCancel } from "./rules";

export default function Bookings({ notify }) {
  const [items, setItems] = useState([]);
  const load = useCallback(() => api("/bookings/me").then(setItems).catch((e) => notify(e.message)), [notify]);
  useEffect(() => { load(); }, [load]);

  async function cancel(id) {
    try {
      await api(`/bookings/${id}/cancel`, { method: "POST" });
      notify("Booking cancelled");
    } catch (e) { notify(e.message); }
    load();
  }
  return (
    <section className="space-y-3">
      {!items.length && <p>You have no bookings yet.</p>}
      {items.map((b) => (
        <article key={b.id} className="card flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold">{b.event_name}</h2>
            <p className="text-sm text-slate-600">{b.tickets} ticket(s) · ₹{b.total_price} · {b.status} · booked {new Date(b.booked_at).toLocaleString()}</p>
          </div>
          {canCancel(b) && <button className="btn" onClick={() => cancel(b.id)}>Cancel</button>}
        </article>
      ))}
    </section>
  );
}
