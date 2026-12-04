import { buffRegistry } from './buff-registry.js';
const buffs = buffRegistry as { name: string; friendlyName: string; skilling: boolean }[];
export function buffImageFilename(name: string, variant: string, fallback: string): string {
    if (!buffs.some(buff => buff.name === name)) return fallback;
    const suffix = /^\d+$/.test(variant) && Number(variant) > 0 ? '_' + Number(variant) : name === 'bookBuff' ? '_1' : '';
    return name + suffix + '.png';
}
export function addBuffNaming(host: HTMLElement, link: HTMLAnchorElement, fallback: string, initial = ''): void {
    const controls=document.createElement('div');controls.className='buff-naming';
    const select=document.createElement('select');select.setAttribute('aria-label','Buff image name');
    select.add(new Option('Choose buff name…',''));
    for(const skilling of [false,true]){
        const group=document.createElement('optgroup');group.label=skilling?'Skilling':'Combat';
        buffs.filter(buff=>buff.skilling===skilling).forEach(buff=>group.appendChild(new Option(buff.friendlyName,buff.name)));
        select.appendChild(group);
    }
    select.value=initial;
    const variant=document.createElement('input');variant.type='number';variant.min='1';variant.step='1';variant.placeholder='Variant';variant.setAttribute('aria-label','Optional numbered variant');
    const filename=document.createElement('small');
    const update=()=>{link.download=buffImageFilename(select.value,variant.value,fallback);filename.textContent=link.download;};
    select.onchange=update;variant.oninput=update;update();
    controls.appendChild(select);controls.appendChild(variant);controls.appendChild(filename);host.appendChild(controls);
}
