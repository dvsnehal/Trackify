import { describe, expect, it } from "vitest";
import { medicineList } from "./medicines";

const ev = (event_date: string, type: string, medicine: string | null, dose: string | null = null) => ({ event_date, type, medicine, dose });

describe("medicineList", () => {
  it("follows start, dose change and stop, by name regardless of case", () => {
    const list = medicineList([
      ev("2025-03-01", "dose_changed", "thyroxine", "75 mcg"),
      ev("2025-01-01", "medication_started", "Thyroxine", "50 mcg"),
      ev("2025-02-01", "supplement_started", "Vitamin D3", "60000 IU weekly"),
      ev("2025-04-01", "supplement_stopped", "vitamin d3"),
      ev("2025-05-01", "other", null),
    ]);
    expect(list).toEqual([
      { name: "Thyroxine", dose: "75 mcg", since: "2025-01-01", stopped: null },
      { name: "Vitamin D3", dose: "60000 IU weekly", since: "2025-02-01", stopped: "2025-04-01" },
    ]);
  });

  it("starts a new course after a stop", () => {
    const list = medicineList([
      ev("2025-01-01", "medication_started", "Metformin", "500 mg"),
      ev("2025-02-01", "medication_stopped", "Metformin"),
      ev("2025-06-01", "medication_started", "Metformin"),
    ]);
    expect(list).toEqual([{ name: "Metformin", dose: null, since: "2025-06-01", stopped: null }]);
  });
});
