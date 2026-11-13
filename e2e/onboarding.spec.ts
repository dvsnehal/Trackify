import { expect, test } from "@playwright/test";
import { deleteUser, expectAccessible, expectNoSidewaysScroll, freshEmail, signIn } from "./helpers";

let email: string;
test.beforeAll(async () => { email = await freshEmail(); });
test.afterAll(async () => { await deleteUser(email); });

test("sign-up, consent, first profile", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));

  await page.goto("/");
  await expect(page).toHaveURL(/\/sign-in/); // every app route is protected
  await expectAccessible(page);

  await signIn(page, email);
  await expect(page.getByRole("heading", { name: "Before you add a report" })).toBeVisible();
  await expect(page.getByText("Google may use that text")).toBeVisible();
  await expectAccessible(page);
  await expectNoSidewaysScroll(page);

  // consent is required: the app is unreachable without it
  await page.goto("/settings");
  await expect(page).toHaveURL(/\/consent/);

  await page.getByLabel(/I understand and agree/).check();
  await page.getByRole("button", { name: "Agree and continue" }).click();

  await expect(page.getByRole("heading", { name: "Whose reports are these?" })).toBeVisible();
  await expectAccessible(page);
  await page.getByLabel("Name").fill("Sunita Rao");
  await page.getByLabel("Who is this?").selectOption("Mother");
  await page.getByRole("button", { name: "Continue" }).click();

  await expect(page.getByRole("heading", { name: "Sunita Rao" })).toBeVisible();
  await expect(page.getByText("It is not medical advice")).toBeVisible(); // persistent disclaimer
  await expect(page.getByRole("link", { name: "Add report" })).toBeVisible();
  await expectAccessible(page);
  await expectNoSidewaysScroll(page);

  // a child's profile needs the guardian attestation
  await page.getByRole("link", { name: "Add person" }).click();
  await page.getByLabel("Name").fill("Anu Rao");
  await page.getByLabel("Date of birth (optional)").fill("2015-05-01");
  await page.getByRole("button", { name: "Add person" }).click();
  await expect(page.getByText("This person is under 18")).toBeVisible();
  await expect(page.getByLabel("Name")).toHaveValue("Anu Rao"); // an error never clears the form
  await page.getByLabel(/Only if this person is under 18/).check();
  await page.getByRole("button", { name: "Add person" }).click();
  await expect(page.getByRole("heading", { name: "Anu Rao" })).toBeVisible();

  // text size setting
  await page.getByRole("link", { name: "Settings" }).click();
  await page.getByRole("button", { name: "Large" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-text", "large");
  await expectNoSidewaysScroll(page);
  await expectAccessible(page);

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/sign-in/);
  expect(errors).toEqual([]);
});

test("an address that was not invited cannot sign up", async ({ page }) => {
  await page.goto("/sign-in");
  await page.getByLabel("Your email address").fill(`stranger-${Date.now()}@example.test`);
  await page.getByRole("button", { name: "Email me a code" }).click();
  await page.getByLabel("6-digit code").fill("123456");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("That code didn't work")).toBeVisible();
});
