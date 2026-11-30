import { BrowserContext, expect, Page, Response, test } from '@playwright/test';
import { setTimeout as delay } from 'node:timers/promises';
import cases from '../data/cases.json';
export function title(num: number) {
  const row = cases.find(row => row.id === 'QV2-' + String(num).padStart(3, '0'));
  if (!row) throw Error('ID skenario tidak ditemukan: ' + num);
  return row.id + ' ' + row.title;
}
export function account(n: number | 'ADMIN') {
  const user = process.env[n === 'ADMIN' ? 'QUEUE_ADMIN_USER' : 'QUEUE_USER_' + n];
  const password = process.env[n === 'ADMIN' ? 'QUEUE_ADMIN_PASSWORD' : 'QUEUE_PASSWORD_' + n];
  test.skip(!user || !password, 'Isi kredensial akun ' + n + ' di .env.');
  return {user: user!, password: password!};
}
let adminCookies: Awaited<ReturnType<BrowserContext['cookies']>> = [];
export async function login(page: Page, n: number | 'ADMIN') {
  const credentials = account(n);
  if (n === 'ADMIN' && adminCookies.length) await page.context().addCookies(adminCookies);
  const destination = n === 'ADMIN' ? '/admin/operasional' : '/petugas';
  const info = test.info();
  for (;;) {
    let limited = false;
    let retryAfter: string | undefined;
    const observe = (res: Response) => {
      if (res.status() === 429 && res.request().isNavigationRequest() &&
          res.frame() === page.mainFrame()) {
        limited = true;
        retryAfter = res.headers()['retry-after'];
      }
    };
    const rateMessage = page.getByText(/too many (requests|attempts)/i).first();
    page.on('response', observe);
    try {
      await page.goto(destination);
      if (!limited && !await rateMessage.isVisible()) {
        if (n === 'ADMIN' && new URL(page.url()).pathname === destination) return;
        await page.getByLabel(/username or email/i).fill(credentials.user);
        await page.getByLabel(/^password$/i).fill(credentials.password);
        await page.getByRole('button',{name:'Sign in',exact:true}).click();
        await expect.poll(async () => limited || await rateMessage.isVisible() ||
          new URL(page.url()).pathname === destination, {
          message: 'Login akun ' + credentials.user + ' belum mencapai ' + destination,
        }).toBe(true);
        if (!limited && !await rateMessage.isVisible()) {
          if (n === 'ADMIN') adminCookies = await page.context().cookies();
          return;
        }
      }
    } finally {
      page.off('response', observe);
    }
    const seconds = retryAfter && /^\d+$/.test(retryAfter) ? Number(retryAfter)
      : Math.ceil((Date.parse(retryAfter || '') - Date.now()) / 1000);
    const waitMs = (Number.isFinite(seconds) ? Math.max(1, seconds) : 60) * 1000;
    const detail = 'Login ' + credentials.user + ' dibatasi; Retry-After: ' + (retryAfter ?? 'tidak tersedia');
    if (waitMs > 120000 || info.annotations.some(a => a.type === 'login-cooldown')) {
      throw new Error(detail + '. Run dihentikan. Jalankan ulang setelah cooldown server.');
    }
    info.annotations.push({type:'login-cooldown', description:detail});
    info.setTimeout(info.timeout + waitMs + 15000);
    await test.step(detail + ' — tunggu ' + waitMs / 1000 + ' detik', () => delay(waitMs));
  }
}
export async function openDesk(page: Page, n: number, category: string) {
  await page.goto('/petugas');
  await page.locator('select[name=counter]').selectOption({label:'#'+n+' · Counter '+n});
  await page.locator('#open-counter select:not([name=counter])').selectOption({label:category});
  await page.getByRole('button',{name:'Open counter',exact:true}).click();
  await expect(page).toHaveURL(/counter=/);
  await expect(page.getByText('Ready to call',{exact:true})).toBeVisible();
}
export const button = (page: Page, name: string) => page.getByRole('button',{name,exact:true});
export async function activePanel(page: Page, ticket: string, status: string) {
  await expect(page.locator('body')).toContainText(new RegExp('ACTIVE TICKET\\s+'+ticket+'\\s+'+status,'i'));
}
export async function issue(kiosk: Page, category: string, prefix: string) {
  const notice = new RegExp('Ticket ('+prefix+'-\\d+) (?:issued|sent to printer)','i');
  const previous=(await kiosk.locator('body').innerText()).match(notice)?.[1];
  await kiosk.getByRole('button',{name:new RegExp(category+' .*waiting','i')}).click();
  let number='';
  await expect.poll(async()=>{
    number=(await kiosk.locator('body').innerText()).match(notice)?.[1] || '';
    return Boolean(number && number!==previous);
  }).toBe(true);
  return number;
}
