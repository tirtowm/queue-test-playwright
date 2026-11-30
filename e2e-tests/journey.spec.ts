import {BrowserContext,expect,Page,test} from '@playwright/test';
import {account,activePanel,button,issue,login,openDesk,title} from './support/queue';
import {counterCategories, stationName} from './support/fixtures';
const journeyIds=[13,14,18,20,21,23,24,25,26,29,31,39,40,41,42,43,47,71];
const targetIds=[38,44,45];
for(const target of [false,true]){
 const ids=target ? targetIds : journeyIds;
 test((target?'@target ':'@journey ')+ids.map(n=>title(n).split(' ')[0]).join(' ')+' · '+(target?'aksi build target':'satu siklus lima loket'),async({browser,page},info)=>{
  test.skip(process.env.QUEUE_RUN_TRANSACTIONS!=='true','Aktifkan run transaksi di lingkungan QA khusus.');
  test.skip(target && process.env.QUEUE_RUN_TARGETS!=='true','Aktifkan sesudah PBI-1001/1002 dirilis.');
  const station=stationName;
  test.skip(!station,'Tentukan nama station khusus QA.');
  account('ADMIN');for(let n=1;n<=5;n++)account(n);
  test.setTimeout(300000);
  const contexts:BrowserContext[]=[], desks:Page[]=[],opened=new Set<number>(), issued=new Set<string>();
  const errors:string[]=[];let codeIssued=false, primaryFailed=false;
  const isolated=async()=>{const ctx=await browser.newContext();contexts.push(ctx);return ctx.newPage();};
  const kiosk=await isolated(), monitor=await isolated();
  const form=page.locator('form[data-pairing]').filter({has:page.getByText(station!,{exact:true})});
  const open=async(i:number,cat:string)=>{await openDesk(desks[i],i+1,cat);opened.add(i);};
  const ticket=async(cat:string,prefix:string)=>{const id=await issue(kiosk,cat,prefix);issued.add(id);return id;};
  const close=async(i:number)=>{await button(desks[i],'Close counter').click();await expect(desks[i].locator('#open-counter')).toBeVisible();opened.delete(i);};
  const call=async(i:number,id:string)=>{await button(desks[i],'Call next').click();await activePanel(desks[i],id,'Called');};
  const finish=async(i:number,id:string)=>{await button(desks[i],'Start service').click();await activePanel(desks[i],id,'In service');await button(desks[i],'Complete').click();await expect(desks[i].getByText('Ready to call',{exact:true})).toBeVisible();};
  try{
    await login(page,'ADMIN');
    for(let n=1;n<=5;n++){
      const row=page.getByRole('row').filter({hasText:'#'+n+' · Counter '+n});
      await expect(row,'Loket '+n+' harus Available sebelum run.').toContainText('Available');
      const p=await isolated();desks.push(p);await login(p,n);
    }
    await expect(form).toContainText('Device not paired');await expect(form).toContainText('Belum ada token aktif');
    await test.step(title(13),async()=>{
      await form.getByRole('button',{name:'Issue or replace code'}).click();
      codeIssued=true;
      await expect(form.locator('[data-active-code]')).not.toHaveText('Belum ada token aktif');
      const code=(await form.locator('[data-active-code]').innerText()).trim();
      await kiosk.goto('/kios');await kiosk.getByLabel('Pairing code').fill(code);await button(kiosk,'Connect Ticket Station').click();
      await expect(kiosk.getByText(/No counters are open/)).toBeVisible();
      await test.step(title(14),async()=>{
        const other=await isolated();await other.goto('/kios');await other.getByLabel('Pairing code').fill(code);
        await button(other,'Connect Ticket Station').click();
        await expect(other.getByLabel('Pairing code')).toBeVisible();
        await expect(other.locator('body')).toContainText(/already|another (device|browser)|in use|terhubung|digunakan/i);
      });
    });
    await test.step(title(18),async()=>{
      for(const [i,c] of counterCategories.entries())await open(i,c);
      await monitor.goto('/');await expect(monitor.locator('#connection')).toContainText(/5 open counters/i);
      for(const cat of ['Academic','Finance','Student Affairs']){
        const choice=kiosk.getByRole('button',{name:new RegExp(cat+' .*waiting','i')});
        await expect(choice).toHaveCount(1);
        await expect(choice,'Antrean awal harus kosong.').toContainText(/\b0 waiting/i);
      }
    });
    const a1=await ticket('Academic','A'),a2=await ticket('Academic','A');
    expect(Number(a2.split('-')[1])).toBe(Number(a1.split('-')[1])+1);
    if(target){
      await test.step(title(38),async()=>{await kiosk.reload();await expect(kiosk.getByText(/Take a number/)).toBeVisible();await expect.soft(kiosk.getByText(/Reprint this ticket/i)).toHaveCount(0);});
      await test.step(title(44),async()=>{
        await call(0,a1);await button(desks[0],'Start service').click();await activePanel(desks[0],a1,'In service');
        await expect(button(desks[0],'Complete and call next')).toBeVisible();
        await button(desks[0],'Complete and call next').click();await activePanel(desks[0],a2,'Called');
        await expect(monitor.locator('#category-board')).toContainText(a2);
      });
      await test.step(title(45),async()=>{await button(desks[0],'Start service').click();await activePanel(desks[0],a2,'In service');
        const combined=button(desks[0],'Complete and call next');if(await combined.isVisible())await expect(combined).toBeDisabled();
        await button(desks[0],'Complete').click();await expect(desks[0].getByText('Ready to call',{exact:true})).toBeVisible();
      });
    }else{
      const finance=await ticket('Finance','F'),student=await ticket('Student Affairs','S');
      await expect(kiosk.getByRole('button',{name:/Academic .*waiting/i})).toContainText('2 waiting');
      await call(0,a1);await call(2,finance);await call(3,student);
      await expect(monitor.locator('#category-board')).toContainText(a1);
      await expect(monitor.locator('#category-board')).toContainText(finance);
      await expect(monitor.locator('#category-board')).toContainText(student);
      await test.step(title(31)+' · tiga pasangan terjemahan',async()=>{
        for(const [en,id] of [['Academic','Akademik'],['Finance','Keuangan'],['Student Affairs','Kemahasiswaan']]){
          await expect(kiosk.getByRole('button',{name:new RegExp(en+' .*waiting','i')})).toContainText(id);
          await expect(monitor.locator('#category-board')).toContainText(id);
        }
      });
      await desks[0].reload();await activePanel(desks[0],a1,'Called');
      await button(desks[0],'Call again').click();await activePanel(desks[0],a1,'Called');
      await finish(0,a1);await expect(desks[0].getByText(a2,{exact:true})).toBeVisible();
      await test.step(title(40),async()=>{
        await Promise.all([0,1].map(i=>button(desks[i],'Call next').click()));
        const owner=async()=>{const states=await Promise.all(desks.slice(0,2).map(p=>p.locator('body').innerText()));return states.map(t=>new RegExp('ACTIVE TICKET\\s+'+a2+'\\s+Called','i').test(t));};
        await expect.poll(async()=>(await owner()).filter(Boolean).length).toBe(1);
        const i=(await owner()).indexOf(true);await button(desks[i],'Mark as no-show').click();await expect(desks[i].getByText('Ready to call',{exact:true})).toBeVisible();
      });
      await finish(2,finance);await finish(3,student);
      await test.step(title(21),async()=>{for(const cat of ['Finance','Student Affairs']){
        await desks[4].locator('#target-category').selectOption({label:cat});await expect(desks[4].locator('body')).toContainText(new RegExp('COUNTER 5\\s*·\\s*'+cat,'i'));
      }});
      const last=await ticket('Finance','F');
      await expect(button(desks[2],'Call next')).toBeVisible();
      if(await button(desks[2],'Close counter').isVisible())await expect(button(desks[2],'Close counter')).toBeDisabled();
      await call(2,last);await finish(2,last);
    }
    await page.reload();
    const serviceDate=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Jakarta',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
    await page.locator('input[name=service_date]').fill(serviceDate);
    for(const id of issued){
      await page.locator('#ticket-search').fill(id);
      const row=page.getByRole('table',{name:'Ticket history'}).getByRole('row').filter({has:page.getByRole('cell',{name:id,exact:true})}).filter({has:page.getByRole('cell',{name:serviceDate,exact:true})});
      await expect(row).toContainText(id===a2 && !target?'No-show':'Completed');
    }
    for(let i=0;i<5;i++)await close(i);
    await expect(kiosk.getByText(/No counters are open/)).toBeVisible();
    await openDesk(desks[4],1,'Academic');opened.add(4);await close(4);
  }catch(error){
    primaryFailed=true;
    throw error;
  }finally{
    // Pulihkan batch sendiri. Berhenti jika kepala FIFO dimiliki run lain.
    for(const i of [...opened]){
      const p=desks[i];
      try{
        for(let count=0;count<=issued.size;count++){
          await p.reload();
          await expect(p.locator('body')).toContainText(/Ready to call|In service|Called/i,{timeout:5000});
          const state=await p.locator('body').innerText();
          const current=state.match(/ACTIVE TICKET\s+([A-Z]+-\d+)\s+(Called|In service)/i);
          if(current){
            if(!issued.has(current[1]))break;
            await button(p,/called/i.test(current[2])?'Mark as no-show':'Complete').click();
            await expect(p.getByText('Ready to call',{exact:true})).toBeVisible();
          }else{
            const head=state.match(/Waiting tickets\s+\d+\s+([A-Z]+-\d+)/i)?.[1];
            if(!head || !issued.has(head))break;
            await call(i,head);
            await button(p,'Mark as no-show').click();
            await expect(p.getByText('Ready to call',{exact:true})).toBeVisible();
          }
        }
      }catch(e){errors.push('Periksa antrean QA petugas '+(i+1)+': '+String(e));}
    }
    for(const i of opened){
      try{
        const p=desks[i];await p.reload();
        await expect(p.locator('body')).toContainText(/Ready to call|In service|Called/i,{timeout:5000});
        if(await button(p,'Close counter').isVisible() && await button(p,'Close counter').isEnabled())await close(i);
        else errors.push('Periksa sesi petugas '+(i+1)+'; masih ada tiket atau aksi Close belum tersedia.');
      }catch(e){errors.push('Pemulihan petugas '+(i+1)+': '+String(e));}
    }
    if(codeIssued){
      try{await page.goto('/admin/operasional');if((await form.innerText()).includes('Device paired'))await form.getByRole('button',{name:'Release device'}).click();
        await form.getByRole('button',{name:'Revoke code'}).click();await page.reload();await expect(form).toContainText('Belum ada token aktif');
      }catch(e){errors.push('Periksa pairing station QA: '+String(e));}
    }
    await info.attach('rekonsiliasi-run',{body:JSON.stringify({tickets:[...issued],cleanup:errors},null,2),contentType:'application/json'});
    await Promise.all(contexts.map(ctx=>ctx.close()));
    if(errors.length && !primaryFailed)throw Error(errors.join('\n'));
  }
 });
}

