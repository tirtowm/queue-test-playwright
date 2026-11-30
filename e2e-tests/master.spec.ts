import {expect,test} from '@playwright/test';
import {login,title} from './support/queue';
test(title(9)+' · persistensi terjemahan dan prefix',async({page})=>{
  test.skip(process.env.QUEUE_RUN_TRANSACTIONS!=='true','Mengubah terjemahan Academic sementara; gunakan lingkungan QA.');
  await login(page,'ADMIN');await page.goto('/admin/service-categories');
  const form=(name:string)=>page.locator('form').filter({has:page.locator('input[name=name][value="'+name+'"]')});
  for(const [en,id,prefix] of [['Academic','Akademik','A'],['Finance','Keuangan','F'],['Student Affairs','Kemahasiswaan','S']]){
    await expect(form(en).locator('input[name=name_id]')).toHaveValue(id);await expect(form(en).locator('input[name=prefix]')).toHaveValue(prefix);
  }
  const academic=form('Academic'),field=academic.locator('[name=name_id]'),original=await field.inputValue(),newValue=original+' QA '+Date.now();
  async function save(value:string){
    await field.fill(value);await academic.getByRole('button',{name:'Save changes'}).click();
    await page.waitForLoadState('domcontentloaded');await page.reload();await expect(field).toHaveValue(value);
  }
  try{await save(newValue);}finally{await save(original);}
});
