import {expect,test} from '@playwright/test';
import {login} from './support/queue';
test.beforeEach(async({page})=>{
  await login(page,'ADMIN');await page.goto('/admin/display-layout');
});
test('QV2-056 · simulasi tujuh kategori dalam mode pagination',async({page})=>{
  await page.locator('[name=layout_mode][value=slides]').check({force:true});
  const count=page.locator('#preview-count');await count.focus();await count.press('Home');
  for(let i=1;i<7;i++)await count.press('ArrowRight');
  await expect(count).toHaveValue('7');
  const preview=page.frameLocator('iframe[title="Live preview of the queue monitor"]');
  await expect(preview.locator('#connection')).toContainText(/7 open counters/i);
  const cards=preview.locator('#category-board .service-group:visible h2');
  await expect.poll(()=>cards.count()).toBeGreaterThan(0);
  const initial=await cards.allTextContents();
  expect(initial.length).toBeLessThanOrEqual(6);
  await page.locator('#preview-next').click();
  await expect.poll(()=>cards.allTextContents()).not.toEqual(initial);
  expect(await cards.count()).toBeLessThanOrEqual(6);
});
test('QV2-053 · ukuran logo dan jam saat simulasi panggilan',async({page},info)=>{
  const preview=page.frameLocator('iframe[title="Live preview of the queue monitor"]');
  for(const [w,h] of [[1920,1080],[1366,768]]){
    await page.setViewportSize({width:w,height:h});
    const clock=preview.locator('#wib'),logo=preview.locator('header img').first();
    await expect(clock).toBeVisible();
    const measure=async()=>Promise.all([clock,logo].map(el=>el.evaluate(e=>({height:e.getBoundingClientRect().height,font:getComputedStyle(e).fontSize}))));
    const before=await measure();
    await page.locator('#simulate-call').click();
    await expect(preview.locator('#category-board')).toContainText(/Called/i);
    expect(await measure()).toEqual(before);
    await info.attach('preview-sesudah-'+w,{body:await page.locator('iframe').first().screenshot(),contentType:'image/png'});
  }
});

