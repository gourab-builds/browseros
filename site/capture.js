"use strict";
// Terminal image studio: renders a stable snapshot of the genuine xterm buffer.
// No DOM-to-image dependency, network calls, clipboard permissions or remote rendering.
window.BrowserOSCapture = Object.freeze({
  setup(term) {
    const $=id=>document.getElementById(id);
    const dialog=$("captureDialog"), open=$("captureOpen"), canvas=$("captureCanvas");
    const themes={
      aurora:{gradient:["#163537","#51b6a0","#667fd6"],window:"#0d1b24",header:"#192e37",border:"#60898b",text:"#e3f8f2",muted:"#9cbabf",prompt:"#75f0c4",shadow:"#05131b99"},
      midnight:{gradient:["#111827","#334155","#525b8c"],window:"#101827",header:"#1a2639",border:"#556781",text:"#e6eefa",muted:"#a6b4cb",prompt:"#9cc4ff",shadow:"#020617a0"},
      sunset:{gradient:["#f3bb7d","#d47494","#7164b1"],window:"#231b2b",header:"#36273a",border:"#8d647e",text:"#f8e9ed",muted:"#d4b3c0",prompt:"#ffbf91",shadow:"#451c4777"},
      paper:{gradient:["#e6edf8","#cce8e0","#dce7f7"],window:"#f8fafc",header:"#e9eef5",border:"#b4c6d7",text:"#172c42",muted:"#456079",prompt:"#087a69",shadow:"#40546b40"}
    };
    let snapshot=null, pendingFrame=0, rendering=false, wasAvailable=false;
    const MAX_LINES=100, MAX_CHARS=16000, MAX_PIXELS=7500000;
    function linesFrom(start,end) {
      const b=term.buffer.active, rows=[];
      for(let i=Math.max(0,start);i<Math.min(end,b.length);i++){
        const line=b.getLine(i);
        rows.push((line?.translateToString(true)||"").slice(0,2000));
      }
      while(rows.length>1&&!rows.at(-1)?.trim())rows.pop();
      return rows;
    }
    function takeSnapshot(){
      const b=term.buffer.active, end=Math.min(b.length,b.baseY+b.cursorY+1);
      const sel=term.hasSelection()?term.getSelection():null;
      const visible=linesFrom(b.viewportY,Math.min(b.viewportY+term.rows,b.length));
      const recent=linesFrom(Math.max(0,end-60),end);
      // Locate the last actual non-empty shell prompt in scrollback, then include its output.
      // If clear erased the command or an interactive full-screen program is active, use recent rows.
      let lastIndex=-1;
      const shellPrompt=/^\s*(?:~|\/[^\s]*|[\w.-]+@[\w.-]+[^ ]*)[%#$]\s+\S/;
      for(let index=end-1;index>=Math.max(0,end-100);index--){
        const row=b.getLine(index);
        if(row&&!row.isWrapped&&shellPrompt.test(row.translateToString(true))){lastIndex=index;break;}
      }
      const last=lastIndex>=0?linesFrom(lastIndex,end):recent;
      const selection=sel?sel.slice(0,MAX_CHARS).split(/\r?\n/).slice(0,MAX_LINES):null;
      return {visible,recent,last,foundLast:lastIndex>=0,selection};
    }
    function rounded(ctx,x,y,w,h,r){
      ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath()
    }
    function clampText(ctx,text,width){
      if(ctx.measureText(text).width<=width)return [text];
      const result=[];let row="";
      for(const c of text){if(row&&ctx.measureText(row+c).width>width){result.push(row);row=c;}else row+=c;}
      if(row)result.push(row);return result;
    }
    function render(){
      if(!snapshot||!dialog.open)return;
      const t=themes[$("captureTheme").value]||themes.aurora;
      const scope=$("captureScope").value;
      const input=snapshot[scope]||snapshot.visible;
      const pad=Number($("capturePadding").value)||56;
      const preferredScale=Number($("captureScale").value)||2;
      const signature=$("captureBrand").checked;
      // Bound dimensions and text to avoid resource exhaustion on mobile and very large output.
      const measure=canvas.getContext("2d");
      const font="18px Menlo, Consolas, 'DejaVu Sans Mono', monospace";
      measure.font=font;
      const raw=(input.length?input:["(No text in this view)"]).slice(0,MAX_LINES);
      let truncated=input.length>MAX_LINES, chars=0, lines=[];
      for(const line of raw){
        chars+=line.length; if(chars>MAX_CHARS){truncated=true;break;}
        lines.push(...clampText(measure,line,1260));
        if(lines.length>MAX_LINES){lines=lines.slice(0,MAX_LINES);truncated=true;break;}
      }
      if(!lines.length)lines=["(No terminal text to capture)"];
      if(truncated)lines[lines.length-1]="… additional output omitted";
      const contentWidth=Math.min(1260,Math.max(720,...lines.map(x=>measure.measureText(x).width+20)));
      const w=Math.ceil(contentWidth+2*pad+64), bodyH=lines.length*27+42, headerH=58;
      const h=Math.ceil(pad*2+headerH+bodyH+(signature?34:0));
      // 7.5 megapixels maximum, preserving dimensions/aspect ratio even for long captures.
      const scale=Math.min(preferredScale,Math.sqrt(MAX_PIXELS/(w*h)));
      canvas.width=Math.max(1,Math.floor(w*scale));canvas.height=Math.max(1,Math.floor(h*scale));
      const ctx=canvas.getContext("2d");ctx.scale(canvas.width/w,canvas.height/h);
      const gradient=ctx.createLinearGradient(0,0,w,h);
      t.gradient.forEach((color,i)=>gradient.addColorStop(i/(t.gradient.length-1),color));
      ctx.fillStyle=gradient;ctx.fillRect(0,0,w,h);
      const glow=ctx.createRadialGradient(w*.12,h*.1,0,w*.12,h*.1,Math.max(w,h)*.8);glow.addColorStop(0,"#ffffff2b");glow.addColorStop(1,"#ffffff00");ctx.fillStyle=glow;ctx.fillRect(0,0,w,h);
      const boxW=w-2*pad,boxH=headerH+bodyH;
      ctx.save();ctx.shadowColor=t.shadow;ctx.shadowBlur=35;ctx.shadowOffsetY=14;ctx.fillStyle=t.window;rounded(ctx,pad,pad,boxW,boxH,19);ctx.fill();ctx.restore();
      ctx.save();rounded(ctx,pad,pad,boxW,boxH,19);ctx.clip();
      ctx.fillStyle=t.header;ctx.fillRect(pad,pad,boxW,headerH);
      ctx.strokeStyle=t.border;ctx.globalAlpha=.48;ctx.beginPath();ctx.moveTo(pad,pad+headerH+.5);ctx.lineTo(pad+boxW,pad+headerH+.5);ctx.stroke();ctx.globalAlpha=1;
      const dotColors=["#f17d88","#edc27b","#65d9af"];
      dotColors.forEach((color,i)=>{ctx.beginPath();ctx.arc(pad+25+i*17,pad+29,5,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();});
      const label=($("captureLabel").value.trim()||"Linux terminal").slice(0,60);
      ctx.fillStyle=t.muted;ctx.textBaseline="middle";ctx.textAlign="center";ctx.font="600 15px system-ui, sans-serif";
      ctx.fillText(label,pad+boxW/2,pad+29,boxW-145);
      ctx.textAlign="left";ctx.textBaseline="top";ctx.font=font;
      let y=pad+headerH+21;
      for(const line of lines){
        ctx.fillStyle=/^\s*(?:~|\/[^\s]*|[\w.-]+@[\w.-]+[^ ]*)[%#$]\s/.test(line)?t.prompt:t.text;
        ctx.fillText(line,pad+32,y);y+=27;
      }
      ctx.restore();
      if(signature){ctx.textAlign="right";ctx.textBaseline="middle";ctx.font="600 14px system-ui, sans-serif";ctx.fillStyle=t.window;ctx.fillText("BrowserOS  /  Linux workspace",w-pad,pad+boxH+21);}
      $("captureDimensions").textContent=canvas.width+" × "+canvas.height+" px";
      $("captureNote").textContent=lines.length+" lines • "+(scale+0.01<preferredScale?"Resolution adjusted to protect device memory. ":"")+(truncated?"Large output was limited. ":"")+(scope==="last"&&!snapshot.foundLast?"No command prompt found; showing recent output. ":"")+"Preview is a frozen copy of the terminal.";
    }
    function scheduleRender(){if(pendingFrame)cancelAnimationFrame(pendingFrame);pendingFrame=requestAnimationFrame(()=>{pendingFrame=0;render();});}
    function refresh(){
      snapshot=takeSnapshot();
      const option=$("captureScope").querySelector('option[value="selection"]');option.disabled=!snapshot.selection;
      if(!snapshot.selection&&$("captureScope").value==="selection")$("captureScope").value="visible";
      scheduleRender();
    }
    open.addEventListener("click",()=>{
      snapshot=takeSnapshot();$("captureScope").querySelector('option[value="selection"]').disabled=!snapshot.selection;
      $("captureScope").value=snapshot.selection?"selection":snapshot.foundLast?"last":"recent";
      dialog.showModal();document.body.classList.add("capture-open");scheduleRender();
    });
    function close(){if(dialog.open){document.body.classList.remove("capture-open");dialog.close();}}
    $("captureClose").addEventListener("click",close);
    dialog.addEventListener("cancel",()=>document.body.classList.remove("capture-open"));
    dialog.addEventListener("close",()=>{document.body.classList.remove("capture-open");if(pendingFrame)cancelAnimationFrame(pendingFrame);pendingFrame=0;if(wasAvailable)open.focus({preventScroll:true});snapshot=null;});
    dialog.addEventListener("click",e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();}});
    for(const id of ["captureScope","captureTheme","captureLabel","capturePadding","captureScale","captureBrand"])$(id).addEventListener("input",scheduleRender);
    $("captureRefresh").addEventListener("click",refresh);
    $("captureDownload").addEventListener("click",()=>{
      if(rendering||!dialog.open)return;
      if(pendingFrame){cancelAnimationFrame(pendingFrame);pendingFrame=0;render();}
      rendering=true;$("captureDownload").disabled=true;
      try{
        canvas.toBlob(blob=>{
          if(!blob){$("captureNote").textContent="PNG export failed. Try a smaller capture.";rendering=false;$("captureDownload").disabled=false;return;}
          const a=document.createElement("a"),url=URL.createObjectURL(blob);
          a.href=url;a.download="browseros-terminal-"+new Date().toISOString().replace(/[:.]/g,"-")+".png";
          document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);
          rendering=false;$("captureDownload").disabled=false;
          $("captureNote").textContent="PNG ready. Check your browser's downloads or save dialog.";
        },"image/png");
      }catch{rendering=false;$("captureDownload").disabled=false;$("captureNote").textContent="PNG export failed. Try reducing resolution.";}
    });
    return {setAvailable(available){wasAvailable=Boolean(available);open.disabled=!available;}};
  }
});
