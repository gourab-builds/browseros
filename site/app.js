"use strict";
(() => {
  const $ = id => document.getElementById(id);
  const controls = {
    boot: $("boot"), pause: $("pause"), restart: $("restart"), stop: $("stop"),
    command: $("command"), send: $("sendCommand"), memory: $("memory"),
    saver: $("saveState"), restore: $("restoreState")
  };
  const assets = {
    kernel: { file: "buildroot-bzimage68.bin", url: "https://static.simonwillison.net/static/cors-allow/2026/buildroot-bzimage68.bin", hash: "507a759c70ab7a490a233be454d0b5b88bc667956a410b531cb4edc091e2eb1c", bytes: 10068480 },
    bios: { file: "seabios.bin", url: "https://raw.githubusercontent.com/copy/v86/77214eb3ef647e0558ad79258270e17490cd8c98/bios/seabios.bin", hash: "73e3f359102e3a9982c35fce98eb7cd08f18303ac7f1ba6ebfbe6cdc1c244d98", bytes: 131072 },
    vga: { file: "vgabios.bin", url: "https://raw.githubusercontent.com/copy/v86/77214eb3ef647e0558ad79258270e17490cd8c98/bios/vgabios.bin", hash: "a4bc0d80cc3ca028c73dafa8fee396b8d054ce87ebd8abfbd31b06b437607880", bytes: 36352 }
  };
  const isLocal = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  const term = new Terminal({ fontFamily: '"SFMono-Regular", Menlo, Consolas, monospace', fontSize: 14, lineHeight: 1.18, scrollback: 4000, cursorBlink: true, convertEol: false, allowProposedApi: false, disableStdin: true, theme: { background: "#071018", foreground: "#d9f6f0", cursor: "#69e3c6", selectionBackground: "#3d817a66", green: "#69e3c6", brightGreen: "#a8f4df" } });
  const fitAddon = new FitAddon.FitAddon();
  term.loadAddon(fitAddon); term.open($("terminal"));
  const imageCapture = window.BrowserOSCapture.setup(term);
  let fitFrame = 0;
  const fit = () => { if (fitFrame) return; fitFrame = requestAnimationFrame(() => { fitFrame = 0; if ($("terminal").clientWidth && $("terminal").clientHeight) { try { fitAddon.fit(); } catch {} } }); };
  new ResizeObserver(fit).observe($("terminal")); fit();
  let machine = null, state = "idle", generation = 0, bootAbort = null, timeout = null;
  let ready = false, promptSeen = false, outputTail = "", transcript = "", bootStarted = 0, runningElapsed = 0, runningSince = 0;
  let serialQueue = [], serialFrame = false, droppedBytes = 0, selectedKernel = null, loadedAssets = null, pendingOperation = false;
  let toastTimer = 0, history = [], historyIndex = 0;
  const cleanText = input => input.replace(/\x1b\[[0-?]*[ -/]*[@-~]/g, "").replace(/\x1b\][^\x07]*(?:\x07|\x1b\\)/g, "").replace(/\r/g, "");
  function toast(text) { $("toast").textContent = text; $("toast").hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { $("toast").hidden = true; }, 4500); }
  function progress(percent, note) { $("progress").hidden = false; $("progress").setAttribute("aria-valuenow", String(percent)); $("progressFill").style.width = percent + "%"; $("bootNote").textContent = note; }
  function setState(next, message) {
    if (state === "running" && next !== "running" && runningSince) { runningElapsed += performance.now() - runningSince; runningSince = 0; }
    if (state !== "running" && next === "running") runningSince = performance.now();
    state = next;
    const active = next === "running", paused = next === "paused", booting = next === "booting", busy = active || paused || booting;
    $("status").dataset.state = next; $("status").querySelector("span").textContent = message;
    $("sessionLabel").textContent = active ? "Guest running" : paused ? "Guest paused" : booting ? "Booting Linux" : "Not running";
    $("consoleState").textContent = "SERIAL • " + (active ? "ONLINE" : paused ? "PAUSED" : booting ? "BOOTING" : "OFFLINE");
    controls.boot.disabled = busy || pendingOperation; controls.memory.disabled = busy || pendingOperation;
    controls.pause.disabled = (!active && !paused) || pendingOperation;
    controls.pause.querySelector("span").textContent = paused ? "Resume" : "Pause";
    controls.pause.querySelector("use").setAttribute("href", paused ? "#i-play" : "#i-pause");
    controls.restart.disabled = !busy || pendingOperation;
    controls.stop.disabled = !busy || pendingOperation;
    controls.command.disabled = !(active && ready) || pendingOperation;
    controls.send.disabled = controls.command.disabled;
    controls.restore.disabled = busy || pendingOperation;
    controls.saver.disabled = (!active && !paused) || pendingOperation || !ready;
    $("kernelFile").disabled = busy;
    document.querySelectorAll("[data-key], [data-command]").forEach(btn => { btn.disabled = !(active && ready) || pendingOperation; });
    term.options.disableStdin = !(active && ready) || pendingOperation;
    imageCapture.setAvailable((ready && (active || paused)) || (next === "idle" && transcript.length>0));
  }
  function elapsed() {
    const ms = runningElapsed + (runningSince ? performance.now() - runningSince : 0);
    const secs = Math.floor(ms / 1000), mm = Math.floor(secs / 60), ss = secs % 60;
    $("elapsed").textContent = String(mm).padStart(2,"0") + ":" + String(ss).padStart(2,"0");
  }
  setInterval(elapsed, 1000);
  function updateMemory() { $("memoryStat").textContent = controls.memory.value + " MB"; }
  controls.memory.addEventListener("change", updateMemory);
  $("fontSize").addEventListener("change", e => { term.options.fontSize = Number(e.target.value); fit(); });
  document.querySelectorAll(".nav").forEach(btn => { btn.setAttribute("aria-label", btn.querySelector("span").textContent); btn.setAttribute("aria-pressed", String(btn.classList.contains("active"))); btn.addEventListener("click", () => {
    document.querySelectorAll(".nav").forEach(b => { b.classList.toggle("active", b === btn); b.setAttribute("aria-pressed", String(b === btn)); });
    document.querySelectorAll("[data-panel]").forEach(p => p.hidden = p.dataset.panel !== btn.dataset.tab);
    if (matchMedia("(max-width: 900px)").matches) {
      const target = btn.dataset.tab === "terminal" ? document.querySelector(".main-panel") : document.querySelector(".details");
      target.scrollIntoView({block:"start", behavior:matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"});
    }
  }); });
  $("clear").addEventListener("click", () => { term.clear(); toast("Terminal display cleared."); });
  $("expand").addEventListener("click", () => { const el = document.querySelector(".main-panel"); const full = el.classList.toggle("expanded"); $("expand").setAttribute("aria-label", full ? "Restore terminal" : "Expand terminal"); fit(); });
  document.addEventListener("keydown", e => { if(e.key === "Escape" && document.querySelector(".main-panel.expanded")) { document.querySelector(".main-panel").classList.remove("expanded"); $("expand").setAttribute("aria-label","Expand terminal"); fit(); } });
  function download(blob, name) { const link = document.createElement("a"); link.href = URL.createObjectURL(blob); link.download = name; link.click(); setTimeout(() => URL.revokeObjectURL(link.href), 5000); }
  $("downloadLog").addEventListener("click", () => download(new Blob([cleanText(transcript)], {type:"text/plain;charset=utf-8"}), "browseros-console.txt"));
  function send(data) { if (machine && ready && state === "running" && !pendingOperation) machine.serial0_send(data); }
  function runCommand(command) { if (!command.trim() || !machine || state !== "running" || !ready || pendingOperation) return false; machine.serial0_send(command + "\n"); return true; }
  term.onData(send);
  $("commandForm").addEventListener("submit", e => { e.preventDefault(); const command = controls.command.value; if (runCommand(command)) { history.push(command); historyIndex = history.length; controls.command.value = ""; } });
  controls.command.addEventListener("keydown", e => {
    if (e.key === "ArrowUp" && history.length) { e.preventDefault(); historyIndex = Math.max(0,historyIndex-1); controls.command.value = history[historyIndex] || ""; }
    if (e.key === "ArrowDown" && history.length) { e.preventDefault(); historyIndex = Math.min(history.length,historyIndex+1); controls.command.value = history[historyIndex] || ""; }
  });
  document.querySelectorAll("[data-command]").forEach(b => b.addEventListener("click", () => runCommand(b.dataset.command)));
  const keys = {"\\x03":"\x03","\\x04":"\x04","\\t":"\t","\\x1b[A":"\x1b[A","\\x1b[B":"\x1b[B"};
  document.querySelectorAll("[data-key]").forEach(b => b.addEventListener("click", () => send(keys[b.dataset.key] || b.dataset.key)));
  async function verify(buffer, metadata) {
    if (buffer.byteLength !== metadata.bytes) throw new Error("Unexpected " + metadata.file + " size");
    const digest = await crypto.subtle.digest("SHA-256",buffer);
    const hex = Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,"0")).join("");
    if (hex !== metadata.hash) throw new Error("Integrity check failed for " + metadata.file);
    return buffer;
  }
  async function acquire(name, signal) {
    const meta = assets[name];
    if (name === "kernel" && selectedKernel) return selectedKernel;
    const urls = isLocal ? ["guest/" + meta.file, meta.url] : [meta.url];
    let err;
    for(const url of urls) {
      try { const r = await fetch(url, {signal, cache:"force-cache", credentials:"omit"}); if(!r.ok) throw new Error("HTTP " + r.status); return await verify(await r.arrayBuffer(),meta); }
      catch(e) { if(signal.aborted) throw e; err = e; }
    }
    throw new Error("Could not load " + meta.file + ": " + (err?.message || "network failure"));
  }
  $("kernelFile").addEventListener("change", async e => {
    const f = e.target.files?.[0]; if(!f) return;
    try { selectedKernel = await verify(await f.arrayBuffer(), assets.kernel); loadedAssets=null; $("kernelMsg").textContent = "Verified official Linux image selected."; toast("Guest image verified."); }
    catch(err) { selectedKernel=null; $("kernelMsg").textContent=err.message; toast(err.message); }
    e.target.value="";
  });
  function flushSerial() {
    serialFrame = false; if(!serialQueue.length) return;
    const bytes = new Uint8Array(serialQueue); serialQueue=[]; term.write(bytes);
    if(droppedBytes){term.write("\r\n[High-volume guest output skipped to keep the UI responsive]\r\n"); droppedBytes=0;}
  }
  function receive(byte, gen) {
    if (generation !== gen) return;
    // Bound the pending terminal render queue even in throttled/background tabs.
    if(serialQueue.length < 65536) serialQueue.push(byte); else droppedBytes++;
    if(!serialFrame){serialFrame=true;requestAnimationFrame(flushSerial)}
    const chr = String.fromCharCode(byte);
    transcript += chr; if(transcript.length>2500000) transcript = transcript.slice(-2000000);
    if(state !== "booting") return;
    outputTail = (outputTail + chr).slice(-2048);
    const t = cleanText(outputTail);
    if(!promptSeen && /(?:~% |~# |\/[a-z0-9_/-]*% |# )$/i.test(t)) {
      promptSeen=true;
      // These functions execute in the guest's BusyBox shell, not JavaScript.
      machine.serial0_send("hello() { echo 'Hello from inside Linux!'; }; about() { echo 'BrowserOS | genuine Linux guest via v86'; }; developer() { echo 'Gourab Dandapat'; }; printf '\\nBROWSEROS_GUEST_READY\\n'\n");
    }
    if(promptSeen && t.includes("\nBROWSEROS_GUEST_READY\n")) {
      clearTimeout(timeout); ready=true; $("bootSplash").hidden=true; setState("running","Linux online"); fit(); if (matchMedia("(pointer: fine)").matches) term.focus(); toast("Linux booted successfully.");
    }
  }
  async function destroyMachine() {
    ++generation; clearTimeout(timeout); bootAbort?.abort(); bootAbort=null;
    const old=machine; machine=null; ready=false; promptSeen=false; serialQueue=[]; droppedBytes=0; outputTail="";
    if(old){try { await old.stop(); } catch {} try { await old.destroy(); } catch {}}
  }
  async function boot(snapshot = null) {
    if (pendingOperation || state === "booting" || state === "running" || state === "paused") return;
    setState("booting","Preparing guest");
    await destroyMachine();
    const gen=++generation; bootAbort=new AbortController(); const signal=bootAbort.signal;
    runningElapsed=0;runningSince=0;elapsed(); transcript=""; bootStarted=performance.now();
    term.reset(); term.write("\x1b[36mBrowserOS\x1b[0m | initializing Linux virtual machine\r\n");
    $("bootSplash").hidden=false; $("boot").innerHTML = '<svg><use href="#i-play"/></svg> Booting…';
    setState("booting","Preparing guest"); progress(12,"Loading and verifying Linux guest assets…");
    try {
      if(!loadedAssets) loadedAssets=await Promise.all([acquire("kernel",signal),acquire("bios",signal),acquire("vga",signal)]);
      if(gen!==generation)return;
      progress(65,"Starting WebAssembly emulator…");
      // v86 runs the guest without attaching a host filesystem or a networking relay.
      const [kernel,bios,vga]=loadedAssets;
      machine=new V86({
        wasm_path:"vendor/v86.wasm", memory_size:Number(controls.memory.value)*1024*1024,
        vga_memory_size: 8*1024*1024, bios:{buffer:bios.slice(0)}, vga_bios:{buffer:vga.slice(0)},
        bzimage:{buffer:kernel.slice(0),async:false}, cmdline:"tsc=reliable mitigations=off random.trust_cpu=on",
        autostart: !snapshot, disable_keyboard:true, disable_mouse:true, disable_speaker:true,
        filesystem:{}, ...(snapshot ? { initial_state:{buffer:snapshot} } : {})
      });
      machine.add_listener("serial0-output-byte",byte=>receive(byte,gen));
      machine.add_listener("emulator-ready",async()=>{
        if(gen!==generation)return;
        $("bootSplash").hidden=true; setState("booting","Starting Linux"); fit();
        if(snapshot) { try { await machine.run(); machine.serial0_send("\n"); } catch(err){ fail(err,gen); } }
      });
      machine.add_listener("download-error",e=>fail(new Error(e?.message||"Emulator asset download failed"),gen));
      timeout=setTimeout(()=>{ if(gen===generation&&state==="booting") fail(new Error("Linux did not reach its shell in 90 seconds. Try booting again."),gen); },90000);
    } catch(err) { if(gen===generation&&!signal.aborted) fail(err,gen); }
  }
  async function fail(error,gen) {
    if(gen!==generation)return;
    await destroyMachine(); term.write("\r\n\x1b[31mBoot failed: " + String(error.message||error) + "\x1b[0m\r\n");
    setState("error","Boot failed"); $("bootSplash").hidden=false; $("progress").hidden=true;
    controls.boot.innerHTML='<svg><use href="#i-play"/></svg> Retry boot'; $("bootNote").textContent=error.message||String(error);
    toast("Boot failed. Check the guest image or try again.");
  }
  async function shutdown() {
    if(pendingOperation)return false;
    pendingOperation=true; setState(state,"Stopping guest");
    await destroyMachine(); pendingOperation=false; setState("idle","Ready to boot"); $("bootSplash").hidden=false;
    controls.boot.innerHTML='<svg><use href="#i-play"/></svg> Boot Linux'; $("progress").hidden=true;
    $("bootNote").textContent="Guest memory was released. Start a fresh session."; runningElapsed=0;runningSince=0;elapsed(); return true;
  }
  controls.boot.addEventListener("click",()=>boot());
  controls.stop.addEventListener("click",()=>shutdown());
  controls.restart.addEventListener("click",async()=>{if(await shutdown()) await boot();});
  controls.pause.addEventListener("click",async()=>{
    if(!machine||pendingOperation)return;
    const prev=state;pendingOperation=true;setState(state,prev==="running"?"Pausing guest":"Resuming guest");
    try {
      if(prev==="running"){await machine.stop();pendingOperation=false;setState("paused","Guest paused");}
      else if(prev==="paused"){await machine.run();pendingOperation=false;setState("running","Linux online");if(matchMedia("(pointer: fine)").matches)term.focus();}
    }catch(e){pendingOperation=false;setState(prev,prev==="paused"?"Guest paused":"Linux online");toast(e.message);}
  });
  controls.saver.addEventListener("click", async()=>{
    if(!machine||!ready||pendingOperation)return;
    pendingOperation=true; const prior=state; const gen=generation; setState(state,prior==="paused"?"Guest paused":"Saving snapshot"); 
    try { const data=await machine.save_state(); if(gen===generation){download(new Blob([data],{type:"application/octet-stream"}),"browseros-"+controls.memory.value+"mb-state.bin");toast("Snapshot downloaded.");} }
    catch(e){toast("Could not save: "+e.message);}
    finally { pendingOperation=false;if(gen===generation)setState(prior,prior==="paused"?"Guest paused":"Linux online"); }
  });
  controls.restore.addEventListener("change",async e=>{
    const file=e.target.files?.[0];e.target.value="";if(!file)return;
    if(file.size>320*1024*1024||file.size<1024){toast("Invalid or oversized snapshot (320 MB limit).");return;}
    const ram=file.name.match(/browseros-(64|128|256)mb-state\.bin$/);
    if(ram){controls.memory.value=ram[1];updateMemory();}
    try{const snapshot=await file.arrayBuffer();await boot(snapshot);}catch(e){toast("Could not read snapshot: "+e.message);}
  });
  const help = $("helpDialog");
  function openHelp() { if (!help.open) { help.showModal(); document.body.classList.add("help-open"); } }
  function closeHelp() { if (help.open) { document.body.classList.remove("help-open"); help.close(); } }
  help.addEventListener("cancel",()=>document.body.classList.remove("help-open"));
  $("helpOpen").addEventListener("click",openHelp);
  $("helpClose").addEventListener("click",closeHelp);
  help.addEventListener("close",()=>{ document.body.classList.remove("help-open"); $("helpOpen").focus({preventScroll:true}); });
  help.addEventListener("click",e=>{ if(e.target===help) { const r=help.getBoundingClientRect(); if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeHelp(); } });
  $("helpLab").addEventListener("click",()=>{closeHelp();document.querySelector('[data-tab="learn"]').click();});
  $("helpStart").addEventListener("click",()=>{
    closeHelp(); document.querySelector('[data-tab="terminal"]').click();
    document.querySelector(".main-panel").scrollIntoView({block:"start",behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});
    if(state==="idle"||state==="error")controls.boot.focus({preventScroll:true});
  });
  window.browserOS = Object.freeze({ get state(){return state;},get ready(){return ready;},get transcript(){return cleanText(transcript);},get bootMilliseconds(){return ready?performance.now()-bootStarted:0;} });
  setState("idle","Ready to boot"); updateMemory();
})();
