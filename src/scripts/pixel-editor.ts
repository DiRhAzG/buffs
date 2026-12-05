export function editPixelArea(target: Uint8ClampedArray, original: Uint8ClampedArray, width: number, height: number, x1: number,y1: number,x2: number,y2: number,restore=false): void {
    for(let y=Math.max(0,Math.min(y1,y2));y<=Math.min(height-1,Math.max(y1,y2));y++)for(let x=Math.max(0,Math.min(x1,x2));x<=Math.min(width-1,Math.max(x1,x2));x++){
        const i=(y*width+x)*4;
        if(restore)target.set(original.slice(i,i+4),i);else target.fill(0,i,i+4);
    }
}
export function addPixelEditor(host:HTMLElement,pixels:ImageData,link:HTMLAnchorElement,preview:HTMLImageElement):void{
    const original=new Uint8ClampedArray(pixels.data),working=new Uint8ClampedArray(original),history:Uint8ClampedArray[]=[];
    const details=document.createElement('details');details.className='pixel-editor';
    details.innerHTML='<summary>Edit pixels</summary><div class="pixel-editor-tools"><select aria-label="Pixel editing tool"><option value="erase">Erase brush</option><option value="rectangle">Clear rectangle</option><option value="restore">Restore brush</option></select><label>Zoom <select aria-label="Pixel editor zoom"><option>4</option><option selected>8</option><option>12</option><option>16</option></select></label><button type="button" data-undo>Undo</button><button type="button" data-reset>Reset</button></div><p>Drag to erase or restore. Clear rectangle removes the selected area on release. Downloads update automatically.</p><div class="pixel-editor-scroll"><canvas aria-label="Pixel editor"></canvas></div><p role="status"></p>';
    host.appendChild(details);
    const selects=details.querySelectorAll('select'),tool=selects[0],zoom=selects[1],canvas=details.querySelector('canvas')!;
    const undo=details.querySelector<HTMLButtonElement>('[data-undo]')!,reset=details.querySelector<HTMLButtonElement>('[data-reset]')!,status=details.querySelector('[role="status"]')!;
    const output=document.createElement('canvas');output.width=pixels.width;output.height=pixels.height;
    let start:{x:number;y:number}|null=null,last:{x:number;y:number}|null=null,stroke:Uint8ClampedArray|null=null;
    const point=(event:PointerEvent)=>{const rect=canvas.getBoundingClientRect();return{x:Math.max(0,Math.min(pixels.width-1,Math.floor((event.clientX-rect.left)*pixels.width/rect.width))),y:Math.max(0,Math.min(pixels.height-1,Math.floor((event.clientY-rect.top)*pixels.height/rect.height)))}};
    function render(update=true){
        const ctx=output.getContext('2d')!,image=ctx.createImageData(pixels.width,pixels.height);image.data.set(working);ctx.putImageData(image,0,0);
        const scale=Number(zoom.value);canvas.width=pixels.width*scale;canvas.height=pixels.height*scale;const view=canvas.getContext('2d')!;view.imageSmoothingEnabled=false;
        for(let y=0;y<pixels.height;y++)for(let x=0;x<pixels.width;x++){view.fillStyle=(x+y)%2?'#29404b':'#142731';view.fillRect(x*scale,y*scale,scale,scale);}
        view.drawImage(output,0,0,canvas.width,canvas.height);view.strokeStyle='#ffffff25';view.lineWidth=1;view.beginPath();for(let x=0;x<=canvas.width;x+=scale){view.moveTo(x+.5,0);view.lineTo(x+.5,canvas.height);}for(let y=0;y<=canvas.height;y+=scale){view.moveTo(0,y+.5);view.lineTo(canvas.width,y+.5);}view.stroke();
        if(start&&last&&tool.value==='rectangle'){view.strokeStyle='#ffdc72';view.lineWidth=2;view.strokeRect(Math.min(start.x,last.x)*scale+1,Math.min(start.y,last.y)*scale+1,(Math.abs(start.x-last.x)+1)*scale-2,(Math.abs(start.y-last.y)+1)*scale-2);}
        if(update){const url=output.toDataURL('image/png');link.href=url;preview.src=url;}
        undo.disabled=!history.length;
    }
    const remember=(snapshot:Uint8ClampedArray)=>{history.push(snapshot);if(history.length>50)history.shift();};
    function brush(a:{x:number;y:number},b:{x:number;y:number}){
        const steps=Math.max(Math.abs(b.x-a.x),Math.abs(b.y-a.y));
        for(let n=0;n<=steps;n++){const t=steps?n/steps:0,x=Math.round(a.x+(b.x-a.x)*t),y=Math.round(a.y+(b.y-a.y)*t);editPixelArea(working,original,pixels.width,pixels.height,x,y,x,y,tool.value==='restore');}
    }
    canvas.onpointerdown=event=>{if(event.button!==0)return;event.preventDefault();start=last=point(event);stroke=new Uint8ClampedArray(working);canvas.setPointerCapture(event.pointerId);if(tool.value!=='rectangle')brush(start,start);render(tool.value!=='rectangle');};
    canvas.onpointermove=event=>{if(!start||!last)return;const next=point(event);if(tool.value!=='rectangle')brush(last,next);last=next;render(tool.value!=='rectangle');};
    canvas.onpointerup=event=>{if(!start||!stroke)return;const end=point(event);if(tool.value==='rectangle')editPixelArea(working,original,pixels.width,pixels.height,start.x,start.y,end.x,end.y);else if(last)brush(last,end);remember(stroke);start=last=null;stroke=null;if(canvas.hasPointerCapture(event.pointerId))canvas.releasePointerCapture(event.pointerId);render();status.textContent='Edits applied to the download.';};
    canvas.onpointercancel=()=>{if(stroke)working.set(stroke);start=last=null;stroke=null;render();};
    undo.onclick=()=>{const prior=history.pop();if(prior){working.set(prior);render();status.textContent='Last edit undone.';}};
    reset.onclick=()=>{remember(new Uint8ClampedArray(working));working.set(original);render();status.textContent='Original comparison restored.';};
    zoom.onchange=()=>render(false);render(false);
}
