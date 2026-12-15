const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium } = require('playwright');
const url = process.env.ATELIER_URL || 'http://127.0.0.1:3002';
const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';

async function main() {
  fs.mkdirSync('output/campaign', {recursive:true});
  const browser = await chromium.launch({executablePath:process.env.ATELIER_BROWSER || (fs.existsSync(chrome) ? chrome : undefined)});
  const errors = [];
  try {
    for (const [width, height] of [[390,844],[320,568],[430,932],[768,1024],[1280,800]]) {
      const page = await browser.newPage({
        viewport:{width,height}, hasTouch:true, isMobile:width < 800,
        reducedMotion:'reduce', locale:'fr-FR', serviceWorkers:'block',
      });
      page.setDefaultTimeout(7500);
      page.on('pageerror', err => errors.push(err.message));
      page.on('response', r => { if (r.status()>=400 && r.url().startsWith(url)) errors.push(r.url()); });
      // Change only the business date. Keep the browser's real animation clock across navigations.
      await page.addInitScript(() => {
        const start = Date.parse(sessionStorage.getItem('qaDay') || '2026-12-15T12:00:00+01:00');
        Date.now = () => start + performance.now();
      });
      await page.goto(url, {waitUntil:'networkidle'});
      const shot = async name => {
        await page.waitForTimeout(1000);
        await page.waitForFunction(() => Array.from(document.querySelectorAll('[role=dialog]')).every(el => +getComputedStyle(el).opacity > 0.9));
        await page.screenshot({path:'output/campaign/'+name+'-'+width+'.png'});
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      };
      await shot('home');
      const action = page.locator('.christmas-action');
      const bounds = await action.boundingBox();
      assert(bounds.y + bounds.height <= height, 'CTA too low at '+width);
      assert.equal(await page.locator('.christmas-card').count(),3);
      await page.locator('.catering-link').tap();
      await page.locator('.christmas-shortcut').waitFor();
      await shot('catalogue');
      await page.locator('.christmas-shortcut').tap();
      await page.waitForURL('**/noel.html');
      await page.locator('.home-link').tap();
      if(width <= 390) {
        const dialog = page.getByRole('dialog');
        await page.getByRole('button',{name:'Rechercher une création'}).tap();
        const field=page.getByRole('searchbox');
        await field.fill('buches de noel');
        assert.equal(await dialog.locator('.christmas-link').count(),3);
        await shot('search');
        for (const [search,name] of [['poire','L’Intense'],['douceur','La Douceur'],['ispahan','L’Ispahan']]) {
          await field.fill(search);
          await dialog.getByRole('link',{name}).waitFor();
        }
        await dialog.getByRole('link').tap();
        await page.waitForURL('**/noel.html');
        await page.locator('.home-link').tap();
        await page.getByRole('button',{name:'Votre réception',exact:true}).tap();
        await dialog.locator('.christmas-link').waitFor();
        await shot('empty');
        await page.keyboard.press('Escape');
        await dialog.waitFor({state:'hidden'});
        await page.evaluate(()=>localStorage.setItem('ek_cart',JSON.stringify([{id:'number-cake',quantity:1}])));
        await page.reload({waitUntil:'networkidle'});
        assert.equal(await page.locator('.reception-bar').count(),0);
        await page.locator('.catering-link').tap();
        await page.locator('.reception-bar button').tap();
        await dialog.getByText('Sur devis',{exact:true}).waitFor();
        await shot('quote');
        await dialog.getByRole('button',{name:'Continuer vers le devis'}).tap();
        const checkout=page.getByRole('dialog',{name:'Finaliser ma commande'});
        await checkout.getByRole('button',{name:'Demander un devis'}).waitFor();
        assert(!(await checkout.innerText()).includes('0,00'));
        await shot('form');
        await page.evaluate(()=>sessionStorage.setItem('qaDay', '2026-12-22T00:01:00+01:00'));
        await page.reload({waitUntil:'networkidle'});
        await page.locator('.hero-product').waitFor();
        await page.locator('.bao-story img').evaluateAll(imgs => Promise.all(imgs.map(img => img.decode())));
        assert.equal(await page.locator('.christmas-banner').count(),0);
        await page.getByRole('button',{name:'Menu',exact:true}).tap();
        await dialog.waitFor();
        assert.equal(await dialog.locator('.christmas-link').count(),0);
      }
      console.log(width+'px OK');
      await page.context().close();
    }
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
}
main().catch(e=>{console.error(e);process.exitCode=1;});
