import { expect, test, type Page } from "@playwright/test";
import { admin, deleteUser, expectAccessible, expectNoSidewaysScroll, freshEmail, signIn } from "./helpers";

// The full journey from BUILD_PROMPT §11, at a 360 px mobile viewport:
// sign-up/consent -> profile -> upload -> confirm -> trend -> event -> marker -> doctor sheet -> export -> delete profile.
let email: string;
let carer: string;
test.beforeAll(async () => { email = await freshEmail("journey"); carer = `carer-${Date.now()}@example.test`; });
test.afterAll(async () => { await deleteUser(email); await deleteUser(carer); });

async function addReport(page: Page, fixture: string) {
  await page.getByRole("link", { name: "Add report" }).click();
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Choose a PDF" }).click();
  await (await chooser).setFiles(`fixtures/synthetic/${fixture}.pdf`);
  await expect(page.getByRole("heading", { name: "Do these match your report?" })).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: "These values are correct — Save" }).click();
  await expect(page.getByText("Saved. These values now appear")).toBeVisible();
}

test("full journey", async ({ page, browser }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));

  await signIn(page, email);
  await page.getByLabel(/I understand and agree/).check();
  await page.getByRole("button", { name: "Agree and continue" }).click();
  await page.getByLabel("Name").fill("Kamala Iyer");
  await page.getByLabel("Date of birth (optional)").fill("1968-02-11");
  await page.getByRole("button", { name: "Continue" }).click();

  // M7: a read-only example space until the first confirmed report
  await page.getByRole("link", { name: "See an example with made-up values" }).click();
  await expect(page.getByRole("heading", { name: "Meena (example)" })).toBeVisible();
  await expect(page.getByText(/Example only: made-up values/)).toBeVisible();
  await expect(page.getByText("Vitamin D (25-Hydroxy)").first()).toBeVisible();
  await expectAccessible(page);
  await expectNoSidewaysScroll(page);
  await page.getByRole("link", { name: "Back to your own space" }).click();

  for (const f of ["S01", "S03", "S05"]) await addReport(page, f);
  await page.goto("/example"); // gone after the first confirmed report
  await expect(page).not.toHaveURL(/\/example/);
  await page.goBack();

  // Today: what needs you, the latest report in words, the biggest changes
  await expect(page.getByRole("heading", { name: /Needs you/ })).toBeVisible();
  await expect(page.getByText("Your latest report, in words")).toBeVisible();
  await expect(page.getByText("Generated from your confirmed values")).toBeVisible();
  await expect(page.getByText(/Vitamin D \(25-Hydroxy\) went up from 18.4 to 26.3 ng\/mL since 18 Nov 2025/)).toBeVisible(); // template summary from deterministic facts
  await expectAccessible(page);
  await expectNoSidewaysScroll(page);

  // M4: after a save, "Did the doctor say when to recheck?" -- a date someone set, never one we suggest
  await expect(page.getByRole("heading", { name: "Did the doctor say when to recheck?" })).toBeVisible();
  const inAWeek = new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10);
  await page.getByLabel("Recheck date").fill(inAWeek);
  await page.getByLabel("Which tests, if they said (optional)").fill("Thyroid");
  await page.getByRole("button", { name: "Save recheck date" }).click();
  await expect(page.getByText(/Saved\. It will show on Today/)).toBeVisible();
  await expect(page.getByText(/Recheck planned for/)).toBeVisible();
  await expect(page.getByText("set by the doctor · Thyroid").first()).toBeVisible();

  // Results: a trend card per test, sorted by change, with the report's own range in words not just colour
  await page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name: "Results" }).click();
  await expect(page.getByRole("link", { name: "By panel" })).toHaveAttribute("aria-current", "true");
  await expect(page.getByText(/(Above|Below) the report’s range/).first()).toBeVisible();
  await expect(page.getByText(/since first result/).first()).toBeVisible();
  await page.getByRole("link", { name: "A–Z" }).click();
  await expect(page.getByRole("link", { name: "A–Z" })).toHaveAttribute("aria-current", "true");
  await expectAccessible(page);
  await expectNoSidewaysScroll(page);

  // trend page
  await page.getByRole("link", { name: /TSH \(Thyroid Stimulating Hormone\)/ }).first().click();
  await expect(page.getByRole("heading", { name: "TSH (Thyroid Stimulating Hormone)" })).toBeVisible();
  await expect(page.getByRole("img", { name: /Line chart of TSH/ })).toBeVisible();
  await expect(page.getByText("It is within the range printed on your report (0.35–4.94).")).toBeVisible();
  await expect(page.getByRole("row", { name: /04 Mar 2025.*7.9.*Above range/ })).toBeVisible(); // table alternative to the chart
  await expectAccessible(page);
  await expectNoSidewaysScroll(page);

  // add a treatment note, then see its marker on the chart
  await page.getByRole("link", { name: "Add a note to the timeline" }).click();
  await page.getByLabel("Date").first().fill("2025-08-12");
  await page.getByLabel("Medicine or supplement (if any)").first().fill("Thyroxine");
  await page.getByLabel("Dose (optional)").first().fill("75 mcg");
  await page.getByLabel("Short note (shown on charts)").first().fill("Dose changed");
  await page.getByRole("button", { name: "Add to timeline" }).click();
  await expect(page.getByText("Added to the timeline.")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Medicines and supplements" })).toBeVisible();
  await expect(page.getByText("Thyroxine · 75 mcg")).toBeVisible();
  await expect(page.getByRole("link", { name: /Lab report/ })).toHaveCount(3);
  await expectAccessible(page);
  await page.getByRole("link", { name: "Trends", exact: true }).click();
  await page.getByRole("link", { name: /TSH \(Thyroid Stimulating Hormone\)/ }).first().click();
  await expect(page.locator("svg.recharts-surface").getByText("Dose changed")).toBeVisible();
  await expect(page.getByText("Dose changed").first()).toBeVisible();

  // doctor sheet: fixed questions, disclaimer, fits one A4 page
  await page.getByRole("link", { name: /results$/ }).click();
  await expect(page.getByRole("link", { name: "Changed most" })).toBeVisible(); // back on the dashboard
  await page.getByRole("link", { name: "Doctor sheet" }).click();
  await page.getByLabel("From", { exact: true }).fill("2025-01-01");
  await page.getByRole("button", { name: "Update the sheet" }).click();
  await expect(page.getByText("When should I repeat these tests?")).toBeVisible();
  await expect(page.locator("#sheet").getByText("It is not medical advice")).toBeVisible();
  await expect(page.locator("#sheet").getByText("Dose changed")).toBeVisible();
  await expect(page.locator("#sheet").getByText("Thyroxine")).toBeVisible();
  await expectAccessible(page);
  await page.emulateMedia({ media: "print" });
  const pdf = await page.pdf({ format: "A4" });
  expect((pdf.toString("latin1").match(/\/Type\s*\/Page[^s]/g) ?? []).length).toBe(1);
  await page.emulateMedia({ media: "screen" });

  // expiring doctor link: a read-only snapshot a signed-out doctor can open, until it is stopped
  await page.getByRole("button", { name: "Create a link for the doctor" }).click();
  const doctorLink = await page.getByTestId("doctor-link").innerText();
  const doctor = await (await browser.newContext({ viewport: { width: 360, height: 780 } })).newPage();
  await doctor.goto(doctorLink);
  await expect(doctor.locator("#sheet").getByText("Kamala Iyer")).toBeVisible();
  await expect(doctor.locator("#sheet").getByText("Dose changed")).toBeVisible();
  await expectAccessible(doctor);
  await page.reload();
  await page.getByRole("button", { name: "Stop this link" }).click();
  await expect(page.getByRole("button", { name: "Stop this link" })).toHaveCount(0);
  await doctor.reload();
  await expect(doctor.getByRole("heading", { name: "This link has stopped working" })).toBeVisible();
  await doctor.close();

  // caregiver: invited by link, sees the data, cannot delete a person
  await page.getByRole("link", { name: /results$/ }).click();
  await page.getByRole("link", { name: "Settings" }).click();
  await page.getByLabel("Their email address").fill(carer);
  await page.getByRole("button", { name: "Create invitation link" }).click();
  const link = await page.getByTestId("invite-link").innerText();
  const other = await (await browser.newContext({ viewport: { width: 360, height: 780 } })).newPage();
  await signIn(other, carer); // not on the allow-list: allowed in only because of the pending invite
  await other.getByLabel(/I understand and agree/).check();
  await other.getByRole("button", { name: "Agree and continue" }).click();
  await other.goto(link);
  await other.getByRole("button", { name: "Accept invitation" }).click();
  await expect(other.getByRole("heading", { name: "Kamala Iyer" })).toBeVisible();
  await other.getByRole("link", { name: "Settings" }).click();
  await expect(other.getByText("shared with you")).toBeVisible();
  await expect(other.getByText("Delete this person")).toHaveCount(0);
  await other.close();

  // export
  await page.reload();
  await expect(page.getByText(carer)).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "Export my data" }).click();
  const zip = await (await download).path();
  const { readFileSync } = await import("node:fs");
  const { unzipSync, strFromU8 } = await import("fflate");
  const files = unzipSync(new Uint8Array(readFileSync(zip)));
  expect(Object.keys(files).filter((f) => f.endsWith(".pdf"))).toHaveLength(3);
  expect(strFromU8(files["results.csv"])).toContain("TSH (Thyroid Stimulating Hormone)");
  expect(strFromU8(files["events.csv"])).toContain("Dose changed");
  expect(JSON.parse(strFromU8(files["data.json"])).confirmed_results.length).toBeGreaterThan(15);

  // delete the profile: typed confirmation, and the stored PDFs are really gone
  const userId = (await admin.auth.admin.listUsers({ perPage: 1000 })).data.users.find((u) => u.email === email)!.id;
  const { data: org } = await admin.from("organizations").select("id").eq("created_by", userId).single();
  const { data: profile } = await admin.from("profiles").select("id").eq("org_id", org!.id).single();
  expect((await admin.storage.from("reports").list(`${org!.id}/${profile!.id}`)).data).toHaveLength(3);
  await page.getByText("Delete this person").click();
  await page.getByLabel("Type Kamala Iyer to confirm").fill("wrong");
  await page.getByRole("button", { name: "Delete Kamala Iyer forever" }).click();
  await expect(page.getByText("Type the name exactly")).toBeVisible();
  await page.getByLabel("Type Kamala Iyer to confirm").fill("Kamala Iyer");
  await page.getByRole("button", { name: "Delete Kamala Iyer forever" }).click();
  await expect(page.getByRole("heading", { name: "People 0" })).toBeVisible();
  expect((await admin.storage.from("reports").list(`${org!.id}/${profile!.id}`)).data).toHaveLength(0);
  expect((await admin.from("reports").select("id").eq("org_id", org!.id)).data).toHaveLength(0);

  // delete the account
  await page.getByText("Delete my account").first().click();
  await page.getByLabel("Type DELETE MY ACCOUNT to confirm").fill("delete my account");
  await page.getByRole("button", { name: "Delete my account forever" }).click();
  await expect(page).toHaveURL(/\/sign-in/);
  expect((await admin.auth.admin.listUsers({ perPage: 1000 })).data.users.find((u) => u.email === email)).toBeUndefined();
  expect(errors).toEqual([]);
});
