import {expect,test} from '@playwright/test';
import {login,title} from './support/queue';
test(title(3),async({page})=>{
  const index=Number(process.env.QUEUE_NONADMIN_INDEX);
  test.skip(!Number.isInteger(index)||index<1||index>5,'Pilih indeks petugas yang diketahui tanpa izin admin.');
  await login(page,index);await page.goto('/admin/service-categories');
  await expect(page.getByRole('button',{name:'Save changes'})).toHaveCount(0);
  await expect(page.locator('body')).toContainText(/forbidden|unauthorized|403|sign.in|permission|akses|Counter Service/i);
});
test('QV2-062 · urutan segmen, handler dan kolom riwayat',async({page})=>{
  await login(page,'ADMIN');
  const headings=['Sound settings','Counter and Device Pairings','Ticket Stations','Session recovery','Ticket history'];
  for(const width of [1280,768]){
    await page.setViewportSize({width,height:900});
    const text=await page.locator('main').innerText();const positions=headings.map(h=>text.indexOf(h));
    expect(positions.every(i=>i>=0)).toBe(true);expect(positions).toEqual([...positions].sort((a,b)=>a-b));
    const table=page.locator('table').filter({has:page.getByRole('columnheader',{name:'Nama Petugas'})});
    await expect(table.getByRole('columnheader',{name:'Service date'})).toBeVisible();
    const rows=table.locator('tbody tr');
    for(const row of await rows.all()){
      const cells=row.locator('td');if(await cells.count()<5)continue;
      if(await cells.nth(2).innerText()==='Waiting')await expect(cells.nth(3)).toHaveText(/\S/);
    }
  }
});
test(title(63)+' · dua baris recovery',async({page})=>{
  await login(page,'ADMIN');
  await expect(page.getByText('Session recovery',{exact:true}).first()).toBeVisible();
  const forms=page.locator('form[action$="/takeover"]');test.skip(await forms.count()<2,'Siapkan dua sesi QA untuk perbandingan baris.');
  for(const width of [1366,1024]){
    await page.setViewportSize({width,height:768});
    for(const field of ['input[name=reason]','button[type=submit]','button[formaction$="/close"]']){
      const a=await forms.nth(0).locator(field).boundingBox(),b=await forms.nth(1).locator(field).boundingBox();
      expect(a).not.toBeNull();expect(b).not.toBeNull();
      expect(Math.abs(a!.x-b!.x),'Selisih posisi kolom '+field).toBeLessThanOrEqual(4);
    }
  }
});

