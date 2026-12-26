import { test, expect, type Page } from '@playwright/test';

/**
 * Two-step sign in: portal picker → email → Continue → password → Sign in.
 * The portal defaults to Hospital; the account's role still decides the landing
 * page, so the spec does not depend on which pill is active.
 */
async function signIn(page: Page, email: string, password = 'Test@1234') {
  await page.goto('/login');
  await page.getByRole('button', { name: 'Continue', exact: true }).waitFor({ state: 'visible' });
  await page.locator('#email').fill(email);
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.locator('#password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL((url) => !url.pathname.startsWith('/login'), { timeout: 30_000 });
}

test.describe('auth', () => {
  test('login card is centred on a phone viewport', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/login');
    const card = await page.locator('.auth-card').boundingBox();
    expect(card).not.toBeNull();
    // Centred within a few px of the viewport midline.
    const centre = (card!.y + card!.height / 2) | 0;
    expect(Math.abs(centre - 844 / 2)).toBeLessThan(40);
  });

  test('wrong password keeps the user on the form', async ({ page }) => {
    await page.goto('/login');
    await page.locator('#email').fill('patient21@patient.com');
    await page.getByRole('button', { name: 'Continue', exact: true }).click();
    await page.locator('#password').fill('definitely-wrong');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(/\/login/);
  });
});

test.describe('patient', () => {
  test('finds medicine in stock and places a delivery order', async ({ page }) => {
    await signIn(page, 'patient21@patient.com');
    await page.goto('/patient/find');

    await page.getByLabel('Medicine name').fill('amoxicillin');
    await page.getByRole('button', { name: 'Search' }).click();

    await expect(page.getByText('In stock near you')).toBeVisible();
    const rows = page.locator('div.divide-y > div');
    expect(await rows.count()).toBeGreaterThan(0);

    // First branch that offers delivery.
    await page.getByRole('button', { name: 'Deliver' }).first().click();
    await expect(page.getByText(/fee/)).toBeVisible();

    await page.locator('input[placeholder^="Delivery address"]').fill('KG 11 Ave, House 42, Kacyiru');
    await page.getByRole('button', { name: /Place order/ }).click();

    await page.waitForURL(/\/patient\/orders/, { timeout: 30_000 });
  });
});

test.describe('staff roles', () => {
  test('pharmacist sees the order queue', async ({ page }) => {
    await signIn(page, 'owner1@pharmacy.com');
    await page.goto('/pharmacy/orders');
    await expect(page.getByText('Open orders').first()).toBeVisible();
  });

  test('doctor sees consultations and the patient record', async ({ page }) => {
    await signIn(page, 'robert@chuk.com');
    await page.goto('/hospital/doctor/consultations');
    await expect(page.getByText('Visit list')).toBeVisible();
    await expect(page.getByText('Reason for visit')).toBeVisible();
  });

  test('receptionist sees the patient directory', async ({ page }) => {
    await signIn(page, 'receptionist@chuk.com');
    await page.goto('/hospital/receptionist/patient-list');
    expect(await page.locator('tbody tr').count()).toBeGreaterThan(5);
  });

  test('hospital admin sees finance with real invoices', async ({ page }) => {
    await signIn(page, 'admin@chuk.com');
    await page.goto('/hospital/admin/finance');
    expect(await page.locator('tbody tr').count()).toBeGreaterThan(3);
  });

  test('nurse sees the ward', async ({ page }) => {
    await signIn(page, 'nurse@chuk.com');
    await page.goto('/hospital/nurse/patients');
    await expect(page.getByText('Admitted patients')).toBeVisible();
    await expect(page.getByText(/day \d/).first()).toBeVisible();
  });
});
