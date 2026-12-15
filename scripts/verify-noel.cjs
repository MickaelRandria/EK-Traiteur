const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const output = path.resolve(__dirname, '../output/noel');
const base = process.env.ATELIER_URL || 'http://127.0.0.1:3002';

async function main() {
  fs.mkdirSync(output, {recursive: true});
  const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
  const browser = await chromium.launch({
    executablePath: process.env.ATELIER_BROWSER || (fs.existsSync(chrome) ? chrome : undefined),
    args: ['--enable-unsafe-swiftshader']
  });
  const errors = [];
  try {
    for (const width of [390, 320, 430, 1280]) {
      const mobile = width < 700;
      const ctx = await browser.newContext({
        viewport: {width, height: width === 320 ? 640 : 844},
        hasTouch: true, isMobile: mobile, reducedMotion: 'reduce', locale: 'fr-FR'
      });
      const p = await ctx.newPage();
      await p.addInitScript(() => {
        Date.now = () => Date.parse('2026-12-15T12:00:00+01:00') + performance.now();
      });
      p.setDefaultTimeout(9000);
      p.on('pageerror', error => errors.push(error.message));
      await p.addInitScript(() => {
        if (!localStorage.getItem('ek_cart')) localStorage.setItem('ek_cart', JSON.stringify([{id:'bao-poulet',quantity:30}]));
      });
      const checkSize = async () => assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      const shot = async name => p.screenshot({path: path.join(output, name+'-'+width+'.png')});
      await p.goto(base, {waitUntil:'networkidle'});
      const pwa = await p.evaluate(() => 'serviceWorker' in navigator);
      if (pwa) await p.waitForFunction(() => !!navigator.serviceWorker.controller);
      await checkSize();
      await shot('accueil');
      const cart = await p.evaluate(() => localStorage.getItem('ek_cart'));
      assert.equal(JSON.parse(cart)[0].quantity,30);
      await p.locator('.christmas-banner').tap();
      await p.waitForURL('**/noel.html');
      await p.locator('.sheet img').first().evaluate(img => img.decode());
      await checkSize();
      await shot('carte');
      if (mobile) await p.getByRole('button',{name:'Voir les croquis'}).tap();
      await p.locator('.label').nth(1).tap();
      await p.locator('.pin[aria-pressed=true]').waitFor();
      await p.waitForTimeout(380);
      assert.equal(await p.locator('.note-sheet strong').innerText(), 'Insert poire');
      await checkSize();
      await shot('coupe');
      await p.locator('.close').tap();
      await p.locator('.home-link').tap();
      await p.locator('.christmas-banner').waitFor();
      assert.equal(await p.evaluate(() => localStorage.getItem('ek_cart')),cart);
      await p.getByRole('button', {name:'Menu',exact:true}).tap();
      const access = p.getByRole('dialog').getByRole('link',{name:'Bûches de Noël'});
      await access.waitFor();
      await p.waitForTimeout(550);
      await shot('menu');
      if (pwa) await ctx.setOffline(true);
      await access.tap();
      await p.waitForURL('**/noel.html');
      await p.reload();
      await p.locator('.cake').first().tap();
      await p.locator('.space canvas').waitFor();
      await p.locator('.buy button').tap();
      assert.equal(await p.locator('.total strong').innerText(), '40 €');
      await ctx.close();
      console.log(width+'px : accueil, croquis 3D, retour, panier, menu, réservation'+(pwa?' et accès hors ligne':'')+' OK');
    }
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
