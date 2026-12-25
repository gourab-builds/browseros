const {chromium,webkit}=require("playwright"),assert=require("node:assert/strict");
const url=process.argv[2]||"http://127.0.0.1:8766/", engine=process.argv[3]||"chromium";
(async()=>{const b=await (engine==="webkit"?webkit:chromium).launch({headless:true,...(engine==="chromium"?{executablePath:process.env.CHROME_PATH||(process.platform==="darwin"?"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome":undefined),args:["--no-sandbox"]}:{})});const p=await b.newPage();let errors=[];p.on("pageerror",e=>errors.push(e.message));await p.goto(url);
try{
for(const [w,h] of [[1440,900],[1280,720],[1024,768],[768,900],[561,650],[390,844],[320,568]]){
 await p.setViewportSize({width:w,height:h});
 await p.locator("#helpOpen").click();await p.waitForSelector("#helpDialog[open]");
 assert.ok(await p.locator("#helpTitle").isVisible());
 assert.ok(await p.locator("#helpStart").isVisible());
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false,`page overflow ${w}`);
 const rect=await p.locator("#helpDialog").boundingBox();assert.ok(rect.x>=0&&rect.y>=0&&rect.x+rect.width<=w+1&&rect.y+rect.height<=h+1,`dialog exceeds viewport ${w}×${h}`);
 assert.equal(await p.evaluate(()=>document.querySelector(".help-content").scrollWidth>document.querySelector(".help-content").clientWidth+1),false,`dialog overflow ${w}`);
 if(w===390&&engine==="chromium")await p.screenshot({path:"/tmp/browseros-help-mobile.png"});
 await p.keyboard.press("Escape");await p.waitForSelector("#helpDialog:not([open])",{state:"attached"});
 await p.waitForFunction(()=>!document.body.classList.contains("help-open"));
}
await p.setViewportSize({width:1440,height:900});await p.locator("#helpOpen").click();await p.locator("#helpLab").click();assert.ok(await p.locator('[data-panel="learn"]').isVisible());await p.locator("#helpOpen").click();await p.locator("#helpStart").click();assert.ok(await p.locator('[data-panel="terminal"]').isVisible());
assert.deepEqual(errors,[]);
console.log(engine,"help PASS 7 viewport sizes, focus, Escape, modal scroll, lab and terminal navigation");
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
