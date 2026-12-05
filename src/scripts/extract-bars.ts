import { pixelsWithinTolerance, validTolerance } from './pixel-tolerance';
import { addPixelEditor } from './pixel-editor';
export const BAR_TARGETS = [
    { label: 'Health', filename: 'health.png' },
    { label: 'Prayer off', filename: 'prayer_off.png' },
    { label: 'Prayer on', filename: 'prayer_on.png' },
    { label: 'Familiar health', filename: 'familiar_health.png' },
];
export function validBarCrop(x: number,y: number,w: number,h: number,width: number,height: number): boolean {
    return [x,y,w,h].every(Number.isInteger)&&x>=0&&y>=0&&w>0&&h>0&&w<=128&&h<=128&&x+w<=width&&y+h<=height;
}
export function compareBarSamples(samples: ImageData[], tolerance = 0): Uint8ClampedArray {
    if(samples.length<2)throw new Error('Add at least two aligned samples.');
    const first=samples[0];
    if(samples.some(s=>s.width!==first.width||s.height!==first.height))throw new Error('Use the same crop width and height for every sample.');
    const out=new Uint8ClampedArray(first.data);
    for(let i=0;i<out.length;i+=4)if(first.data[i+3]!==255||!pixelsWithinTolerance(samples.map(s=>s.data),i,tolerance))out.fill(0,i,i+4);
    if(!out.some((v,i)=>i%4===3&&v>0))throw new Error('No matching pixels remain. Check alignment or select a more stable part of the bar.');
    return out;
}
export function createBarExtraction(host:HTMLElement, registerUrl:(url:string)=>void) {
    const heading=document.createElement('div');heading.className='bar-extract-tools';
    heading.innerHTML='<h3>Bar locator</h3><p>Crop a stable icon or corner, avoiding the changing fill and numbers. Use matching crop sizes across screenshots.</p><select aria-label="Bar image name"></select><p>Yellow = locator crop. Cyan = the current reader area (125 × 27, starting 5 pixels left/up). Position the locator so that area includes the bar numbers.</p><label>Comparison tolerance <input class="bar-tolerance" type="number" min="0" max="255" step="1" value="0"></label><p>0 = exact; maximum RGB difference across all samples, inclusive. Compare again to apply changes and reset pixel edits.</p><button type="button">Compare samples</button><p role="status"></p><div class="bar-sample-list"></div><div class="bar-comparison"></div><p>Save the PNG in src/images/100%/ and rebuild. No top-40% mask is applied.</p>';
    host.appendChild(heading);
    const target=heading.querySelector('select')!;BAR_TARGETS.forEach(t=>target.add(new Option(t.label,t.filename)));
    const status=heading.querySelector('[role="status"]')!;
    const list=heading.querySelector<HTMLElement>('.bar-sample-list')!,comparison=heading.querySelector<HTMLElement>('.bar-comparison')!;
    const samples:{pixels:ImageData;row:HTMLElement}[]=[];
    const downloads:HTMLAnchorElement[]=[];
    target.onchange=()=>downloads.forEach(link=>link.download=target.value);
    async function showPng(pixels:ImageData,parent:HTMLElement,label:string){
        const canvas=document.createElement('canvas');canvas.width=pixels.width;canvas.height=pixels.height;canvas.getContext('2d')!.putImageData(pixels,0,0);
        const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('Could not encode PNG.')),'image/png'));
        const url=URL.createObjectURL(blob);registerUrl(url);
        const img=document.createElement('img');img.src=url;img.width=pixels.width;img.height=pixels.height;img.alt=label;
        const link=document.createElement('a');link.href=url;link.download=target.value;link.textContent=`${label} · ${pixels.width} × ${pixels.height}`;downloads.push(link);
        parent.appendChild(img);parent.appendChild(link);
        if(parent===comparison)addPixelEditor(parent,pixels,link,img);
    }
    const compare=heading.querySelector('button')!;
    compare.onclick=async()=>{
        compare.disabled=true;
        try{const tolerance=Number(heading.querySelector<HTMLInputElement>('.bar-tolerance')!.value);if(!validTolerance(tolerance))throw new Error('Tolerance must be a whole number from 0 to 255.');const data=compareBarSamples(samples.map(s=>s.pixels),tolerance);const pixels=new ImageData(samples[0].pixels.width,samples[0].pixels.height);pixels.data.set(data);comparison.textContent='';await showPng(pixels,comparison,'Download comparison');status.textContent=`Compared ${samples.length} samples; differences are transparent.`;}
        catch(e){status.textContent=(e as Error).message;}finally{compare.disabled=false;}
    };
    return {addSource(canvas:HTMLCanvasElement,section:HTMLElement,name:string){
        const controls=document.createElement('div');controls.className='bar-crop-controls';
        controls.innerHTML='<div class="capture-fields">'+['X','Y','W','H'].map((n,i)=>`<label>${n}<input aria-label="Crop ${n}" type="number" min="${i<2?0:1}" value="${i<2?0:12}"></label>`).join('')+'</div><label>Zoom <select><option value="1">1×</option><option value="2">2×</option><option value="4" selected>4×</option><option value="8">8×</option></select></label><div class="bar-crop-scroll"><canvas></canvas></div><button type="button">Add crop sample</button>';
        section.appendChild(controls);const fields=Array.from(controls.querySelectorAll('input')),zoom=controls.querySelector('select')!,preview=controls.querySelector('canvas')!,add=controls.querySelector('button')!;
        fields[2].value=String(Math.min(12,canvas.width));fields[3].value=String(Math.min(12,canvas.height));
        function draw(){preview.width=canvas.width;preview.height=canvas.height;preview.style.width=canvas.width*Number(zoom.value)+'px';preview.style.height=canvas.height*Number(zoom.value)+'px';const ctx=preview.getContext('2d')!;ctx.drawImage(canvas,0,0);const [x,y,w,h]=fields.map(f=>Number(f.value));ctx.lineWidth=1;ctx.strokeStyle='#5deaff';ctx.strokeRect(x-5+.5,y-5+.5,124,26);ctx.strokeStyle='#ffdc72';ctx.strokeRect(x+.5,y+.5,w-1,h-1);}
        fields.forEach(f=>f.onchange=draw);zoom.onchange=draw;
        preview.onclick=event=>{const rect=preview.getBoundingClientRect();fields[0].value=String(Math.floor((event.clientX-rect.left)*canvas.width/rect.width));fields[1].value=String(Math.floor((event.clientY-rect.top)*canvas.height/rect.height));draw();};
        add.onclick=async()=>{
            const [x,y,w,h]=fields.map(f=>Number(f.value));if(!validBarCrop(x,y,w,h,canvas.width,canvas.height)){status.textContent='Keep the entire crop inside the image, with dimensions from 1 to 128.';return;}
            add.disabled=true;
            try{
                const pixels=canvas.getContext('2d')!.getImageData(x,y,w,h),row=document.createElement('div');row.className='extracted-buff';
                const caption=document.createElement('span');caption.textContent=name;row.appendChild(caption);
                await showPng(pixels,row,'Download crop');const entry={pixels,row};samples.push(entry);comparison.textContent='';
                const remove=document.createElement('button');remove.textContent='Remove';remove.onclick=()=>{samples.splice(samples.indexOf(entry),1);row.remove();comparison.textContent='';status.textContent=`${samples.length} samples.`;};row.appendChild(remove);list.appendChild(row);status.textContent=`${samples.length} samples ready.`;
            }catch(e){status.textContent=(e as Error).message;}finally{add.disabled=false;}
        };draw();
    }};
}
