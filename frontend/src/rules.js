const upcoming = (iso) => new Date(iso) > new Date();

export const canBook = (event) => event.seats > 0 && upcoming(event.starts_at);

export const canCancel = (booking) =>
  booking.status === "confirmed" && upcoming(booking.starts_at);

export function formatPrice(amount) {
  const value = Number(amount);
  if (!Number.isFinite(value) || value <= 0) return "Free";
  return `₹${value.toLocaleString("en-IN")}`;
}

export function computeTotalPrice(ticketPrice, tickets) {
  const qty = Number(tickets);
  if (!Number.isInteger(qty) || qty < 1) return 0;
  return Number(ticketPrice) * qty;
}

export function isValidBookingQty(qty, availableSeats) {
  const num = Number(qty);
  return Number.isInteger(num) && num >= 1 && num <= availableSeats;
}

export function formatDateTime(iso) {
  return new Date(iso).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export function summarizeEvents(events) {
  return events.reduce(
    (acc, ev) => {
      const isUpcoming = upcoming(ev.starts_at);
      acc.totalEvents += 1;
      if (isUpcoming) {
        acc.upcomingEvents += 1;
        if (ev.seats === 0) acc.soldOutUpcoming += 1;
      }
      acc.totalSeats += Number(ev.seats || 0);
      acc.totalBookings += Number(ev.booking_count || 0);
      return acc;
    },
    { totalEvents: 0, upcomingEvents: 0, totalSeats: 0, soldOutUpcoming: 0, totalBookings: 0 }
  );
}
