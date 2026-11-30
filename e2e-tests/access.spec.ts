import { expect, test } from '@playwright/test';
import { login, title } from './support/queue';
test('@public Monitor tersambung dan jam WIB tampil',async({page})=>{
  await page.goto('/');
  await expect(page.locator('#connection')).toContainText(/\bconnected\b/i);
  await expect(page.locator('#wib')).toContainText(/\d{2}:\d{2}/);
});
test('@public Kios baru meminta pairing',async({page})=>{
  await page.goto('/kios');
  await expect(page.getByLabel('Pairing code')).toBeVisible();
  await expect(page.getByRole('button',{name:'Connect Ticket Station'})).toBeVisible();
});
test('@public '+title(2),async({page})=>{
  await page.goto('/petugas');
  await page.getByLabel(/username or email/i).fill('qa-invalid-queue');
  await page.getByLabel(/^password$/i).fill('invalid-for-negative-test');
  await page.getByRole('button',{name:'Sign in',exact:true}).click();
  await expect(page.getByRole('button',{name:'Sign in',exact:true})).toBeVisible();
  await expect(page.locator('#open-counter')).toHaveCount(0);
  await expect(page.locator('body')).toContainText(/invalid|incorrect|failed|wrong|gagal|salah|tidak valid|do not match|not match|not recognized|credentials/i);
});
test(title(1),async({browser})=>{
  const contexts=[];
  const identities:string[]=[];
  try {
    for(let i=1;i<=5;i++){
      const ctx=await browser.newContext();contexts.push(ctx);
      const page=await ctx.newPage();await login(page,i);
      await expect(page.locator('#open-counter')).toBeVisible();
      const text=await page.locator('body').innerText();
      const identity=text.match(/([^\n]+)\nSign out/i)?.[1]?.trim();
      expect(identity,'Identitas petugas sebelum tautan Sign out').toBeTruthy();
      identities.push(identity!);
    }
    expect(new Set(identities).size).toBe(5);
    for(const [index,ctx] of contexts.entries()){
      const p=ctx.pages()[0];await p.reload();await expect(p.locator('#open-counter')).toBeVisible();
      await expect(p.getByText(identities[index],{exact:true}).first()).toBeVisible();
    }
  } finally {await Promise.all(contexts.map(ctx=>ctx.close()));}
});
test(title(4),async({page})=>{
  await page.goto('/');await expect(page.locator('#connection')).toBeVisible();
  await expect(page.getByRole('link',{name:/staff sign in/i})).toHaveCount(0);
  await login(page,1);await page.getByText(/sign out/i).first().click();
  await page.goto('/petugas');await expect(page.getByLabel(/^password$/i)).toBeVisible();
});
test('@public Monitor bebas kontrol operator',async({page})=>{
  await page.goto('/');await expect(page.locator('#fullscreen')).toBeVisible();
  await expect(page.getByRole('button',{name:/sign in|sound on|sound off/i})).toHaveCount(0);
});

