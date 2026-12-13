import { randomUUID } from 'node:crypto';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { Pool } from 'pg';
import { expect, test } from '@playwright/test';
import { verifyTestDatabaseIdentity } from '../backend/test/fixtures/test-database';

const testDatabaseUrl = process.env['TEST_DATABASE_URL'];
const runId = randomUUID().replaceAll('-', '').slice(0, 16);
const eventPrefix = `E2E-${runId.toUpperCase()}`;
const eventName = 'Neon Nights: Live in Mumbai';
const userEmail = `e2e-${runId}@example.test`;
const userPassword = 'E2E-test-password-123';
const adminEventCode = `${eventPrefix}-ADMIN`;
let pool: Pool | undefined;

test.beforeAll(async () => {
  await verifyTestDatabaseIdentity(testDatabaseUrl);
  if (!testDatabaseUrl) throw new Error('TEST_DATABASE_URL is required for the E2E fixture.');
  pool = new Pool({ connectionString: testDatabaseUrl });
  await mkdir(resolve('docs/screenshots'), { recursive: true });
  await pool.query(
    `INSERT INTO events (event_code, name, venue, category, starts_at_utc, ticket_price_inr, available_seats)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [
      `${eventPrefix}-VISITOR`,
      eventName,
      'The Prism Arena, Mumbai',
      'concert',
      new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      '1500.00',
      8,
    ],
  );
});

test.afterAll(async () => {
  if (!pool) return;
  try {
    await pool.query(
      `DELETE FROM bookings
       WHERE event_id IN (SELECT id FROM events WHERE event_code LIKE $1)`,
      [`${eventPrefix}%`],
    );
    await pool.query('DELETE FROM events WHERE event_code LIKE $1', [`${eventPrefix}%`]);
    await pool.query('DELETE FROM users WHERE email = $1', [userEmail]);
  } finally {
    await pool.end();
  }
});

test('visitor discovery, authentication, booking, cancellation, and admin event management', async ({
  page,
}) => {
  const browserErrors: string[] = [];
  const failedApiResponses: string[] = [];
  page.on('pageerror', (error) => browserErrors.push(error.message));
  page.on('response', (response) => {
    if (response.url().includes('/api/') && response.status() >= 500) {
      failedApiResponses.push(`${response.status()} ${new URL(response.url()).pathname}`);
    }
  });

  await page.goto('/events');
  await expect(page.getByRole('heading', { name: 'Upcoming events' })).toBeVisible();
  await expect(page.getByRole('heading', { name: eventName })).toBeVisible();
  await page.screenshot({ path: resolve('docs/screenshots/events-desktop.png'), fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: resolve('docs/screenshots/events-mobile.png'), fullPage: true });
  await page.getByRole('button', { name: 'Open menu' }).click();
  await expect(page.getByLabel('Search events').last()).toBeVisible();
  await page.getByRole('button', { name: 'Close menu' }).click();
  for (const width of [375, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const layoutFits = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    );
    expect(layoutFits, `layout should fit at ${width}px`).toBe(true);
  }
  const brokenImages = await page
    .locator('img')
    .evaluateAll(
      (images) =>
        images.filter((image) => image instanceof HTMLImageElement && image.naturalWidth === 0)
          .length,
    );
  expect(brokenImages).toBe(0);
  await page.setViewportSize({ width: 1280, height: 800 });

  await page.goto('/bookings');
  await expect(page).toHaveURL(/\/login$/);
  await page.goto('/events');

  await page.getByRole('searchbox', { name: 'Search events' }).fill(eventName);
  await page.getByRole('button', { name: 'Search events' }).click();
  await page.getByRole('link', { name: 'View event' }).click();
  await expect(page.getByRole('heading', { name: eventName })).toBeVisible();
  await expect(page.getByText('The Prism Arena, Mumbai')).toBeVisible();
  await page.screenshot({ path: resolve('docs/screenshots/event-booking.png'), fullPage: true });

  await page.getByRole('link', { name: 'Log in' }).click();
  await page.screenshot({ path: resolve('docs/screenshots/login.png'), fullPage: true });
  await page.getByRole('link', { name: 'Create an account' }).click();
  await page.screenshot({ path: resolve('docs/screenshots/registration.png'), fullPage: true });
  await page.getByLabel('Name').fill('Tixora Guest');
  await page.getByLabel('Email').fill(userEmail);
  await page.getByLabel('Password').fill(userPassword);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByText('Account created. Log in to continue.')).toBeVisible();
  await page.getByRole('link', { name: 'Go to log in' }).click();
  await page.getByLabel('Email').fill(userEmail);
  await page.getByLabel('Password').fill(userPassword);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(
    page
      .getByRole('navigation', { name: 'Main navigation' })
      .getByRole('link', { name: 'My bookings' }),
  ).toBeVisible();

  await page.reload();
  await expect(
    page
      .getByRole('navigation', { name: 'Main navigation' })
      .getByRole('link', { name: 'My bookings' }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Log out' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Manage events' })).toHaveCount(0);
  await page.goto('/admin/events');
  await expect(page).toHaveURL(/\/not-found$/);
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();

  await page.goto('/events');
  await expect(
    page
      .getByRole('navigation', { name: 'Main navigation' })
      .getByRole('link', { name: 'My bookings' }),
  ).toBeVisible();
  await page.getByRole('searchbox', { name: 'Search events' }).fill(eventName);
  await page.getByRole('button', { name: 'Search events' }).click();
  await page.getByRole('link', { name: 'View event' }).click();
  await page.getByLabel('Number of tickets').fill('2');
  await page.getByRole('button', { name: 'Book tickets' }).click();
  await expect(page.getByRole('heading', { name: 'Booking confirmed' })).toBeVisible();
  await page.getByRole('link', { name: 'View my bookings' }).click();
  await expect(page.getByRole('heading', { name: eventName })).toBeVisible();
  await expect(page.getByText('Confirmed')).toBeVisible();
  await page.screenshot({ path: resolve('docs/screenshots/my-bookings.png'), fullPage: true });
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: `Cancel ${eventName}` }).click();
  await expect(page.getByText('Booking cancelled successfully.')).toBeVisible();
  await expect(page.getByText('Cancelled', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: `Cancel ${eventName}` })).toHaveCount(0);

  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page.getByRole('link', { name: 'Log in' })).toBeVisible();
  await page.goto('/bookings');
  await expect(page).toHaveURL(/\/login$/);
  await page.goto('/events');
  await databasePool().query('UPDATE users SET role = $1 WHERE email = $2', ['admin', userEmail]);

  await page.getByRole('link', { name: 'Log in' }).click();
  await page.getByLabel('Email').fill(userEmail);
  await page.getByLabel('Password').fill(userPassword);
  await page.getByRole('button', { name: 'Log in' }).click();
  await page.getByRole('link', { name: 'Manage events' }).click();
  await expect(page.getByRole('heading', { name: 'Manage events' })).toBeVisible();

  const adminEventName = `Tixora Showcase ${runId.slice(0, 6)}`;
  const futureDateTime = istDateTimeInput(new Date(Date.now() + 14 * 24 * 60 * 60 * 1000));
  await page.getByLabel('Event code').fill(adminEventCode);
  await page.getByLabel('Event name').fill(adminEventName);
  await page.getByLabel('Venue').fill('Aurora Arts Centre, Mumbai');
  await page.getByLabel('Category').selectOption('theatre');
  await page.getByLabel('Event date and time (IST)').fill(futureDateTime);
  await page.getByLabel('Ticket price (INR)').fill('875.00');
  await page.getByLabel('Available seats').fill('25');
  await page.getByRole('button', { name: 'Create event' }).click();
  await expect(page.getByText('Event created successfully.')).toBeVisible();
  await page.getByLabel(`Seats to add for ${adminEventName}`).fill('5');
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: `Add seats to ${adminEventName}` }).click();
  await expect(page.getByText('Seats added successfully.')).toBeVisible();
  await expect(page.getByText('30', { exact: true })).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: resolve('docs/screenshots/admin-events.png'), fullPage: true });
  await page.getByRole('button', { name: `Edit ${adminEventName}` }).click();

  const updatedName = `${adminEventName} Updated`;
  await page.getByLabel('Event name').fill(updatedName);
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Event updated successfully.')).toBeVisible();
  await page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: `Delete ${updatedName}` }).click();
  await expect(page.getByText('Event deleted successfully.')).toBeVisible();
  expect(browserErrors).toEqual([]);
  expect(failedApiResponses).toEqual([]);
});

function databasePool(): Pool {
  if (!pool) throw new Error('The dedicated E2E database pool has not been initialized.');
  return pool;
}

function istDateTimeInput(date: Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values['year']}-${values['month']}-${values['day']}T${values['hour']}:${values['minute']}`;
}
