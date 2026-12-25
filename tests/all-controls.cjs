const {chromium}=require("playwright"),assert=require("node:assert/strict"),path=require("node:path");
const url=process.argv[2]||"http://127.0.0.1:8766/";
(async()=>{const b=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||(process.platform==="darwin"?"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome":undefined),args:["--no-sandbox"]});const p=await b.newPage({viewport:{width:1440,height:900},acceptDownloads:true});const errors=[];p.on("pageerror",e=>errors.push(e.message));
try{
await p.goto(url);await p.locator('[data-tab="settings"]').click();
await p.locator("#memory").selectOption("64");assert.equal(await p.locator("#memoryStat").textContent(),"64 MB");
await p.locator("#memory").selectOption("128");
await p.locator("#fontSize").selectOption("16");await p.locator("#fontSize").selectOption("14");
await p.locator("#kernelFile").setInputFiles(path.resolve(__dirname,"../site/guest/buildroot-bzimage68.bin"));await p.waitForFunction(()=>document.querySelector("#kernelMsg").textContent.includes("Verified official"));
await p.locator('[data-tab="terminal"]').click();await p.locator("#boot").click();await p.waitForFunction(()=>window.browserOS.ready);
for(const tab of ["terminal","system","files","learn"]){
 await p.locator('[data-tab="'+tab+'"]').click();
 const buttons=p.locator('[data-panel="'+tab+'"] [data-command]');
 for(let i=0;i<await buttons.count();i++){
  const btn=buttons.nth(i);const command=await btn.getAttribute("data-command");
  assert.equal(await btn.isEnabled(),true);
  const before=await p.evaluate(()=>window.browserOS.transcript.length);await btn.click();
  await p.waitForFunction(({before})=>window.browserOS.transcript.length>before&&/[%#] $/.test(window.browserOS.transcript),{before},{timeout:12000});
  console.log("PASS",tab,command);
 }
}
await p.locator("#command").fill("echo BROWSEROS_CONTROL");await p.locator("#sendCommand").click();await p.waitForFunction(()=>window.browserOS.transcript.includes("\nBROWSEROS_CONTROL\n"));
await p.locator("#command").press("ArrowUp");assert.equal(await p.locator("#command").inputValue(),"echo BROWSEROS_CONTROL");
await p.locator("#command").press("ArrowDown");assert.equal(await p.locator("#command").inputValue(),"");
const log=p.waitForEvent("download");await p.locator("#downloadLog").click();assert.equal((await log).suggestedFilename(),"browseros-console.txt");
await p.locator("#clear").click();await p.locator('[data-key="\\\\x03"]').click();await p.locator('[data-key="\\\\t"]').click();
await p.locator("#helpOpen").click();await p.locator("#helpClose").click();await p.waitForFunction(()=>!document.querySelector("#helpDialog").open);
await p.locator("#stop").click();await p.waitForFunction(()=>window.browserOS.state==="idle");
assert.deepEqual(errors,[]);console.log("ALL CONTROLS PASS");
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
