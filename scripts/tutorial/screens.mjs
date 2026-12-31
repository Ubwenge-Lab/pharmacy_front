// One entry per tutorial step, in order, per track. See capture-tutorial-shots.mjs for the fields.
import * as M from './mocks.mjs';

const patient = { role: 'PATIENT', user: M.PATIENT_USER };
const pharmacist = { role: 'PHARMACIST', user: M.PHARMACIST_USER };
const receptionist = { role: 'RECEPTIONIST', user: M.RECEPTIONIST_USER };
const doctor = { role: 'DOCTOR', user: M.DOCTOR_USER };
const staffApi = [[/staff\/profile\/me/, M.staffProfile], [/notifications/, []]];

// Cash only: the till lists other payment methods in the real app; a tutorial shot shows the cash flow, so the other
// method buttons are removed from the captured DOM only (the app itself is not touched).
const cashOnly = (page) => page.evaluate(() => {
  [...document.querySelectorAll('[role="group"][aria-label="Payment method"] button')].slice(1).forEach((b) => b.remove()); // Cash is always the first method
});

export const SCREENS = {
  patient: [
    {
      // Search: type the medicine name (no account needed).
      path: '/find',
      viewport: { width: 390, height: 780 },
      api: [[/availability\/public/, M.findResults], [/medications\/suggest/, M.suggestions]],
      async prepare(page, lang) {
        await page.locator('form input').first().fill(lang === 'fr' ? 'Amoxicilline' : 'Amoxicillin');
        await page.evaluate(() => { const f = document.querySelector('form'); if (f) window.scrollTo(0, f.getBoundingClientRect().top + window.scrollY - 90); });
      },
    },
    {
      // Compare: pharmacies that have it, with price and stock.
      path: '/find',
      viewport: { width: 390, height: 780 },
      api: [[/availability\/public/, M.findResults], [/medications\/suggest/, M.suggestions]],
      async prepare(page, lang) {
        await page.locator('form input').first().fill(lang === 'fr' ? 'Amoxicilline' : 'Amoxicillin');
        await page.keyboard.press('Enter');
        await page.waitForSelector('text=/900/');
        await page.evaluate(() => { const h = [...document.querySelectorAll('h2')].find((e) => /pharmac/i.test(e.textContent || '')); if (h) window.scrollTo(0, h.getBoundingClientRect().top + window.scrollY - 90); });
      },
    },
    {
      // Reserve: the cart before checkout (collect from the pharmacy, pay in cash).
      path: '/patient/cart',
      ...patient,
      localStorage: { cart: { items: M.cartItems, pharmacyId: 'p1', branchId: 'b1', savedAt: Date.parse('2026-12-28T07:00:00Z') } },
      api: [[/notifications/, []]],
    },
    {
      // Collect: the order is ready, show the order number at the counter.
      path: '/patient/orders/o-demo-0001',
      ...patient,
      api: [[/orders\/o-demo-0001$/, M.order], [/notifications/, []]],
    },
    {
      // Book a visit: choose In person or Video visit, hospital, doctor and an open time.
      path: '/patient/appointments',
      ...patient,
      viewport: { width: 390, height: 900 },
      api: [[/^\/appointments$/, []], [/^\/hospitals$/, M.hospitals], [/hospitals\/[^/]+\/doctors/, M.doctors], [/consultation-fee/, M.fee], [/slots/, M.slots], [/notifications/, []]],
      async prepare(page) {
        await page.getByRole('button', { name: /book an appointment/i }).first().click();
        await page.locator('label:has(input[name="pa-visit-type"][value="ONLINE"])').click();
        await page.locator('#pa-hospital').selectOption({ index: 1 });
        await page.locator('#pa-doctor').selectOption({ index: 1 });
        await page.waitForTimeout(400);
      },
    },
    {
      // Join: the video visit shows on Appointments with a Join button when the room opens.
      path: '/patient/appointments',
      ...patient,
      api: [[/^\/appointments$/, M.appointments], [/notifications/, []]],
    },
  ],
  pharmacy: [
    {
      // A new order arrives: open it to see the items and what the patient needs.
      path: '/staff/orders',
      ...pharmacist,
      api: [...staffApi, [/orders\/pharmacy-orders/, M.pharmacyOrders('PENDING')]],
      async prepare(page) {
        await page.getByRole('button', { name: /order for/i }).first().click();
        await page.waitForTimeout(300);
      },
    },
    {
      // Keep the status up to date: accepted, preparing, ready for pickup. The filter shows what is waiting at the counter.
      path: '/staff/orders',
      ...pharmacist,
      api: [...staffApi, [/orders\/pharmacy-orders/, M.pharmacyOrdersMixed]],
      async prepare(page) {
        await page.locator('button:has-text("READY FOR PICKUP")').first().click().catch(() => {});
        await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /READY FOR PICKUP/i.test(x.textContent || '')); if (b) window.scrollTo(0, b.getBoundingClientRect().top + window.scrollY - 150); });
      },
    },
    {
      // The counter till: add the items, Cash only, type the amount received.
      path: '/staff/pos',
      ...pharmacist,
      device: 'desktop',
      scale: 1.3,
      viewport: { width: 1180, height: 900 },
      api: [...staffApi, [/my-medications/, M.tillMedicines]],
      async prepare(page) {
        await page.getByText('Amoxicillin 500 mg').first().click();
        await page.getByText('Ibuprofen 400 mg').first().click();
        await cashOnly(page);
        await page.locator('#pos-received').fill('2000');
        await page.locator('#pos-received').scrollIntoViewIfNeeded();
      },
    },
    {
      // The receipt after the sale is completed.
      path: '/staff/pos',
      ...pharmacist,
      device: 'desktop',
      scale: 1.3,
      viewport: { width: 1180, height: 900 },
      api: [...staffApi, [/my-medications/, M.tillMedicines], [/pos\/sales$/, M.sale, 'POST'], [/pos\/sales\/s1/, M.receipt]],
      async prepare(page) {
        await page.getByText('Amoxicillin 500 mg').first().click();
        await page.getByText('Ibuprofen 400 mg').first().click();
        await cashOnly(page);
        await page.locator('#pos-received').fill('2000');
        await page.locator('button:has-text("RWF")').last().click();
        await page.waitForTimeout(800);
      },
    },
  ],
  hospital: [
    {
      // Check in: patients who arrived are in the queue; booked patients are checked in with one tap.
      path: '/hospital/receptionist/checkingQueue',
      ...receptionist,
      viewport: { width: 390, height: 900 },
      api: [[/receptionist\/queue/, M.receptionQueue], [/receptionist\/appointments/, M.receptionExpected], [/notifications/, []]],
      async prepare(page) {
        await page.getByRole('button', { name: 'Check in' }).first().evaluate((el) => { const r = el.getBoundingClientRect(); window.scrollTo(0, r.top + window.scrollY - 330); });
      },
    },
    {
      // Consultation: the doctor opens the visit record (reason, history, notes).
      path: '/hospital/doctor/consultations',
      ...doctor,
      api: [[/^\/appointments$/, M.doctorAppointments], [/notifications/, []]],
    },
    {
      // Prescription: diagnosis and medicines for the patient of this visit.
      path: '/hospital/doctor/prescription',
      ...doctor,
      viewport: { width: 390, height: 900 },
      api: [[/^\/appointments$/, M.doctorAppointments], [/drug-stock/, M.drugStock], [/notifications/, []]],
      async prepare(page) {
        await page.locator('#rx-diagnosis').fill('Chest infection');
        await page.locator('[id^="rx-name-"]').first().fill('Amoxicillin 500 mg');
        await page.locator('[id^="rx-dosage-"]').first().fill('1 capsule');
        await page.locator('[id^="rx-frequency-"]').first().fill('3 times a day');
        await page.locator('[id^="rx-duration-"]').first().fill('7 days');
        await page.evaluate(() => { const h = document.querySelector('#rx-diagnosis'); if (h) window.scrollTo(0, h.getBoundingClientRect().top + window.scrollY - 150); });
      },
    },
    {
      // Issued: the prescription is saved to the visit; the patient sees it in their portal.
      path: '/hospital/doctor/prescription',
      ...doctor,
      viewport: { width: 390, height: 900 },
      api: [[/^\/appointments$/, M.doctorAppointments], [/drug-stock/, M.drugStock], [/hospital-issue/, { ok: true }, 'POST'], [/notifications/, []]],
      async prepare(page) {
        await page.locator('#rx-diagnosis').fill('Chest infection');
        await page.locator('[id^="rx-name-"]').first().fill('Amoxicillin 500 mg');
        await page.locator('[id^="rx-dosage-"]').first().fill('1 capsule');
        await page.locator('[id^="rx-frequency-"]').first().fill('3 times a day');
        await page.locator('[id^="rx-duration-"]').first().fill('7 days');
        await page.locator('form button[type="submit"], button[type="submit"]').first().click();
        await page.waitForTimeout(800);
      },
    },
  ],
};
