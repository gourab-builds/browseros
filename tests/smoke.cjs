const { chromium, webkit } = require("playwright");
const assert = require("node:assert/strict"), path = require("node:path"), os = require("node:os"), fs=require("node:fs");
const address = process.argv[2] || "http://127.0.0.1:8766/";
const engine = process.argv[3] || "chromium";
const executable = process.env.CHROME_PATH || (process.platform==="darwin" ? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" : undefined);
const launched=(engine==="webkit"?webkit:chromium);
(async()=>{
 const browser=await launched.launch({headless:true,...(engine==="chromium"&&executable?{executablePath:executable}:{}),...(engine==="chromium"?{args:["--no-sandbox"]}:{})});
 const page=await browser.newPage({ viewport:{width:1440,height:900},acceptDownloads:true });
 const errors=[];page.on("pageerror",e=>errors.push(e.message));page.on("console",m=>{if(m.type()==="error") console.log("Console:",m.text())});
 try{
 await page.goto(address,{waitUntil:"domcontentloaded"});
 for(const [w,h] of [[1440,900],[1280,720],[1024,768],[768,900],[390,844],[320,568]]){
  await page.setViewportSize({width:w,height:h});await page.waitForTimeout(120);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false,`Overflow at ${w}x${h}`);
  assert.equal(await page.locator("#boot").isVisible(),true,`Boot control missing at ${w}`);
 }
 await page.setViewportSize({width:1440,height:900});
 await page.locator("#boot").click();await page.waitForFunction(()=>window.browserOS?.ready,{timeout:90000});
 console.log(engine,"booted",await page.evaluate(()=>Math.round(window.browserOS.bootMilliseconds)),"ms");
 async function command(input, expected){
   const prev=await page.evaluate(()=>window.browserOS.transcript.length);
   await page.locator("#command").fill(input); await page.locator("#sendCommand").click();
   await page.waitForFunction(({prev,expected})=>window.browserOS.transcript.slice(prev).includes(expected),{prev,expected},{timeout:10000});
 }
 await command("uname -a","i686 GNU/Linux");
 await command("hello","Hello from inside Linux!");
 await command("echo snapshot-good >/tmp/bos-check; cat /tmp/bos-check","\nsnapshot-good\n");
 await page.locator('[data-tab="files"]').click();assert.equal(await page.locator('[data-panel="files"]').isVisible(),true);
 await page.locator('[data-tab="learn"]').click();assert.equal(await page.locator('[data-panel="learn"]').isVisible(),true);
 await page.locator('[data-tab="system"]').click();await page.locator('[data-command="cat /proc/version"]').click();
 await page.waitForFunction(()=>window.browserOS.transcript.includes("Linux version 6.8.12"));
 await page.locator("#pause").click();await page.waitForFunction(()=>window.browserOS.state==="paused");
 assert.equal(await page.locator("#command").isDisabled(),true);
 await page.locator("#pause").click();await page.waitForFunction(()=>window.browserOS.state==="running");
 await command("uptime","load average");
 await page.locator("#expand").click();assert.equal(await page.locator(".main-panel.expanded").count(),1);await page.keyboard.press("Escape");
 assert.equal(await page.locator(".main-panel.expanded").count(),0);
 await page.setViewportSize({width:390,height:844});await command("pwd","~%");assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
 if(engine==="chromium"){
  await page.context().setOffline(true);await command("echo CLIENT_ONLY","\nCLIENT_ONLY\n");await page.context().setOffline(false);
  await page.locator('[data-tab="settings"]').click();
  const dl=page.waitForEvent("download");await page.locator("#saveState").click();const snapshot=await dl;
  const filename=path.join(os.tmpdir(),"browseros-128mb-state.bin");await snapshot.saveAs(filename);assert.ok(fs.statSync(filename).size>1000);
  await page.locator("#stop").click();await page.waitForFunction(()=>window.browserOS.state==="idle");
  await page.locator("#restoreState").setInputFiles(filename);
  await page.waitForFunction(()=>window.browserOS.ready,{timeout:90000});
  await command("cat /tmp/bos-check","\nsnapshot-good\n");fs.unlinkSync(filename);
 }
 await page.locator("#restart").click();await page.waitForFunction(()=>window.browserOS.ready,{timeout:90000});
 await command("echo REBOOT_OK","\nREBOOT_OK\n");
 await page.locator("#stop").click();await page.waitForFunction(()=>window.browserOS.state==="idle");
 assert.deepEqual(errors,[]);console.log(engine,"PASS 6 responsive sizes + commands, navigation, pause/resume, fullscreen, restart and stop",engine==="chromium"?"+ offline + state restore":"");
 }finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exit(1)});
