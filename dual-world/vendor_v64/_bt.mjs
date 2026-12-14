import puppeteer from "puppeteer-core";
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox","--disable-dev-shm-usage"] });
const p = await b.newPage(); await p.setViewport({ width: 420, height: 900 }); const errs=[]; p.on("pageerror", e => { if (!/onsuccess/.test(e.message)) errs.push(e.message) });
await p.goto("http://127.0.0.1:8921/living.html"); await new Promise(r => setTimeout(r, 9000));
await p.evaluate(() => { localStorage.removeItem("synthia-bits:uploader"); window.__tell("I got new files") });
for (const [ms, n] of [[700, "a"], [1500, "b"], [5000, "c"]]) { await new Promise(r => setTimeout(r, ms)); await p.screenshot({ path: `/tmp/bool_${n}.png`, clip: { x: 0, y: 90, width: 420, height: 500 } }); }
console.log(await p.$eval("#tellst", e => e.textContent));
await p.evaluate(() => window.__tell("let's talk")); await new Promise(r => setTimeout(r, 5000));
await p.keyboard.type("hello swarm"); await new Promise(r => setTimeout(r, 4000)); await p.screenshot({ path: "/tmp/bool_chat.png", clip: { x: 0, y: 90, width: 420, height: 500 } });
console.log(await p.$eval("#tellst", e => e.textContent), errs); await b.close();
