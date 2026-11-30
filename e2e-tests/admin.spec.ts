import {expect,test} from '@playwright/test';
import {login,title} from './support/queue';
test.beforeEach(async({page})=>login(page,'ADMIN'));
test(title(50),async({page})=>{
  await expect(page.getByText('Sound settings',{exact:true}).first()).toBeVisible();
  await page.goto('/');await expect(page.locator('#wib')).toBeVisible();
  await expect(page.getByText(/staff sign in|sound on\/off/i)).toHaveCount(0);
});
test('Master kategori · pemetaan baseline QV2',async({page})=>{
  await page.goto('/admin/service-categories');
  for(const [en,id,prefix] of [['Academic','Akademik','A'],['Finance','Keuangan','F'],['Student Affairs','Kemahasiswaan','S']]){
    const form=page.locator('form').filter({has:page.locator('input[name=name][value="'+en+'"]')});
    await expect(form.locator('input[name=name_id]')).toHaveValue(id);
    await expect(form.locator('input[name=prefix]')).toHaveValue(prefix);
  }
});
test(title(55),async({page})=>{
  await page.goto('/admin/display-layout');
  await page.locator('[name=layout_mode][value=fluid]').check({force:true});
  await page.locator('#preview-tv').click();await expect(page.locator('#exit-tv')).toBeVisible();
  for (const size of [{width:1366,height:768},{width:1920,height:1080}]){
    await page.setViewportSize(size);
    const frame=page.frameLocator('iframe:visible').last();
    await expect(frame.locator('#connection')).toBeVisible();
    await expect.poll(()=>frame.locator('html').evaluate(el=>el.scrollWidth<=el.clientWidth+1 && el.scrollHeight<=el.clientHeight+1)).toBe(true);
  }
  await page.locator('#exit-tv').click();await expect(page.locator('#exit-tv')).toBeHidden();
});
test('Konfigurasi pagination · batas interval dan kapasitas',async({page})=>{
  await page.goto('/admin/display-layout');
  const interval=page.locator('[name=slide_seconds]'), cap=page.locator('[name=cards_per_page]');
  await expect(interval).toHaveAttribute('min','3');await expect(interval).toHaveAttribute('max','30');
  await expect(cap).toHaveAttribute('max','6');
});
test('Operations · konfigurasi audio dan riwayat',async({page})=>{
  for(const label of ['Sound settings','Counter and Device Pairings','Ticket Stations','Session recovery','Ticket history']){
    await expect(page.getByText(label,{exact:true}).first()).toBeVisible();
  }
  await expect(page.getByRole('columnheader',{name:'Nama Petugas'})).toBeVisible();
});

