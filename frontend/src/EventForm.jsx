const FIELDS = [["code", "Event code"], ["name", "Name"], ["venue", "Venue"], ["category", "Category"],
  ["starts_at", "Date and time", "datetime-local"], ["ticket_price", "Price (₹)", "number"], ["seats", "Seats", "number"]];

const toLocal = (iso) => {
  const d = new Date(iso);
  return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

export default function EventForm({ event, onSave, onClose }) {
  function submit(e) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target));
    onSave({ ...data, starts_at: new Date(data.starts_at).toISOString(), ticket_price: Number(data.ticket_price), seats: Number(data.seats) });
  }
  return (
    <form onSubmit={submit} className="card grid gap-3 sm:grid-cols-2">
      {FIELDS.map(([key, label, type = "text"]) => (
        <label key={key} className="text-sm">{label}
          <input className="input" name={key} type={type} min={type === "number" ? 0 : undefined} required
            defaultValue={key === "starts_at" && event.id ? toLocal(event[key]) : event[key]} />
        </label>
      ))}
      <div className="flex items-end gap-3">
        <button className="btn">Save event</button>
        <button type="button" className="link" onClick={onClose}>Close</button>
      </div>
    </form>
  );
}
