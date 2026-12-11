import { expect, test } from "@playwright/test";
import { deleteUser, expectAccessible, freshEmail, signIn } from "./helpers";

// Panel M6: another caregiver sees a person only after that person allows it, through a one-time link.
let email: string;
let carer: string;
test.beforeAll(async () => { email = await freshEmail("consent"); carer = `carer-c-${Date.now()}@example.test`; });
test.afterAll(async () => { await deleteUser(email); await deleteUser(carer); });

test("patient consent before caregivers see a person", async ({ page, browser }) => {
  test.setTimeout(120_000);
  await signIn(page, email);
  await page.getByLabel(/I understand and agree/).check();
  await page.getByRole("button", { name: "Agree and continue" }).click();
  await page.getByLabel("Name").fill("Ravi Iyer");
  await page.getByLabel("Who is this?").selectOption("Father");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { name: "Ravi Iyer" })).toBeVisible();
  const personUrl = page.url();

  await page.getByRole("link", { name: "Settings" }).click();
  await page.getByLabel("Their email address").fill(carer);
  await page.getByRole("button", { name: "Create invitation link" }).click();
  const invite = await page.getByTestId("invite-link").innerText();

  const other = await (await browser.newContext({ viewport: { width: 360, height: 780 } })).newPage();
  await signIn(other, carer);
  await other.getByLabel(/I understand and agree/).check();
  await other.getByRole("button", { name: "Agree and continue" }).click();
  await other.goto(invite);
  await other.getByRole("button", { name: "Accept invitation" }).click();
  await expect(other.getByText("Ravi Iyer hasn't allowed caregivers yet")).toBeVisible();
  await expect(other.getByRole("link", { name: "Add report" })).toHaveCount(0);

  // the owner is reminded on Today, and sends Ravi a link
  await page.goto(personUrl);
  await page.getByRole("link", { name: /Ask Ravi Iyer to allow your caregivers/ }).click();
  await page.getByRole("button", { name: "Create a link for Ravi Iyer" }).click();
  const allow = await page.getByTestId("consent-link").innerText();

  // Ravi has no account
  const ravi = await (await browser.newContext({ viewport: { width: 360, height: 780 } })).newPage();
  await ravi.goto(allow);
  await expect(ravi.getByRole("heading", { name: /Ravi Iyer, may your family caregivers see your reports/ })).toBeVisible();
  await expectAccessible(ravi);
  await ravi.getByRole("button", { name: "I allow this" }).click();
  await expect(ravi.getByText(/Thank you/)).toBeVisible();
  await ravi.reload();
  await expect(ravi.getByRole("heading", { name: "This link doesn't work" })).toBeVisible();

  await other.reload();
  await expect(other.getByRole("link", { name: "Add report" })).toBeVisible();

  // withdrawing hides Ravi again at once
  await page.reload();
  await page.getByRole("button", { name: "Stop sharing with caregivers" }).click();
  await expect(page.getByRole("button", { name: "Confirm on their behalf" })).toBeVisible();
  await other.reload();
  await expect(other.getByText("Ravi Iyer hasn't allowed caregivers yet")).toBeVisible();
  await other.close();
  await ravi.close();
});
