import { expect, test } from "vitest";
import { canBook, canCancel } from "./rules";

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
