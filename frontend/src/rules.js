const upcoming = (iso) => new Date(iso) > new Date();
export const canBook = (event) => event.seats > 0 && upcoming(event.starts_at);
export const canCancel = (booking) => booking.status === "confirmed" && upcoming(booking.starts_at);
