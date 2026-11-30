import {expect,test} from '@playwright/test';
import {login,title,button} from './support/queue';
test('@printer '+title(33)+' · Test Print Windows',async({page},info)=>{
  test.skip(process.env.QUEUE_RUN_PDF!=='true','Aktifkan QUEUE_RUN_PDF untuk mengirim Test Print melalui QZ Tray.');
  await login(page,'ADMIN');await page.goto('/admin/configuration');
  await expect(page.locator('body')).toContainText('Connected to QZ Tray.',{timeout:30000});
  await page.locator('#printer-list').selectOption({label:'Microsoft Print to PDF'});
  await button(page,'Save printer').click();
  await expect(page.locator('body')).toContainText('Saved for this browser: Microsoft Print to PDF');
  await page.reload();
  await expect(page.locator('#printer-list option:checked')).toHaveText('Microsoft Print to PDF');
  const sent = page.getByRole('status').filter({hasText:'Test print sent to Microsoft Print to PDF.'});
  await expect(sent).not.toBeVisible();
  await button(page,'Test Print').click();
  await expect(sent).toBeVisible({timeout:30000});
  await info.attach('konfirmasi-test-print',{body:await sent.innerText(),contentType:'text/plain'});
});
