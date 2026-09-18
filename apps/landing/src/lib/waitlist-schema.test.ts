import { describe, expect, it } from "vitest";
import { waitlistSchema } from "./waitlist-schema";

describe("waitlistSchema", () => {
  it("accepts a valid host signup", () => {
    const result = waitlistSchema.safeParse({
      name: "سارة",
      phone: "0512345678",
      city: "المدينة المنورة",
      units: "3",
      role: "host",
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.units).toBe(3);
      expect(result.data.role).toBe("host");
    }
  });

  it("accepts an international-format Saudi mobile number", () => {
    const result = waitlistSchema.safeParse({
      name: "Ahmed",
      phone: "+966512345678",
      city: "Al Madinah",
      units: 1,
      role: "partner",
    });

    expect(result.success).toBe(true);
  });

  it("rejects a non-Saudi phone number", () => {
    const result = waitlistSchema.safeParse({
      name: "Test",
      phone: "+15551234567",
      city: "Anywhere",
      units: 1,
      role: "host",
    });

    expect(result.success).toBe(false);
  });

  it("rejects an invalid role", () => {
    const result = waitlistSchema.safeParse({
      name: "Test",
      phone: "0512345678",
      city: "المدينة المنورة",
      units: 1,
      role: "guest",
    });

    expect(result.success).toBe(false);
  });

  it("rejects zero or negative unit counts", () => {
    const result = waitlistSchema.safeParse({
      name: "Test",
      phone: "0512345678",
      city: "المدينة المنورة",
      units: 0,
      role: "host",
    });

    expect(result.success).toBe(false);
  });
});
