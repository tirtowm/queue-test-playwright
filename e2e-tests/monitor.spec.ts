import {expect,test} from '@playwright/test';
import {login,title} from './support/queue';
test('QV2-049 · dimensi, header dan gambar pada dua resolusi',async({page},info)=>{
  for(const [width,height] of [[1920,1080],[1366,768]]){
    await page.setViewportSize({width,height});await page.goto('/');
    await expect(page.locator('#connection')).toHaveText(/\bConnected\b/i);
    const header=page.locator('header').first();
    await expect(header).toBeVisible();await expect(header).not.toContainText(/Queue Display/i);
    const logo=header.locator('img').first();await expect(logo).toBeVisible();
    expect(await logo.evaluate(img=>(img as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    const a=await logo.boundingBox(),b=await page.locator('#wib').boundingBox();
    expect(a!.x+a!.width).toBeLessThanOrEqual(b!.x);expect(b!.x+b!.width).toBeLessThanOrEqual(width);
    await info.attach('monitor-'+width,{body:await page.screenshot(),contentType:'image/png'});
  }
});
test('QV2-058 · pemulihan koneksi browser',async({page,context})=>{
  await page.goto('/');const status=page.locator('#connection');await expect(status).toHaveText(/\bConnected\b/i);
  try{
    await context.setOffline(true);
    await expect(status).not.toHaveText(/\bConnected\b/i,{timeout:30000});
  }finally{await context.setOffline(false);}
  await expect(status).toHaveText(/\bConnected\b/i,{timeout:30000});
});
test(title(54),async({page,browser})=>{
  await login(page,'ADMIN');await page.goto('/admin/display-layout');
  const monitor=await browser.newPage();
  try{
    await monitor.goto('/');await expect(monitor.locator('#connection')).toHaveText(/\bConnected\b/i);
    const liveCount=await monitor.locator('#category-board').locator(':scope > *:visible').count();
    const slider=page.locator('#preview-count');
    const preview=page.frameLocator('iframe[title="Live preview of the queue monitor"]');
    await page.locator('[name=layout_mode][value=fluid]').check({force:true});
    for(const count of [1,4,8,12,16,20]){
      await slider.focus();await slider.press('Home');
      for(let i=1;i<count;i++)await slider.press('ArrowRight');
      await expect(slider).toHaveValue(String(count));
      await expect(preview.locator('#connection')).toContainText(new RegExp('\\b'+count+' open counter','i'));
    }
    await page.locator('#simulate-call').click();
    await expect(preview.locator('#category-board')).toContainText(/Called/i);
    expect(await monitor.locator('#category-board').locator(':scope > *:visible').count()).toBe(liveCount);
  }finally{await monitor.close();}
});
