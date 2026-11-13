import { describe, expect, it } from "vitest";
import { errorCode, redactFields } from "./log";

describe("log redaction", () => {
  it("drops every field that is not whitelisted", () =>
    expect(redactFields({ report_id: "r1", value: "13.5", patient_name: "X", raw_text: "Hb 13.5", status: "ok" })).toEqual({
      report_id: "r1", status: "ok",
    }));
  it("never logs an error message", () => {
    expect(errorCode(new Error("Hb 13.5 is invalid"))).toBe("Error");
    expect(errorCode({ code: "23505", message: "secret" })).toBe("23505");
    expect(errorCode({ code: "has spaces and a value 13.5" })).toBe("Object");
  });
});
