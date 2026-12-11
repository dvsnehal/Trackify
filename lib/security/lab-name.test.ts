import { describe, expect, it } from "vitest";
import { cleanLabName } from "./redaction";

describe("cleanLabName (P0: no IDs or personal data in the lab name)", () => {
  it("keeps real lab names", () => {
    expect(cleanLabName("Meridian Diagnostics")).toBe("Meridian Diagnostics");
    expect(cleanLabName("  Dr. Lal PathLabs  ")).toBe("Dr. Lal PathLabs");
    expect(cleanLabName("SRL Diagnostics - Andheri (W)")).toBe("SRL Diagnostics - Andheri (W)");
  });
  it("drops header debris, file names and personal data", () => {
    expect(cleanLabName("c1f2b873-0d69[092614100782-[removed]-20 Years-Male]")).toBeNull();
    expect(cleanLabName("report_0926.pdf")).toBeNull();
    expect(cleanLabName("City Lab 9876543210")).toBeNull();
    expect(cleanLabName("Lab for Mrs. Sunita Rao")).toBeNull();
    expect(cleanLabName("lab@example.com")).toBeNull();
    expect(cleanLabName("x".repeat(81))).toBeNull();
    expect(cleanLabName("12")).toBeNull();
    expect(cleanLabName(null)).toBeNull();
  });
});
