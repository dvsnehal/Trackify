import { expect, test, type Page } from "@playwright/test";
import { admin, deleteUser, expectAccessible, expectNoSidewaysScroll, freshEmail, signIn } from "./helpers";

let email: string;
test.beforeAll(async () => { email = await freshEmail("upload"); });
test.afterAll(async () => { await deleteUser(email); });

async function onboard(page: Page) {
  await signIn(page, email);
  await page.getByLabel(/I understand and agree/).check();
  await page.getByRole("button", { name: "Agree and continue" }).click();
  await page.getByLabel("Name").fill("Kamala Iyer");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { name: "Kamala Iyer" })).toBeVisible();
}

async function choose(page: Page, file: string | { name: string; mimeType: string; buffer: Buffer }) {
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Choose a PDF" }).click();
  await (await chooser).setFiles(file);
}

test("upload a report, correct a value, confirm it; drafts stay out of confirmed data", async ({ page }) => {
  await onboard(page);
  await page.getByRole("link", { name: "Add report" }).click();
  await expectAccessible(page);

  // friendly errors
  await choose(page, { name: "photo.jpg", mimeType: "image/jpeg", buffer: Buffer.from("not a pdf") });
  await expect(page.getByText("That file isn't a PDF")).toBeVisible();
  await choose(page, { name: "fake.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.7 broken") });
  await expect(page.getByText("We couldn't open that PDF")).toBeVisible();

  await choose(page, "fixtures/synthetic/S10.pdf");
  await expect(page.getByRole("heading", { name: "Do these match your report?" })).toBeVisible({ timeout: 30_000 });
  await expectNoSidewaysScroll(page);
  await expectAccessible(page);

  // S10 has two test names the dictionary does not know: they are pinned at the top with a reason
  await expect(page.getByRole("heading", { name: /Please check these first/ })).toBeVisible();
  await expect(page.getByText("We don't recognise this test name yet").first()).toBeVisible();
  await expect(page.getByLabel("Lab")).toHaveValue("Harbourline Clinical Laboratory");
  await expect(page.getByLabel("Date on the report")).toHaveValue("2026-10-05"); // collection date preferred
  await expect(page.getByRole("link", { name: "View original PDF" })).toHaveAttribute("href", /token=/);

  // nothing is in confirmed data while the report is a draft
  const userId = (await admin.auth.admin.listUsers({ perPage: 1000 })).data.users.find((u) => u.email === email)!.id;
  const { data: org } = await admin.from("organizations").select("id").eq("created_by", userId).single();
  const { data: profile } = await admin.from("profiles").select("id").eq("org_id", org!.id).single();
  expect((await admin.from("confirmed_results").select("id").eq("profile_id", profile!.id)).data).toHaveLength(0);
  expect((await admin.from("test_results").select("id").eq("profile_id", profile!.id)).data!.length).toBeGreaterThanOrEqual(8);

  // edit a value: the original AI value is kept for audit
  await page.getByLabel("Value for Haemoglobin").fill("12.3");
  // delete one unknown row, tick the other as checked
  await page.getByRole("button", { name: "Delete Serum Copper" }).click();
  await expect(page.getByRole("button", { name: "Delete Serum Copper" })).toHaveCount(0);
  await expect(page.getByLabel("Value for Haemoglobin")).toHaveValue("12.3"); // nothing typed was lost
  await page.getByLabel("I checked this against the report").check();
  await page.getByRole("button", { name: "These values are correct — Save" }).click();

  await expect(page.getByText("Saved. These values now appear")).toBeVisible();
  const confirmed = (await admin.from("confirmed_results").select("original_name, value_raw, edited_by_user, original_ai_value, status").eq("profile_id", profile!.id)).data!;
  expect(confirmed).toHaveLength(7);
  expect(confirmed.find((r) => r.original_name === "Hb")).toMatchObject({ value_raw: "12.3", edited_by_user: true, original_ai_value: "12.1" });
  const actions = (await admin.from("audit_log").select("action").eq("org_id", org!.id)).data!.map((a) => a.action);
  expect(actions).toEqual(expect.arrayContaining(["report_uploaded", "value_edited", "report_confirmed"]));

  // the same PDF again is recognised
  await page.getByRole("link", { name: "Add report" }).click();
  await choose(page, "fixtures/synthetic/S10.pdf");
  await expect(page.getByText("You've already added this report")).toBeVisible();

  // a scanned PDF stops kindly and offers manual entry
  await choose(page, "fixtures/synthetic/S13.pdf");
  await expect(page.getByRole("heading", { name: "Type in the values" })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText("looks like a photo or scan")).toBeVisible();
  await page.getByLabel("Date on the report").fill("2026-04-02");
  await page.getByRole("button", { name: "These values are correct — Save" }).click();
  await expect(page.getByText("There are no results to save yet")).toBeVisible();
  await page.getByLabel("Test name, as printed").fill("Haemoglobin");
  await page.getByLabel("Value", { exact: true }).fill("12.0");
  await page.getByLabel("Unit", { exact: true }).fill("g/dL");
  await page.getByRole("button", { name: "Add this test" }).click();
  await expect(page.getByLabel("Value for Haemoglobin")).toHaveValue("12.0");
  await page.getByRole("button", { name: "These values are correct — Save" }).click();
  await expect(page.getByText("Saved. These values now appear")).toBeVisible();
});

test("a PDF shared from another app (Android share target) lands on the Confirm screen", async ({ page }) => {
  await signIn(page, email);
  await expect(page.getByRole("heading", { name: "Kamala Iyer" })).toBeVisible();
  const { readFileSync } = await import("node:fs");
  const res = await page.request.post("/share-target", {
    multipart: { file: { name: "report.pdf", mimeType: "application/pdf", buffer: readFileSync("fixtures/synthetic/S01.pdf") } },
  });
  expect(res.url()).toMatch(/\/share\/[0-9a-f-]{36}$/);
  await page.goto(res.url());
  await expect(page.getByRole("heading", { name: "Do these match your report?" })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByLabel("Value for TSH (Thyroid Stimulating Hormone)")).toHaveValue("7.90");

  const bad = await page.request.post("/share-target", { multipart: { file: { name: "x.pdf", mimeType: "application/pdf", buffer: Buffer.from("hello") } } });
  await page.goto(bad.url());
  await expect(page.getByText("That file isn't a PDF")).toBeVisible();
});
