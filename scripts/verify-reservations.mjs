import { build } from "esbuild";
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { existsSync } from "node:fs";
const cakesHeldAfterWish = () => rows.filter(o => o.kind === "noel" && o.status !== "cancelled")
  .reduce((n, o) => n + o.items.reduce((a, i) => a + i.quantity, 0), 0);

await mkdir("output", {recursive: true});
await build({entryPoints:["api/reservations.ts"], bundle:true, platform:"node", format:"esm",
  packages:"external", outfile:"output/test-api.mjs"});
const { handle } = await import("../output/test-api.mjs");
await build({entryPoints:["api/stats.ts"], bundle:true, platform:"node", format:"esm",
  packages:"external", outfile:"output/test-stats.mjs"});
const stats = await import("../output/test-stats.mjs");
let statsData, statsVersion = 0;
const statsRead = async () => ({stats: structuredClone(statsData), etag: statsData ? String(statsVersion) : undefined});
const statsWrite = async (data, etag) => { assert.equal(etag, statsData ? String(statsVersion) : undefined); statsVersion++; statsData = data; };
const statsRequest = (method, body, admin=false, extra={}) => stats.handle(new Request("https://example.test/api/stats", {
  method, headers:{"content-type":"application/json", authorization: admin ? "Bearer " + key : "", ...extra},
  body: method === "POST" ? JSON.stringify(body) : undefined}), statsRead, statsWrite, now);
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
assert.equal(rows[0].total,80); // 2 × 40, sans remise ; le total envoyé par le client est ignoré
assert.equal(rows[0].phone,"+33600000000");
const classic = {...cake, requestId:"b".repeat(32), kind:"traiteur",date:"2026-12-20",
  items:[{id:"bao-poulet",quantity:30}],event:{guests:15,occasion:"mariage",format:"dinatoire"}};
assert.equal((await request("POST",{...classic,date:"2026-12-15"})).status,400);
assert.equal((await request("POST",{...classic,items:[{id:"bao-poulet",quantity:1}]})).status,400);
assert.equal((await request("POST",classic)).status,201);
assert.equal(rows[0].total,48);
assert.equal((await request("PATCH",{...result,status:"confirmed"},true,now+90*60000)).status,200);
assert.equal(rows[1].status,"confirmed");
assert.equal(rows[1].answered, now+90*60000); // heure de la première réponse d’Ena
assert.equal((await request("PATCH",{...result,status:"pending"},true,now+99*60000)).status,200);
assert.equal(rows[1].answered, now+90*60000); // une seule fois
const tagged = {...cake, phone:"0699999999", requestId:"9".repeat(32), counts:[0,1,0]};
assert.equal((await request("POST",{...tagged, channel:"insta"})).status,201);
assert.equal(rows[0].channel,"insta");
assert.equal((await request("POST",{...tagged, requestId:"8".repeat(32), channel:"pirate"})).status,201);
assert.equal(rows[0].channel,undefined); // canal inconnu ignoré
rows.splice(0,2);
assert.equal((await request("DELETE",result,true)).status,200);
assert.equal(rows.length,1);
const saved = structuredClone(rows);
const post = async (data, ip) => (await request("POST", data, false, now, ip)).json();
const trio = {...cake, phone:"+33 6 11 22 33 44", counts:[1,1,1], requestId:"c".repeat(32)};
let r = await post(trio);
assert.equal(r.total, 120); // 3 × 40
r = await post({...trio, phone:"06.11.22.33.44", requestId:"d".repeat(32)});
assert.equal(r.total, 120);
r = await post({...trio, phone:"0033611223344", counts:[2,0,0], requestId:"e".repeat(32)});
assert.equal(r.total, 80);
assert.equal((await request("POST",{...trio, phone:"+330611223344", requestId:"9".repeat(32)})).status, 429);
const solo = {...cake, phone:"0622222222", counts:[0,1,0], requestId:"f".repeat(32)};
const first = await post(solo);
assert.equal(first.total, 40);
await request("PATCH", {reference:first.reference, status:"cancelled"}, true);
r = await post({...solo, requestId:"1".repeat(32)});
assert.equal(r.total, 40);
r = await post({...solo, counts:[2,2,0], requestId:"2".repeat(32)});
assert.equal(r.total, 160); // 4 × 40
// Libère le stock entre deux scénarios de prix (15 bûches au total).
const free = () => rows.forEach(o => { if (o.kind === "noel") o.status = "cancelled"; });
free();
const address = "1 rue Exemple, Bordeaux";
r = await post({...solo, phone:"0633333333", counts:[1,1,1], delivery:true, address, requestId:"7".repeat(32)});
assert.equal(r.total, 120); // dès 3 bûches, livraison offerte
r = await post({...solo, phone:"0644444444", counts:[0,2,0], delivery:true, address, requestId:"8".repeat(32)});
assert.equal(r.total, 85); // 2 × 40 + 5 de livraison
free();
for (let i = 0; i < 6; i++)
  assert.equal((await request("POST",{...cake, phone:"070000000"+i, requestId:(i+3)+"0".repeat(31)},false,now,"203.0.113.7")).status, 201);
assert.equal((await request("POST",{...cake, phone:"0700000009", requestId:"b0".repeat(16)},false,now,"203.0.113.7")).status, 429);
assert.equal((await request("POST",{...cake, phone:"0700000009", requestId:"b0".repeat(16)},false,now,"198.51.100.4")).status, 201);
const listed = await (await request("GET", undefined, true)).json();
assert.ok(listed.orders.every(o => !("source" in o) && !("requestId" in o)));
assert.ok(rows.some(o => o.source));

// Stock de 15 bûches : seules les demandes acceptées comptent, rien n’est bloqué. 24 décembre fermé au traiteur.
rows = [];
const stock = async () => (await handle(new Request("https://example.test/api/reservations?remaining"),read,write,now)).json();
assert.deepEqual(await stock(), {remaining:15}); // aucune donnée client, sans code
const all = {...cake, phone:"0655555555", counts:[5,5,5], requestId:"5a".repeat(16)};
const big = await request("POST", all);
assert.equal(big.status, 201); // une personne peut prendre les 15
const bigReceipt = await big.json();
assert.deepEqual(await stock(), {remaining:15}); // à confirmer : ne compte pas encore
// Envies : seulement avec la bonne référence et le bon requestId.
const wish = data => request("POST", {reference:bigReceipt.reference, requestId:all.requestId, interests:["paques"], ...data});
assert.equal((await wish({requestId:"5b".repeat(16)})).status, 404);
assert.equal((await wish({reference:"EK-0000000000"})).status, 404);
for (const interests of [[], ["pizza"], ["galette"], ["paques","paques"], "paques", [1]])
  assert.equal((await wish({interests})).status, 400);
assert.equal((await wish({interests:["anniversaires","saint-valentin"]})).status, 200);
assert.deepEqual(rows.find(o => o.reference === bigReceipt.reference).interests, ["saint-valentin","anniversaires"]);
assert.equal(cakesHeldAfterWish(), 15); // la réponse ne touche pas aux quantités
assert.equal((await request("PATCH", {reference:bigReceipt.reference, status:"confirmed"}, true)).status, 200);
assert.deepEqual(await stock(), {remaining:0}); // Ena accepte : le compteur descend
const extra = await request("POST", {...cake, phone:"0656565656", counts:[1,0,0], requestId:"5b".repeat(16)});
assert.equal(extra.status, 201); // au-delà de 15 : la demande arrive quand même
const extraReceipt = await extra.json();
assert.equal((await request("PATCH", {reference:extraReceipt.reference, status:"confirmed"}, true)).status, 200); // Ena peut en accepter plus
assert.deepEqual(await stock(), {remaining:0});
assert.deepEqual(await (await request("POST", all)).json(), bigReceipt); // un renvoi garde sa référence
assert.equal((await request("POST",{...classic, phone:"0657575757", requestId:"5c".repeat(16)})).status, 201); // traiteur ouvert
let refused = await request("POST",{...classic, phone:"0658585858", date:"2026-12-24", requestId:"5d".repeat(16)});
assert.equal(refused.status, 400);
assert.match((await refused.json()).error, /24 décembre/);
await request("PATCH", {reference:bigReceipt.reference, status:"cancelled"}, true);
assert.deepEqual(await stock(), {remaining:14}); // une annulation rouvre les places
await request("PATCH", {reference:extraReceipt.reference, status:"pending"}, true);
assert.deepEqual(await stock(), {remaining:15});
rows = saved;
console.log("API: auth, validation, cutoff, price, retries, status, deletion OK");
console.log("Prix: 40 € la bûche sans remise, livraison offerte dès 3, limites OK");
console.log("Envies: mauvaise référence ou requestId refusés, valeurs contrôlées OK");
// Compteurs de l’onglet « Données » : publics en écriture (un nom d’événement), privés en lecture.
assert.equal((await statsRequest("GET")).status, 401);
for (const event of ["qr","qr","formulaire"]) assert.equal((await statsRequest("POST",{event})).status, 200);
assert.equal((await statsRequest("POST",{event:"pirate"})).status, 400);
assert.equal((await statsRequest("POST",{event:"qr"},false,{"sec-fetch-site":"cross-site"})).status, 403);
let counted = await (await statsRequest("GET",undefined,true)).json();
assert.deepEqual(counted.days["2026-12-15"], {qr:2, formulaire:1});
assert.equal(counted.since, "2026-12-15");
statsData = undefined;
console.log("Données: compteurs par jour, événements contrôlés, lecture avec le code OK");
console.log("Stock: seules les demandes acceptées comptent, rien n’est bloqué à 15, annulation, traiteur le 24 OK");

const chrome = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const browser = await chromium.launch({executablePath:process.env.ATELIER_BROWSER || (existsSync(chrome)?chrome:undefined),
  args:["--enable-unsafe-swiftshader"]});
try {
  const page = await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,serviceWorkers:"block"});
  page.setDefaultTimeout(7500);
  const base = process.env.ATELIER_URL || "http://127.0.0.1:3002";
  if(!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(base)) throw Error("Local test only");
  await page.route("**/api/stats",async route=>{
    const req=route.request();
    const res=await stats.handle(new Request(req.url(), {method:req.method(),headers:req.headers(),body:req.postData()}),statsRead,statsWrite,now);
    await route.fulfill({status:res.status,contentType:"application/json",body:await res.text()});
  });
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
  await page.locator(".interests label", {hasText:"Pâques"}).tap();
  await like.tap();
  await page.getByText("Merci pour votre avis !").waitFor();
  assert.deepEqual(rows[0].interests, ["paques"]);
  // 15 bûches acceptées : le formulaire reste ouvert, la demande est sous réserve d’acceptation.
  const before = rows;
  rows = [{...rows[0], reference:"EK-PLEIN", items:[{name:"L’Intense", quantity:13}], status:"confirmed"}, ...rows];
  await page.goto(base+"/noel.html");
  await page.locator(".reserve").tap();
  await page.locator(".stock", {hasText:"Plus que 2 bûches"}).waitFor();
  for (let i = 0; i < 3; i++) await page.locator(".step button").nth(1).tap();
  await page.getByText("Au-delà de 2 bûches, votre demande est sous réserve d’acceptation par Ena.").waitFor();
  rows[0] = {...rows[0], items:[{name:"L’Intense", quantity:15}]};
  await page.goto(base+"/noel.html");
  await page.locator(".reserve", {hasText:"Réserver"}).tap();
  await page.getByText("Toutes les bûches sont réservées. Votre demande reste possible, sous réserve d’acceptation par Ena.").waitFor();
  assert.equal(await page.locator("form .step").count(), 3);
  await page.screenshot({path:"output/complet.png"});
  rows = before;
  rows[1] = {...rows[1], interests:["galette"]}; // réponse de l’ancien sondage
  await page.goto(base+"/ena.html");
  await page.locator("input").fill(key);
  await page.locator("form button").tap();
  await page.locator("article").first().waitFor();
  assert.equal(await page.locator("article").count(),2);
  assert.match(await page.locator("article").first().innerText(), /Avis pour la suite : Pâques/);
  assert.match(await page.locator("main").innerText(), /Avis pour la suite : Galette \(ancien sondage\)/);
  assert.match(await page.locator(".stock").innerText(), /0 sur 15 bûches acceptées[\s\S]*15 restantes sur le site · 1 en attente de réponse/);
  await page.locator("article select").first().selectOption("confirmed");
  await page.locator("aside").first().waitFor();
  assert.match(await page.locator(".stock").innerText(), /1 sur 15 bûches acceptées[\s\S]*14 restantes sur le site · 0 en attente/); // accepter fait descendre le compteur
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
  assert.match(await page.locator(".stock").innerText(), /1 sur 15[\s\S]*2 en attente de réponse/);
  await page.locator("nav button").last().tap();
  assert.equal(await page.locator("article").count(),1);
  assert.match(await page.locator("article").innerText(),/48,00/);
  console.log("Tap, delivery, receipt, admin sign-in, filters and quantities OK");
  console.log("Demandes: compteur sur 15, à confirmer en premier, actualisation automatique OK");
  console.log("Sondage: facultatif, occasion enregistrée, total sur la page des demandes OK");
  // Un scan du QR code sur le site en ligne (simulé) : compté sans rien faire, visible dans « Données ».
  const live = await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,serviceWorkers:"block"});
  const scan = await live.newPage();
  scan.setDefaultTimeout(7500);
  const site = "https://ek-traiteur.vercel.app";
  await live.route(site + "/**", async route => {
    const url = new URL(route.request().url());
    if (url.pathname.startsWith("/_vercel/")) return route.fulfill({status:204, body:""});
    if (url.pathname === "/api/stats") {
      const req = route.request();
      const res = await stats.handle(new Request(url, {method:req.method(), headers:req.headers(), body:req.postData()}), statsRead, statsWrite, now);
      return route.fulfill({status:res.status, contentType:"application/json", body:await res.text()});
    }
    if (url.pathname.startsWith("/api/reservations")) return route.fulfill({status:200, contentType:"application/json", body:'{"remaining":15}'});
    const local = ["/qr","/insta","/wa"].includes(url.pathname) ? "/noel.html" : url.pathname;
    const res = await fetch(base + local + url.search);
    return route.fulfill({status:res.status, headers:{"content-type":res.headers.get("content-type") || "text/html"}, body:Buffer.from(await res.arrayBuffer())});
  });
  await scan.goto(site + "/qr");
  await scan.locator(".reserve").tap();
  await scan.locator(".step").first().waitFor();
  for (let i = 0; i < 20 && !(statsData?.days["2026-12-15"]?.formulaire); i++) await scan.waitForTimeout(100);
  assert.deepEqual(statsData.days["2026-12-15"], {qr:1, formulaire:1});
  // Recharger la page ne recompte pas la visite ni le formulaire.
  await scan.reload();
  await scan.locator(".reserve").tap();
  await scan.locator(".step").first().waitFor();
  await scan.waitForTimeout(500);
  assert.deepEqual(statsData.days["2026-12-15"], {qr:1, formulaire:1});
  // Lien de la carte ouvert dans l’appli Instagram : compté Instagram, et la demande le garde.
  const insta = await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,serviceWorkers:"block",
    userAgent:"Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 360.0.0"});
  await insta.route(site + "/**", async route => {
    const url = new URL(route.request().url());
    const req = route.request();
    if (url.pathname.startsWith("/_vercel/")) return route.fulfill({status:204, body:""});
    if (url.pathname === "/api/stats") {
      const res = await stats.handle(new Request(url, {method:req.method(), headers:req.headers(), body:req.postData()}), statsRead, statsWrite, now);
      return route.fulfill({status:res.status, contentType:"application/json", body:await res.text()});
    }
    if (url.pathname.startsWith("/api/reservations")) {
      const res = await handle(new Request(url, {method:req.method(), headers:req.headers(), body:req.postData()}), read, write, now);
      return route.fulfill({status:res.status, contentType:"application/json", body:await res.text()});
    }
    const res = await fetch(base + url.pathname + url.search);
    return route.fulfill({status:res.status, headers:{"content-type":res.headers.get("content-type") || "text/html"}, body:Buffer.from(await res.arrayBuffer())});
  });
  const story = await insta.newPage();
  story.setDefaultTimeout(7500);
  await story.goto(site + "/noel.html");
  for (let i = 0; i < 20 && !(statsData?.days["2026-12-15"]?.insta); i++) await story.waitForTimeout(100);
  assert.equal(statsData.days["2026-12-15"].insta, 1);
  assert.equal(statsData.days["2026-12-15"].carte, undefined);
  await story.locator(".reserve").tap();
  await story.locator(".step button").nth(1).tap();
  await story.locator("[name=name]").fill("Test Story");
  await story.locator("[name=phone]").fill("0655555555");
  await story.locator("button[type=submit]").tap();
  await story.locator(".receipt").waitFor();
  assert.equal(rows[0].channel, "insta");
  await insta.close();
  console.log("Provenance: Instagram reconnu avec le lien de la carte, une visite par onglet, canal gardé avec la demande OK");
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await page.getByText("1 nouvelle demande").waitFor();
  await page.locator(".views button", {hasText:"Données"}).tap();
  await page.locator(".data .kpis", {hasText:"Demandes reçues"}).waitFor();
  const kpis = await page.locator(".data .kpis").innerText();
  assert.match(kpis, /Demandes reçues\s*3/);
  assert.match(kpis, /1\s*\/ 15/);
  const channelsText = await page.locator(".data table").first().innerText();
  assert.match(channelsText, /Instagram\s*1\s*1\s*100 %/);
  assert.match(channelsText, /QR code du flyer\s*1\s*0/);
  assert.match(channelsText, /Provenance inconnue[\s\S]*2/);
  assert.match(await page.locator("#sondage").locator("..").innerText(), /Pâques\s*1[\s\S]*1 client sur 3 a répondu/);
  assert.match(await page.locator(".data .funnel").innerText(), /Visiteurs\s*2[\s\S]*formulaire\s*2/);
  await page.screenshot({path:"output/donnees.png", fullPage:true});
  await page.setViewportSize({width:1280, height:900});
  await page.screenshot({path:"output/donnees-large.png", fullPage:true});
  await live.close();
  console.log("Données: scan /qr compté automatiquement, onglet Données à jour OK");
} finally { await browser.close(); }
