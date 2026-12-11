import { expect, test } from "vitest";
import {
  canBook,
  canCancel,
  computeTotalPrice,
  formatPrice,
  getSeatStatus,
  isValidBookingQty,
  summarizeEvents,
} from "./rules";

const future = new Date(Date.now() + 86400000).toISOString();
const past = new Date(Date.now() - 86400000).toISOString();

test("booking is blocked when sold out or started", () => {
  expect(canBook({ seats: 1, starts_at: future })).toBe(true);
  expect(canBook({ seats: 0, starts_at: future })).toBe(false);
  expect(canBook({ seats: 1, starts_at: past })).toBe(false);
});

test("only confirmed bookings of upcoming events can be cancelled", () => {
  expect(canCancel({ status: "confirmed", starts_at: future })).toBe(true);
  expect(canCancel({ status: "cancelled", starts_at: future })).toBe(false);
  expect(canCancel({ status: "confirmed", starts_at: past })).toBe(false);
});

test("price formatting and booking total preview calculations", () => {
  expect(formatPrice(0)).toBe("Free");
  expect(formatPrice(1250)).toBe("₹1,250");
  expect(formatPrice(-50)).toBe("Invalid price");
  expect(computeTotalPrice(500, 3)).toBe(1500);
  expect(computeTotalPrice(-500, 3)).toBe(0);
  expect(computeTotalPrice(500, 0)).toBe(0);
  expect(computeTotalPrice(500, "2.5")).toBe(0);
});

test("validates whole positive booking quantities within available seats", () => {
  expect(isValidBookingQty(1, 5)).toBe(true);
  expect(isValidBookingQty(5, 5)).toBe(true);
  expect(isValidBookingQty(0, 5)).toBe(false);
  expect(isValidBookingQty(-1, 5)).toBe(false);
  expect(isValidBookingQty(1.5, 5)).toBe(false);
  expect(isValidBookingQty(6, 5)).toBe(false);
  expect(isValidBookingQty(1, 0)).toBe(false);
});

test("derives seat availability status for upcoming, low, sold-out, and past events", () => {
  expect(getSeatStatus({ seats: 10, starts_at: future })).toEqual({
    label: "10 seats available",
    tone: "available",
  });
  expect(getSeatStatus({ seats: 3, starts_at: future })).toEqual({
    label: "Only 3 left",
    tone: "low",
  });
  expect(getSeatStatus({ seats: 0, starts_at: future })).toEqual({
    label: "Sold out",
    tone: "soldout",
  });
  expect(getSeatStatus({ seats: 10, starts_at: past })).toEqual({
    label: "Event started",
    tone: "expired",
  });
});

test("summarizes admin event metrics accurately", () => {
  const summary = summarizeEvents([
    { seats: 10, starts_at: future, booking_count: 2 },
    { seats: 0, starts_at: future, booking_count: 5 },
    { seats: 4, starts_at: past, booking_count: 1 },
  ]);
  expect(summary).toEqual({
    totalEvents: 3,
    upcomingEvents: 2,
    totalSeats: 14,
    soldOutUpcoming: 1,
    totalBookings: 8,
  });
});
