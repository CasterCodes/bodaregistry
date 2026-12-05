import { describe, expect, it } from "vitest";
import en from "./locales/en";
import sw from "./locales/sw";

function flattenKeys(value: Record<string, unknown>, prefix = ""): string[] {
  return Object.entries(value).flatMap(([key, child]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof child === "string") return [path];
    return flattenKeys(child as Record<string, unknown>, path);
  });
}

describe("i18n resources", () => {
  it("English and Kiswahili define the same keys", () => {
    expect(flattenKeys(sw).sort()).toEqual(flattenKeys(en).sort());
  });
});
