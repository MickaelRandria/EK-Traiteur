import { build } from "esbuild";
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { existsSync } from "node:fs";
import { BlobPreconditionFailedError } from "@vercel/blob";
const cakesHeldAfterWish = () => rows.filter(o => o.kind === "noel" && o.status !== "cancelled")
  .reduce((n, o) => n + o.items.reduce((a, i) => a + i.quantity, 0), 0);

await mkdir("output", {recursive: true});
await build({entryPoints:["api/reservations.ts"], bundle:true, platform:"node", format:"esm",
  packages:"external", outfile:"output/test-api.mjs"});
const { handle } = await import("../output/test-api.mjs");
let rows = [], version = 0;
const read = async () => ({orders: structuredClone(rows), etag:String(version)});
const write = async (orders, etag) => { assert.equal(etag, String(version++)); rows = orders; };
const key = randomBytes(18).toString("base64url");
process.env.ENA_ADMIN_SHA256 = createHash("sha256").update(key).digest("hex");
const now = Date.parse("2026-12-15T08:00:00Z");
function request(method, data, admin=false, time=now, ip="") {
  return handle(new Request("https://example.test/api/reservations", {
    method, headers:{"content-type":"application/json",authorization:admin ? "Bearer " + key : "",
      ...(ip && {"x-real-ip":ip})},
    body:JSON.stringify(data),
  }),read,write,time);
}
for (const method of ["GET","PATCH","DELETE"]) assert.equal((await request(method)).status,401);
const cake = {name:"Test Ena", phone:"0600000000", counts:[1,0,1],kind:"noel", delivery:false,
  requestId:"a".repeat(32), total:1};
for (const invalid of [{counts:[0,0,0]},{counts:[1,-1,2]}, {delivery:true},{phone:"0"}])
  assert.equal((await request("POST",{...cake,...invalid})).status,400);
assert.equal((await request("POST",cake,false,Date.parse("2026-12-21T23:00:00Z"))).status,410);
const result = await (await request("POST",cake)).json();
assert.deepEqual(Object.keys(result),["reference","total"]);
assert.deepEqual(await (await request("POST",cake)).json(), result);
assert.equal(rows.length,1);
assert.equal(rows[0].total,76); // 40 + 36 (2ᵉ à −10 %), le total envoyé par le client est ignoré
assert.equal(rows[0].phone,"+33600000000");
const classic = {...cake, requestId:"b".repeat(32), kind:"traiteur",date:"2026-12-20",
  items:[{id:"bao-poulet",quantity:30}],event:{guests:15,occasion:"mariage",format:"dinatoire"}};
assert.equal((await request("POST",{...classic,date:"2026-12-15"})).status,400);
assert.equal((await request("POST",{...classic,items:[{id:"bao-poulet",quantity:1}]})).status,400);
assert.equal((await request("POST",classic)).status,201);
assert.equal(rows[0].total,48);
assert.equal((await request("PATCH",{...result,status:"confirmed"},true)).status,200);
assert.equal(rows[1].status,"confirmed");
assert.equal((await request("DELETE",result,true)).status,200);
assert.equal(rows.length,1);
const saved = structuredClone(rows);
const post = async (data, ip) => (await request("POST", data, false, now, ip)).json();
const trio = {...cake, phone:"+33 6 11 22 33 44", counts:[1,1,1], requestId:"c".repeat(32)};
let r = await post(trio);
assert.equal(r.total, 116); // 40 + 36 + 40
r = await post({...trio, phone:"06.11.22.33.44", requestId:"d".repeat(32)});
assert.equal(r.total, 116);
r = await post({...trio, phone:"0033611223344", counts:[2,0,0], requestId:"e".repeat(32)});
assert.equal(r.total, 76);
assert.equal((await request("POST",{...trio, phone:"+330611223344", requestId:"9".repeat(32)})).status, 429);
const solo = {...cake, phone:"0622222222", counts:[0,1,0], requestId:"f".repeat(32)};
const first = await post(solo);
assert.equal(first.total, 40);
await request("PATCH", {reference:first.reference, status:"cancelled"}, true);
r = await post({...solo, requestId:"1".repeat(32)});
assert.equal(r.total, 40);
r = await post({...solo, counts:[2,2,0], requestId:"2".repeat(32)});
assert.equal(r.total, 156); // 40 + 36 + 40 + 40
// Libère le stock entre deux scénarios de prix (15 bûches au total).
const free = () => rows.forEach(o => { if (o.kind === "noel") o.status = "cancelled"; });
free();
const address = "1 rue Exemple, Bordeaux";
r = await post({...solo, phone:"0633333333", counts:[1,1,1], delivery:true, address, requestId:"7".repeat(32)});
assert.equal(r.total, 116); // dès 3 bûches, livraison offerte
r = await post({...solo, phone:"0644444444", counts:[0,2,0], delivery:true, address, requestId:"8".repeat(32)});
assert.equal(r.total, 81); // 40 + 36 + 5 de livraison
free();
for (let i = 0; i < 6; i++)
  assert.equal((await request("POST",{...cake, phone:"070000000"+i, requestId:(i+3)+"0".repeat(31)},false,now,"203.0.113.7")).status, 201);
assert.equal((await request("POST",{...cake, phone:"0700000009", requestId:"b0".repeat(16)},false,now,"203.0.113.7")).status, 429);
assert.equal((await request("POST",{...cake, phone:"0700000009", requestId:"b0".repeat(16)},false,now,"198.51.100.4")).status, 201);
const listed = await (await request("GET", undefined, true)).json();
assert.ok(listed.orders.every(o => !("source" in o) && !("requestId" in o)));
assert.ok(rows.some(o => o.source));

// Stock de 15 bûches et 24 décembre fermé au traiteur.
rows = [];
const stock = async () => (await handle(new Request("https://example.test/api/reservations?remaining"),read,write,now)).json();
assert.deepEqual(await stock(), {remaining:15}); // aucune donnée client, sans code
const all = {...cake, phone:"0655555555", counts:[5,5,5], requestId:"5a".repeat(16)};
const big = await request("POST", all);
assert.equal(big.status, 201); // une personne peut prendre les 15
const bigReceipt = await big.json();
// Envies galette / crêpes : seulement avec la bonne référence et le bon requestId.
const wish = data => request("POST", {reference:bigReceipt.reference, requestId:all.requestId, interests:["galette"], ...data});
assert.equal((await wish({requestId:"5b".repeat(16)})).status, 404);
assert.equal((await wish({reference:"EK-0000000000"})).status, 404);
for (const interests of [[], ["pizza"], ["galette","galette"], "galette", [1]])
  assert.equal((await wish({interests})).status, 400);
assert.equal((await wish({interests:["crepes","galette"]})).status, 200);
assert.deepEqual(rows.find(o => o.reference === bigReceipt.reference).interests, ["galette","crepes"]);
assert.equal(cakesHeldAfterWish(), 15); // la réponse ne touche pas au stock
assert.deepEqual(await stock(), {remaining:0});
let refused = await request("POST", {...cake, phone:"0656565656", counts:[1,0,0], requestId:"5b".repeat(16)});
assert.equal(refused.status, 409);
assert.deepEqual(await refused.json(), {error:"Les 15 bûches de Noël sont toutes réservées.", remaining:0});
assert.deepEqual(await (await request("POST", all)).json(), bigReceipt); // un renvoi garde sa référence
assert.equal((await request("POST",{...classic, phone:"0657575757", requestId:"5c".repeat(16)})).status, 201); // traiteur ouvert
refused = await request("POST",{...classic, phone:"0658585858", date:"2026-12-24", requestId:"5d".repeat(16)});
assert.equal(refused.status, 400);
assert.match((await refused.json()).error, /24 décembre/);
await request("PATCH", {reference:bigReceipt.reference, status:"cancelled"}, true);
assert.deepEqual(await stock(), {remaining:15}); // une annulation rouvre les places
const most = await (await request("POST", {...all, phone:"0659595959", counts:[5,5,4], requestId:"5e".repeat(16)})).json();
refused = await request("POST", {...cake, phone:"0650505050", counts:[2,0,0], requestId:"5f".repeat(16)});
assert.equal(refused.status, 409);
assert.equal((await refused.json()).error, "Il ne reste que 1 bûche.");
let r2 = await request("PATCH", {reference:bigReceipt.reference, status:"confirmed"}, true);
assert.equal(r2.status, 409); // réactiver une demande annulée alors que c’est complet
assert.match((await r2.json()).error, /15 bûches et il en reste 1/);
// Deux demandes simultanées pour la dernière bûche : une seule passe.
const pause = () => new Promise(resolve => setTimeout(resolve, 5));
const slowRead = async () => { const state = await read(); await pause(); return state; };
const strictWrite = async (orders, etag) => {
  await pause();
  if (etag !== String(version)) throw new BlobPreconditionFailedError();
  version++; rows = orders;
};
const race = await Promise.all(["0661616161","0662626262"].map((phone, i) =>
  handle(new Request("https://example.test/api/reservations", {method:"POST", headers:{"content-type":"application/json"},
    body:JSON.stringify({...cake, phone, counts:[0,1,0], requestId:(i ? "6b" : "6a").repeat(16)})}), slowRead, strictWrite, now)));
assert.deepEqual(race.map(res => res.status).sort(), [201, 409]);
assert.deepEqual(await stock(), {remaining:0});
assert.ok(most.reference);
rows = saved;
console.log("API: auth, validation, cutoff, price, retries, status, deletion OK");
console.log("Offre: 2ᵉ bûche −10 %, 4ᵉ bûche, livraison offerte dès 3, limites OK");
console.log("Envies: mauvaise référence ou requestId refusés, valeurs contrôlées OK");
console.log("Stock: 15 en une demande, 16ᵉ refusée, renvoi, annulation, réactivation, concurrence, traiteur le 24 OK");

const chrome = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const browser = await chromium.launch({executablePath:process.env.ATELIER_BROWSER || (existsSync(chrome)?chrome:undefined),
  args:["--enable-unsafe-swiftshader"]});
try {
  const page = await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,serviceWorkers:"block"});
  page.setDefaultTimeout(7500);
  const base = process.env.ATELIER_URL || "http://127.0.0.1:3002";
  if(!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(base)) throw Error("Local test only");
  await page.route("**/api/reservations*",async route=>{
    const req=route.request();
    const res=await handle(new Request(req.url(), {method:req.method(),headers:req.headers(),body:req.postData()}),read,write,now);
    await route.fulfill({status:res.status,contentType:"application/json",body:await res.text()});
  });
  await page.addInitScript(baseTime => { Date.now = () => baseTime + performance.now(); }, now);
  await page.goto(base+"/noel.html");
  await page.waitForTimeout(1000);
  const cdp=await page.context().newCDPSession(page);
  const touch=(type,x,y)=>cdp.send("Input.dispatchTouchEvent",{type,touchPoints:x?[{x,y}]:[]});
  for(let i=0;i<10;i++){
    const dir = i%2 ? 1 : -1;
    const steps = i%3 === 0 ? 9 : 3;
    await touch("touchStart",205,375);
    for(let n=1;n<=steps;n++){
      await touch("touchMove",205+dir*n*56/steps,375+n*16/steps);
      await page.waitForTimeout(steps===9 ? 40 : 10);
    }
    await touch("touchEnd");
    await page.locator("section.current").filter({has:page.locator(i%2 ? ".cake" : ".label")}).waitFor();
    await page.locator(i%2 ? "section:first-child.current" : "section:nth-child(2).current").waitFor();
    assert.equal(await page.locator("dialog").count(),0);
  }
  console.log("10/10 touch swipes, both directions, slow and fast, with animation OK");
  await page.locator("nav button").tap();
  await page.locator("section:nth-child(2).current").waitFor();
  await page.locator("nav button").tap();
  await page.locator("section:first-child.current").waitFor();
  await page.locator(".reserve").tap();
  await page.locator(".step button").nth(1).tap();
  await page.locator(".handover label").nth(1).tap();
  await page.locator("[name=address]").fill("1 rue Exemple, Bordeaux");
  await page.locator("[name=name]").fill("Test Livraison");
  await page.locator("[name=phone]").fill("0600000000");
  await page.screenshot({path:"output/booking.png"});
  await page.locator("button[type=submit]").tap();
  await page.locator(".receipt").waitFor();
  assert.equal(rows[0].total,45); // 1 bûche + livraison
  const like = page.locator(".interests button");
  assert.equal(await like.isDisabled(), true); // rien de coché d’avance
  await page.locator(".interests label", {hasText:"Une galette"}).tap();
  await like.tap();
  await page.getByText("Merci pour votre avis !").waitFor();
  assert.deepEqual(rows[0].interests, ["galette"]);
  // Complet : la carte reste consultable, le formulaire ne s’ouvre plus.
  const before = rows;
  rows = [{...rows[0], reference:"EK-PLEIN", items:[{name:"L’Intense", quantity:15}], status:"confirmed"}, ...rows];
  await page.goto(base+"/noel.html");
  await page.locator(".reserve", {hasText:"Complet pour Noël 2026"}).waitFor();
  await page.locator(".reserve").tap();
  await page.locator("#modal-title", {hasText:"Complet pour Noël 2026"}).waitFor();
  assert.equal(await page.locator("form .step").count(), 0);
  await page.screenshot({path:"output/complet.png"});
  rows = before;
  await page.goto(base+"/ena.html");
  await page.locator("input").fill(key);
  await page.locator("form button").tap();
  await page.locator("article").first().waitFor();
  assert.equal(await page.locator("article").count(),2);
  assert.match(await page.locator(".wishes").innerText(), /Galette : 1 · Crêpes : 0/);
  assert.match(await page.locator("article").first().innerText(), /Avis : intéressé par galette/);
  assert.match(await page.locator(".stock").innerText(), /1 sur 15 bûches réservées[\s\S]*dont 1 à confirmer · 14 restantes/);
  await page.locator("article select").first().selectOption("confirmed");
  await page.locator("aside").first().waitFor();
  assert.match(await page.locator(".stock").innerText(), /dont 0 à confirmer/);
  assert.match(await page.locator("article").first().innerText(), /Traiteur[\s\S]*À confirmer/); // à confirmer en premier
  assert.match(await page.locator("article").first().innerText(), /Même numéro/);
  assert.match(await page.locator("article").first().innerText(), /06 00 00 00 00/);
  await page.screenshot({path:"output/inbox.png"});
  // Actualisation automatique : une demande arrive pendant que la page est ouverte.
  assert.equal((await request("POST",{...cake, phone:"0612121212", counts:[0,2,0], requestId:"7c".repeat(16)})).status, 201);
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await page.getByText("1 nouvelle demande").waitFor();
  assert.equal(await page.locator("article").count(),3);
  assert.match(await page.locator("article").first().innerText(), /0612|06 12 12 12 12/);
  assert.match(await page.locator(".stock").innerText(), /3 sur 15[\s\S]*dont 2 à confirmer/);
  await page.locator("nav button").last().tap();
  assert.equal(await page.locator("article").count(),1);
  assert.match(await page.locator("article").innerText(),/48,00/);
  console.log("Tap, delivery, receipt, admin sign-in, filters and quantities OK");
  console.log("Demandes: compteur sur 15, à confirmer en premier, actualisation automatique OK");
  console.log("Sondage: facultatif, galette enregistrée, total sur la page des demandes OK");
} finally { await browser.close(); }
