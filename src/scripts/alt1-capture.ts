import * as a1lib from '@alt1/base';
export interface CaptureRegion { x: number; y: number; width: number; height: number; }
export function validateCaptureRegion(region: CaptureRegion, width: number, height: number): void {
    if (![region.x, region.y, region.width, region.height].every(Number.isInteger) || region.x < 0 || region.y < 0 || region.width < 1 || region.height < 1 || region.x + region.width > width || region.y + region.height > height) throw new Error('Choose an area inside the RuneScape window.');
    if (region.width * region.height > 2000000) throw new Error('Select a smaller buff/timer area (under 2 million pixels).');
}
export function sameCapture(a: ImageData | undefined, b: ImageData): boolean {
    return !!a && a.width === b.width && a.height === b.height && a.data.every((v, i) => v === b.data[i]);
}
export function initCapturePanel(host: HTMLElement, onSamples: (files: File[]) => Promise<void>, available: () => boolean = () => true, stateChanged: (active: boolean) => void = () => {}): void {
    host.className = 'capture-panel';
    host.innerHTML = `<details><summary>Alt1 capture</summary><p>Choose the buff/timer area once. Keep it in the same position while collecting.</p><button type="button" data-action="area">Choose area</button><div class="capture-picker" hidden><p>Click the top-left, then bottom-right corner. Refine coordinates below.</p><canvas></canvas></div><div class="capture-fields">${['x','y','width','height'].map((name,i)=>`<label>${name}<input type="number" data-field="${name}" min="${i<2?0:1}" value="${i<2?0:i===2?200:60}"></label>`).join('')}</div><div class="capture-fields"><label>Interval (s)<input type="number" data-field="interval" min="1" max="60" value="2"></label><label>Samples<input type="number" data-field="limit" min="2" max="30" value="10"></label></div><div class="capture-actions"><button type="button" data-action="capture">Capture now</button><button type="button" data-action="start">Start collection</button><button type="button" data-action="stop" disabled>Stop</button></div><p role="status"></p><p>Samples are sent to this tool when collection stops. Unchanged frames are skipped; collection stops after at most 2 minutes.</p></details>`;
    const field = (name: string) => host.querySelector<HTMLInputElement>(`[data-field="${name}"]`)!;
    const button = (name: string) => host.querySelector<HTMLButtonElement>(`[data-action="${name}"]`)!;
    const status = host.querySelector<HTMLElement>('[role="status"]')!;
    const picker = host.querySelector<HTMLElement>('.capture-picker')!, canvas = host.querySelector('canvas')!;
    let active = false, wake: (() => void) | undefined, first: {x:number;y:number} | undefined;
    const api = () => {
        const alt = (window as any).alt1;
        if (!alt) throw new Error('Open the app in Alt1 to capture RuneScape.');
        if (!alt.permissionPixel) throw new Error('Enable pixel permission for this app in Alt1.');
        if (!alt.rsLinked || !(alt.rsWidth > 0 && alt.rsHeight > 0)) throw new Error('Link Alt1 to the RuneScape window first.');
        return alt;
    };
    const region = (): CaptureRegion => ({ x: Number(field('x').value), y: Number(field('y').value), width: Number(field('width').value), height: Number(field('height').value) });
    button('area').onclick = () => {
        try {
            const alt = api();
            const image = a1lib.capture(0, 0, alt.rsWidth, alt.rsHeight);
            canvas.width = image.width; canvas.height = image.height; canvas.getContext('2d')!.putImageData(image, 0, 0);
            picker.hidden = false; first = undefined; status.textContent = 'Click the top-left corner of the desired area.';
        } catch (e) { status.textContent = (e as Error).message; }
    };
    canvas.onclick = event => {
        const rect = canvas.getBoundingClientRect();
        const point = { x: Math.min(canvas.width-1,Math.max(0,Math.floor((event.clientX-rect.left)*canvas.width/rect.width))), y: Math.min(canvas.height-1,Math.max(0,Math.floor((event.clientY-rect.top)*canvas.height/rect.height))) };
        if (!first) { first=point; status.textContent='Now click the bottom-right corner.'; return; }
        const r = {x:Math.min(first.x,point.x),y:Math.min(first.y,point.y),width:Math.abs(first.x-point.x)+1,height:Math.abs(first.y-point.y)+1};
        Object.keys(r).forEach(key=>field(key).value=String((r as any)[key])); first=undefined; picker.hidden=true; status.textContent='Area selected. Capture now or start collection.';
    };
    const lock = (value: boolean) => {
        stateChanged(value);
        host.querySelectorAll<HTMLInputElement|HTMLButtonElement>('input,button').forEach(el=>el.disabled=value);
        button('stop').disabled=!value;
    };
    async function run(collect: boolean) {
        if(active)return;
        if(!available()){status.textContent='Wait for the current operation to finish.';return;}
        const files: File[]=[]; let previous:ImageData|undefined; let delivering=false;
        try {
            const alt=api(),r=region(); validateCaptureRegion(r,alt.rsWidth,alt.rsHeight);
            const limit=collect?Number(field('limit').value):1, seconds=Number(field('interval').value);
            if(!Number.isInteger(limit)||limit<1||limit>30||!Number.isFinite(seconds)||seconds<1||seconds>60)throw new Error('Use 1–60 seconds and 2–30 samples.');
            const interval=Math.max(seconds*1000,Number(alt.captureInterval)||0);
            active=true;lock(true); const deadline=Date.now()+120000;
            while(active&&files.length<limit&&Date.now()<deadline){
                const current=api();validateCaptureRegion(r,current.rsWidth,current.rsHeight);
                const image=a1lib.capture(r.x,r.y,r.width,r.height);
                if(!sameCapture(previous,image)){
                    const output=document.createElement('canvas');output.width=image.width;output.height=image.height;output.getContext('2d')!.putImageData(image,0,0);
                    const blob=await new Promise<Blob>((resolve,reject)=>output.toBlob(b=>b?resolve(b):reject(new Error('Could not encode capture.')),'image/png'));
                    files.push(new File([blob],`capture_${Date.now()}_${files.length+1}.png`,{type:'image/png'}));previous=image;
                }
                status.textContent=`Collected ${files.length}/${limit}. ${collect?'Waiting for changed pixels…':''}`;
                if(!active||!collect||files.length>=limit)break;
                await new Promise<void>(resolve=>{const timer=setTimeout(()=>{wake=undefined;resolve();},Math.min(interval,Math.max(0,deadline-Date.now())));wake=()=>{clearTimeout(timer);wake=undefined;resolve();};});
            }
            active=false;button('stop').disabled=true;
            if(files.length){status.textContent=`Processing ${files.length} captures…`;delivering=true;await onSamples(files);}
            status.textContent=`${files.length} captures added. ${files.length<2&&collect?'Collect while the timer or background changes for more samples.':''}`;
        }catch(e){status.textContent=(e as Error).message;if(files.length&&!delivering){try{await onSamples(files);}catch(deliveryError){status.textContent=(deliveryError as Error).message;}}}
        finally{active=false;lock(false);}
    }
    button('capture').onclick=()=>{void run(false);};button('start').onclick=()=>{void run(true);};
    button('stop').onclick=()=>{active=false;wake?.();};
    window.addEventListener('beforeunload',()=>{active=false;wake?.();});
}
