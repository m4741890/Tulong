import path from 'node:path';
import { type BrowserContext, chromium, expect, type Page, test } from '@playwright/test';
import {
  approveOnce,
  cleanup,
  FREIGHTER,
  getExtensionId,
  launchWithFreighter,
  onboardFreighter,
} from '../../../../../shared/freighter/freighter-fixture';

const BASE_URL = process.env.PLAYWRIGHT_BASE_URL ?? 'https://tulong-beta.vercel.app';
const SHOTS = path.resolve(process.cwd(), '..', 'screen-shot');
const shot = (name: string) => path.join(SHOTS, name);
const PUB = FREIGHTER.deployerPublic;

test.describe.configure({ mode: 'serial' });

let context: BrowserContext;
let userDataDir: string;

test.beforeAll(async () => {
  const launched = await launchWithFreighter(chromium);
  context = launched.context;
  userDataDir = launched.userDataDir;
  await onboardFreighter(context);
});

test.afterAll(async () => {
  if (context) await cleanup(context, userDataDir);
});

const APPROVE_TESTIDS = [
  'grant-access-connect-button',
  'grant-access-connect-anyway-button',
  'sign-transaction-sign',
  'sign-auth-entry-approve-button',
  'sign-message-approve-button',
];

function connectedChip(page: Page) {
  return page.getByRole('button', { name: 'Disconnect' });
}

async function sessionPublicKey(page: Page): Promise<string | null> {
  return page.evaluate(() =>
    fetch('/api/auth/me')
      .then((r) => r.json())
      .then((j) => (j?.data?.publicKey as string | null) ?? null)
      .catch(() => null),
  );
}

async function popupHasApproveButton(popup: Page): Promise<boolean> {
  for (const tid of APPROVE_TESTIDS) {
    const btn = popup.locator(`[data-testid=${tid}]`).first();
    if ((await btn.isVisible().catch(() => false)) === true) return true;
  }
  return false;
}

function extensionPrefix(): string | null {
  try {
    return `chrome-extension://${getExtensionId(context)}`;
  } catch {
    return null;
  }
}

async function approvalPopupWithButton(): Promise<Page | null> {
  const prefix = extensionPrefix();
  if (!prefix) return null;
  for (const p of context.pages()) {
    if (p.isClosed() || !p.url().startsWith(prefix)) continue;
    if (await popupHasApproveButton(p)) return p;
  }
  return null;
}

async function waitForApprovalPopup(ms: number): Promise<Page | null> {
  const deadline = Date.now() + ms;
  while (Date.now() < deadline) {
    const popup = await approvalPopupWithButton();
    if (popup) return popup;
    await new Promise((r) => setTimeout(r, 200));
  }
  return null;
}

async function captureApprovalPopup(file: string, ms: number): Promise<void> {
  const popup = await waitForApprovalPopup(ms);
  if (!popup) return;
  await popup.waitForTimeout(500);
  await popup.screenshot({ path: file, type: 'jpeg', quality: 85 }).catch(() => {});
}

async function clickConnect(page: Page): Promise<void> {
  const connectBtn = page.getByRole('button', { name: /connect wallet/i }).first();
  await expect(connectBtn).toBeVisible({ timeout: 20_000 });
  await connectBtn.click();
}

async function approveUntilConnected(page: Page, ms: number): Promise<boolean> {
  const deadline = Date.now() + ms;
  while (Date.now() < deadline) {
    if ((await sessionPublicKey(page)) === PUB) return true;
    await approveOnce(context, { timeout: 6_000 }).catch(() => {});
    await page.waitForTimeout(800);
  }
  return (await sessionPublicKey(page)) === PUB;
}

async function connectWallet(page: Page): Promise<void> {
  await clickConnect(page);
  await captureApprovalPopup(shot('02-connect-popup.jpg'), 15_000);
  await approveOnce(context, { timeout: 60_000 }).catch(() => {});
  await captureApprovalPopup(shot('03-sign-challenge.jpg'), 15_000);
  await approveOnce(context, { timeout: 60_000 }).catch(() => {});
  if (await approveUntilConnected(page, 30_000)) return;

  for (let attempt = 0; attempt < 3; attempt++) {
    if ((await sessionPublicKey(page)) === PUB) return;
    await clickConnect(page).catch(() => {});
    await captureApprovalPopup(shot('02-connect-popup.jpg'), 8_000);
    await approveOnce(context, { timeout: 60_000 }).catch(() => {});
    await captureApprovalPopup(shot('03-sign-challenge.jpg'), 8_000);
    if (await approveUntilConnected(page, 40_000)) return;
  }
  expect(await sessionPublicKey(page)).toBe(PUB);
}

async function commitXlmGrant(page: Page): Promise<string> {
  await page.goto(`${BASE_URL}/grants/new`, { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('button', { name: /^Commit grant$/ })).toBeVisible({
    timeout: 30_000,
  });
  await page.getByLabel('Grant title').fill('Clean-water filters — barangay relief');
  await page
    .getByLabel('Purpose')
    .fill('Release XLM from the Tulong pool to the on-ground relief lead for household filters.');
  await page.getByLabel(/Amount/).fill('0.5');
  await page.getByLabel('Recipient label (optional)').fill('Relief lead');
  await page.getByLabel('Recipient Stellar address').fill(PUB);
  await page.screenshot({ path: shot('04-create-grant.jpg'), type: 'jpeg', quality: 85 });

  await page.getByRole('button', { name: /^Commit grant$/ }).click();
  await expect(page).toHaveURL(/\/grants\/[0-9a-f-]{36}$/, { timeout: 30_000 });
  return page.url().split('/').pop()!.split('?')[0];
}

function settled(page: Page) {
  return page.getByText(/Settled on Stellar/i);
}

async function captureSignPopupOnce(captured: boolean): Promise<boolean> {
  if (captured) return true;
  const popup = await approvalPopupWithButton();
  if (!popup) return false;
  await popup.waitForTimeout(400);
  await popup
    .screenshot({ path: shot('05-disburse-sign.jpg'), type: 'jpeg', quality: 85 })
    .catch(() => {});
  return true;
}

async function disburseOutcome(page: Page, ms: number): Promise<'settled' | 'unsettled'> {
  const deadline = Date.now() + ms;
  let popupShot = false;
  while (Date.now() < deadline) {
    if (await settled(page).isVisible().catch(() => false)) return 'settled';
    popupShot = await captureSignPopupOnce(popupShot);
    await approveOnce(context, { timeout: 8_000 }).catch(() => {});
    await page.waitForTimeout(800);
  }
  return 'unsettled';
}

async function disburseOnChain(page: Page): Promise<void> {
  const disburseBtn = page.getByRole('button', { name: /Disburse .* on-chain/i });
  for (let attempt = 0; attempt < 4; attempt++) {
    if (await settled(page).isVisible().catch(() => false)) return;
    await expect(disburseBtn).toBeVisible({ timeout: 30_000 });
    await disburseBtn.click().catch(() => {});
    if ((await disburseOutcome(page, 140_000)) === 'settled') return;
    await page.waitForTimeout(3000);
  }
  await expect(settled(page)).toBeVisible({ timeout: 30_000 });
}

async function assertRealTxHash(page: Page): Promise<string> {
  const txLink = page.locator('a[href*="stellar.expert/explorer/testnet/tx/"]').first();
  await expect(txLink).toBeVisible({ timeout: 20_000 });
  const href = await txLink.getAttribute('href');
  expect(href).toMatch(/stellar\.expert\/explorer\/testnet\/tx\/[0-9a-f]{64}/);
  return (href ?? '').split('/tx/')[1];
}

test('real Freighter: connect (SEP-10) + on-chain grant disbursement -> real tx hash', async () => {
  test.setTimeout(600_000);
  const page = await context.newPage();

  await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
  await expect(page.getByText(/a receipt anyone can verify/i)).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: shot('01-landing.jpg'), type: 'jpeg', quality: 85, fullPage: true });

  await connectWallet(page);
  expect(await sessionPublicKey(page)).toBe(PUB);
  await expect(connectedChip(page)).toBeVisible({ timeout: 15_000 });

  await commitXlmGrant(page);
  await disburseOnChain(page);
  await page.waitForTimeout(800);
  await page.screenshot({ path: shot('06-disbursed-success.jpg'), type: 'jpeg', quality: 85 });

  const txHash = await assertRealTxHash(page);
  expect(txHash).toBeTruthy();
  // biome-ignore lint/suspicious/noConsole: surface the real tx hash for the run report
  console.log('CORE_FLOW_TX=' + txHash);

  await page.goto(`${BASE_URL}/stats`, { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: /Impact, measured/i })).toBeVisible({
    timeout: 20_000,
  });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: shot('07-stats.jpg'), type: 'jpeg', quality: 85, fullPage: true });
});

test('mobile landing renders', async () => {
  const page = await context.newPage();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
  await expect(page.getByText(/a receipt anyone can verify/i)).toBeVisible({ timeout: 20_000 });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: shot('08-mobile.jpg'), type: 'jpeg', quality: 85, fullPage: true });
});
