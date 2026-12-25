const { chromium, webkit }=require("playwright"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),os=require("node:os");
const url=process.argv[2]||"http://127.0.0.1:8766/", engine=process.argv[3]||"chromium";
(async()=>{const browser=await (engine==="webkit"?webkit:chromium).launch({headless:true,...(engine==="chromium"?{executablePath:process.env.CHROME_PATH||(process.platform==="darwin"?"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome":undefined),args:["--no-sandbox"]}:{})});const p=await browser.newPage({viewport:{width:1440,height:900},acceptDownloads:true});
 const errors=[];p.on("pageerror",e=>errors.push(e.message));
 try{
 await p.goto(url);assert.ok(await p.locator("#captureOpen").isDisabled());
 const normal=await p.locator("#helpOpen").evaluate(e=>getComputedStyle(e).backgroundImage);
 await p.locator("#helpOpen").hover();await p.waitForTimeout(250);assert.equal(await p.locator("#helpOpen").evaluate(e=>getComputedStyle(e).backgroundImage),normal,"Gradient changed during hover");
 await p.locator("#boot").click();await p.waitForFunction(()=>window.browserOS?.ready);
 await p.locator("#command").fill("clear");await p.locator("#sendCommand").click();await p.waitForTimeout(200);await p.locator("#command").fill("uname -a; echo 'BrowserOS screenshot test'; hello");await p.locator("#sendCommand").click();await p.waitForFunction(()=>window.browserOS.transcript.includes("BrowserOS screenshot test\n"));
 assert.ok(await p.locator("#captureOpen").isEnabled());await p.locator("#captureOpen").click();assert.equal(await p.locator("#captureScope").inputValue(),"last");await p.waitForFunction(()=>document.querySelector("#captureCanvas").width>500);
 for(const [w,h] of [[1440,900],[1024,768],[768,900],[561,650],[390,844],[320,568]]){
   await p.setViewportSize({width:w,height:h});await p.waitForTimeout(80);
   const rect=await p.locator("#captureDialog").boundingBox();assert.ok(rect.x>=0&&rect.y>=0&&rect.x+rect.width<=w+1&&rect.y+rect.height<=h+1,`modal outside viewport ${w}`);
   assert.equal(await p.evaluate(()=>document.querySelector(".capture-body").scrollWidth>document.querySelector(".capture-body").clientWidth+1),false,`horizontal overflow ${w}`);
   assert.equal(await p.locator("#captureDownload").isVisible(),true);
 }
 await p.setViewportSize({width:1440,height:900});await p.locator("#captureScope").selectOption("recent");
 const canvasData=()=>p.locator("#captureCanvas").evaluate(e=>e.toDataURL("image/png"));
 await p.waitForTimeout(100);const one=await canvasData();await p.locator("#captureTheme").selectOption("paper");await p.waitForTimeout(100);assert.notEqual(await canvasData(),one);
 await p.locator("#captureLabel").fill("My Linux experiment");await p.locator("#capturePadding").selectOption("80");await p.locator("#captureScale").selectOption("1");await p.waitForTimeout(100);const dims1=await p.locator("#captureCanvas").evaluate(e=>[e.width,e.height]);await p.locator("#captureScale").selectOption("2");await p.waitForTimeout(100);const dims2=await p.locator("#captureCanvas").evaluate(e=>[e.width,e.height]);assert.ok(dims2[0]>dims1[0]);assert.ok(dims2[0]*dims2[1]<=7500000);
 await p.locator("#captureTheme").selectOption("aurora");await p.locator("#capturePadding").selectOption("56");await p.waitForTimeout(150);const dl=p.waitForEvent("download");await p.locator("#captureDownload").click();const file=await dl;const out=path.join(os.tmpdir(),"browseros-capture-"+engine+".png");await file.saveAs(out);const bytes=fs.readFileSync(out);assert.equal(bytes.subarray(0,8).toString("hex"),"89504e470d0a1a0a");assert.ok(bytes.length>20000);
 await p.screenshot({path:"/tmp/browseros-capture-ui-"+engine+".png",animations:"disabled"});await p.setViewportSize({width:390,height:844});await p.screenshot({path:"/tmp/browseros-capture-mobile-"+engine+".png",animations:"disabled"});
 await p.keyboard.press("Escape");await p.waitForFunction(()=>!document.querySelector("#captureDialog").open&&!document.body.classList.contains("capture-open"));await p.locator("#captureOpen").click();await p.locator("#captureClose").click();await p.waitForFunction(()=>!document.querySelector("#captureDialog").open);await p.locator("#stop").click();await p.waitForFunction(()=>window.browserOS.state==="idle");
 assert.deepEqual(errors,[]);console.log(engine,"capture PASS: 6 sizes, hover, actual guest output, four settings, PNG download & dialog close",dims2,bytes.length);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
