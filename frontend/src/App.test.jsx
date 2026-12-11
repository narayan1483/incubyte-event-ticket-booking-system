import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import Auth from "./Auth";
import Events from "./Events";
import Bookings from "./Bookings";
import AdminDashboard from "./AdminDashboard";
import App from "./App";

const futureIso = new Date(Date.now() + 86400000 * 3).toISOString();

function mockFetch(routes) {
  globalThis.fetch = vi.fn(async (url, opts = {}) => {
    const method = (opts.method || "GET").toUpperCase();
    const key = `${method} ${url}`;
    const handler = routes[key] || Object.entries(routes).find(([k]) => url.startsWith(k.replace(/^(GET|POST|PUT|DELETE) /, "")) && k.startsWith(method))?.[1];
    if (!handler) {
      return { ok: false, status: 404, json: async () => ({ detail: `Unmocked ${key}` }) };
    }
    const result = typeof handler === "function" ? handler(opts) : handler;
    return {
      ok: (result.status || 200) < 400,
      status: result.status || 200,
      json: async () => result.body ?? result,
    };
  });
}

describe("EventSphere frontend components", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  test("Auth toggles password visibility and validates registration confirmation", async () => {
    const onLogin = vi.fn();
    render(<Auth onLogin={onLogin} />);

    expect(screen.getByText("EventSphere")).toBeInTheDocument();
    const passwordInput = screen.getByLabelText(/^Password/i);
    expect(passwordInput).toHaveAttribute("type", "password");

    fireEvent.click(screen.getByRole("button", { name: /show password/i }));
    expect(passwordInput).toHaveAttribute("type", "text");

    fireEvent.click(screen.getByRole("tab", { name: /create account/i }));
    fireEvent.change(screen.getByLabelText(/email/i), { target: { value: "demo@example.com" } });
    fireEvent.change(screen.getByLabelText(/^Password/i), { target: { value: "secret123" } });
    fireEvent.change(screen.getByLabelText(/confirm password/i), { target: { value: "mismatch123" } });
    fireEvent.click(screen.getByRole("button", { name: /create account$/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/passwords do not match/i);
    expect(onLogin).not.toHaveBeenCalled();
  });

  test("Customer Events shows price preview and confirmation modal before booking", async () => {
    const notify = vi.fn();
    const bookSpy = vi.fn(() => ({ status: 201, body: { id: 10 } }));
    mockFetch({
      "GET /api/events/search?": [
        {
          id: 1,
          code: "ROCK1",
          name: "Indie Rock Fest",
          venue: "Bengaluru Dome",
          category: "Music",
          starts_at: futureIso,
          ticket_price: 500,
          seats: 6,
          booking_count: 1,
        },
      ],
      "POST /api/events/1/book": bookSpy,
    });

    render(<Events userEmail="user@example.com" notify={notify} />);

    expect(await screen.findByText("Indie Rock Fest")).toBeInTheDocument();
    expect(screen.getByText(/Welcome back/i)).toBeInTheDocument();

    const qtyInput = screen.getByLabelText(/tickets for indie rock fest/i);
    fireEvent.change(qtyInput, { target: { value: "3" } });
    expect(screen.getByText(/₹1,500/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /book tickets/i }));
    expect(screen.getByRole("dialog")).toHaveTextContent(/confirm booking/i);
    expect(bookSpy).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: /confirm booking/i }));
    await waitFor(() => expect(bookSpy).toHaveBeenCalledTimes(1));
    expect(notify).toHaveBeenCalledWith(expect.objectContaining({ type: "success" }));
  });

  test("Bookings requires confirmation dialog before cancelling", async () => {
    const notify = vi.fn();
    const cancelSpy = vi.fn(() => ({ status: 200, body: { id: 5, status: "cancelled" } }));
    mockFetch({
      "GET /api/bookings/me": [
        {
          id: 5,
          event_name: "Tech Summit",
          event_code: "TECH1",
          event_venue: "Hyderabad Hall",
          event_category: "Conference",
          starts_at: futureIso,
          tickets: 2,
          total_price: 2000,
          booked_at: new Date().toISOString(),
          status: "confirmed",
        },
      ],
      "POST /api/bookings/5/cancel": cancelSpy,
    });

    render(<Bookings notify={notify} />);
    expect(await screen.findByText("Tech Summit")).toBeInTheDocument();
    expect(screen.getByText(/₹2,000/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /cancel booking/i }));
    expect(screen.getByRole("dialog")).toHaveTextContent(/cancel this booking/i);
    expect(cancelSpy).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: /confirm cancellation/i }));
    await waitFor(() => expect(cancelSpy).toHaveBeenCalledTimes(1));
  });

  test("AdminDashboard displays real summaries and blocks delete when event has bookings", async () => {
    const notify = vi.fn();
    mockFetch({
      "GET /api/events?include_past=true": [
        {
          id: 1,
          code: "EV1",
          name: "Booked Event",
          venue: "Delhi",
          category: "Tech",
          starts_at: futureIso,
          ticket_price: 400,
          seats: 5,
          booking_count: 2,
        },
        {
          id: 2,
          code: "EV2",
          name: "Unused Event",
          venue: "Pune",
          category: "Art",
          starts_at: futureIso,
          ticket_price: 300,
          seats: 0,
          booking_count: 0,
        },
      ],
    });

    render(<AdminDashboard notify={notify} />);
    expect(await screen.findByText("Booked Event")).toBeInTheDocument();
    expect(screen.getByText("Unused Event")).toBeInTheDocument();

    const deleteButtons = screen.getAllByRole("button", { name: /delete/i });
    expect(deleteButtons[0]).toBeDisabled();
    expect(deleteButtons[1]).toBeEnabled();
  });

  test("App shows Admin tab only for admin users", async () => {
    sessionStorage.setItem("token", "t");
    sessionStorage.setItem("admin", "false");
    sessionStorage.setItem("email", "cust@example.com");
    mockFetch({ "GET /api/events/search?": [] });

    render(<App />);
    expect(await screen.findByText(/EventSphere/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /admin dashboard/i })).not.toBeInTheDocument();
  });

  test("App renders Admin Dashboard tab for admin users", async () => {
    sessionStorage.setItem("token", "t");
    sessionStorage.setItem("admin", "true");
    sessionStorage.setItem("email", "admin@example.com");
    mockFetch({
      "GET /api/events/search?": [],
      "GET /api/events?include_past=true": [],
    });

    render(<App />);
    const adminTab = await screen.findByRole("button", { name: /admin dashboard/i });
    fireEvent.click(adminTab);
    expect(await screen.findByText(/Admin Event Management/i)).toBeInTheDocument();
  });

  test("Events displays clear validation error for inverted price or date search ranges", async () => {
    const fetchSpy = vi.fn(async () => ({ ok: true, status: 200, json: async () => [] }));
    globalThis.fetch = fetchSpy;

    render(<Events userEmail="user@example.com" notify={vi.fn()} />);
    await screen.findByText(/No upcoming events/i);
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    fireEvent.change(screen.getByLabelText(/min price/i), { target: { value: "1000" } });
    fireEvent.change(screen.getByLabelText(/max price/i), { target: { value: "500" } });
    fireEvent.click(screen.getByRole("button", { name: /^search$/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/min price cannot exceed max price/i);
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    fireEvent.change(screen.getByLabelText(/min price/i), { target: { value: "" } });
    fireEvent.change(screen.getByLabelText(/max price/i), { target: { value: "" } });
    fireEvent.change(screen.getByLabelText(/from date/i), { target: { value: "2026-12-20" } });
    fireEvent.change(screen.getByLabelText(/to date/i), { target: { value: "2026-12-10" } });
    fireEvent.click(screen.getByRole("button", { name: /^search$/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/from date cannot be after to date/i);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  test("Bookings renders All, Confirmed, and Cancelled filter controls backed by API", async () => {
    const confirmedBooking = {
      id: 1,
      event_name: "Summit 2026",
      event_code: "CONF1",
      event_venue: "Pune",
      event_category: "Tech",
      starts_at: futureIso,
      tickets: 1,
      total_price: 500,
      booked_at: new Date().toISOString(),
      status: "confirmed",
    };
    const cancelledBooking = {
      ...confirmedBooking,
      id: 2,
      event_name: "Jazz Night",
      event_code: "JAZZ1",
      status: "cancelled",
    };

    mockFetch({
      "GET /api/bookings/me?status=confirmed": [confirmedBooking],
      "GET /api/bookings/me?status=cancelled": [cancelledBooking],
      "GET /api/bookings/me": [confirmedBooking, cancelledBooking],
    });

    render(<Bookings notify={vi.fn()} />);
    expect(await screen.findByText("Summit 2026")).toBeInTheDocument();
    expect(screen.getByText("Jazz Night")).toBeInTheDocument();

    const confirmedBtn = screen.getByRole("button", { name: /^confirmed$/i });
    fireEvent.click(confirmedBtn);
    expect(confirmedBtn).toHaveAttribute("aria-pressed", "true");
    await waitFor(() => expect(screen.queryByText("Jazz Night")).not.toBeInTheDocument());
    expect(screen.getByText("Summit 2026")).toBeInTheDocument();

    const cancelledBtn = screen.getByRole("button", { name: /^cancelled$/i });
    fireEvent.click(cancelledBtn);
    expect(cancelledBtn).toHaveAttribute("aria-pressed", "true");
    expect(await screen.findByText("Jazz Night")).toBeInTheDocument();
    expect(screen.queryByText("Summit 2026")).not.toBeInTheDocument();
  });

  test("AdminDashboard filters events by All, Upcoming, and Past while keeping summaries", async () => {
    const pastIso = new Date(Date.now() - 86400000 * 2).toISOString();
    mockFetch({
      "GET /api/events?include_past=true": [
        {
          id: 1,
          code: "UP1",
          name: "Future Gala",
          venue: "Delhi",
          category: "Music",
          starts_at: futureIso,
          ticket_price: 500,
          seats: 12,
          booking_count: 1,
        },
        {
          id: 2,
          code: "PAST1",
          name: "Archive Meetup",
          venue: "Mumbai",
          category: "Tech",
          starts_at: pastIso,
          ticket_price: 0,
          seats: 5,
          booking_count: 0,
        },
      ],
    });

    render(<AdminDashboard notify={vi.fn()} />);
    expect(await screen.findByText("Future Gala")).toBeInTheDocument();
    expect(screen.getByText("Archive Meetup")).toBeInTheDocument();

    const upcomingBtn = screen.getByRole("button", { name: /^upcoming$/i });
    fireEvent.click(upcomingBtn);
    expect(upcomingBtn).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("Future Gala")).toBeInTheDocument();
    expect(screen.queryByText("Archive Meetup")).not.toBeInTheDocument();

    const pastBtn = screen.getByRole("button", { name: /^past$/i });
    fireEvent.click(pastBtn);
    expect(pastBtn).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("Archive Meetup")).toBeInTheDocument();
    expect(screen.queryByText("Future Gala")).not.toBeInTheDocument();

    const allBtn = screen.getByRole("button", { name: /^all$/i });
    fireEvent.click(allBtn);
    expect(screen.getByText("Future Gala")).toBeInTheDocument();
    expect(screen.getByText("Archive Meetup")).toBeInTheDocument();
  });
});
