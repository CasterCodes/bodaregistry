import { describe, expect, it } from "vitest";
import { errorKey, normalizeAppError } from "./ipc";

describe("normalizeAppError", () => {
  it("passes through the Rust { code, message } shape", () => {
    expect(
      normalizeAppError({ code: "NOT_FOUND", message: "rider missing" }),
    ).toEqual({
      code: "NOT_FOUND",
      message: "rider missing",
    });
  });

  it("maps Error instances to INTERNAL", () => {
    expect(normalizeAppError(new Error("boom"))).toEqual({
      code: "INTERNAL",
      message: "boom",
    });
  });

  it("maps unknown values to INTERNAL strings", () => {
    expect(normalizeAppError("nope")).toEqual({
      code: "INTERNAL",
      message: "nope",
    });
  });
});

describe("errorKey", () => {
  it("builds the i18n key from the error code", () => {
    expect(errorKey({ code: "CONFLICT", message: "duplicate" })).toBe(
      "errors.CONFLICT",
    );
  });
});
