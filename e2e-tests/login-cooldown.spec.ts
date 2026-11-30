import { expect, test } from '@playwright/test';
import { login } from './support/queue';

test.use({baseURL:'http://queue.test.invalid'});
for (const persistent of [false, true]) {
  test('Cooldown login lokal · ' + (persistent ? 'berhenti setelah retry' : 'pulih setelah Retry-After'), async ({page}) => {
    const keys = ['QUEUE_USER_1', 'QUEUE_PASSWORD_1'];
    const previous = keys.map(key => process.env[key]);
    process.env.QUEUE_USER_1 = 'fixture';
    process.env.QUEUE_PASSWORD_1 = 'fixture';
    const attempts: number[] = [];
    let authenticated = false;
    await page.route('**/*', async route => {
      const path = new URL(route.request().url()).pathname;
      if (path === '/session') {
        attempts.push(Date.now());
        if (persistent || attempts.length === 1) {
          return route.fulfill({status:429, headers:{'Retry-After':'1'}, body:'Too Many Requests'});
        }
        authenticated = true;
        return route.fulfill({status:303, headers:{location:'/petugas'}});
      }
      return route.fulfill({contentType:'text/html', body: authenticated ? 'Counter Service' :
        '<form action="/session" method="post"><label>Username or email<input name="user"></label><label>Password<input type="password" name="password"></label><button>Sign in</button></form>'});
    });
    try {
      if (persistent) await expect(login(page, 1)).rejects.toThrow(/Run dihentikan/);
      else {await login(page, 1); await expect(page.locator('body')).toHaveText('Counter Service');}
      expect(attempts).toHaveLength(2);
      expect(attempts[1] - attempts[0]).toBeGreaterThanOrEqual(1000);
    } finally {
      keys.forEach((key, i) => {
        if (previous[i] === undefined) delete process.env[key];
        else process.env[key] = previous[i];
      });
    }
  });
}
