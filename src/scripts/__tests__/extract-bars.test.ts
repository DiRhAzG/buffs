import {validBarCrop,compareBarSamples,BAR_TARGETS} from '../extract-bars';
const sample=(data:number[],width=1,height=2)=>({width,height,data:new Uint8ClampedArray(data)}) as ImageData;
it('compares the full rectangular crop, retaining matching pixels in the lower rows',()=>{
 const a=sample([10,20,30,255,40,50,60,255]);const b=sample([11,20,30,255,40,50,60,255]);
 expect(Array.from(compareBarSamples([a,b]))).toEqual([0,0,0,0,40,50,60,255]);
 expect(a.data[0]).toBe(10);
});
it('rejects unequal sizes, empty masks, and insufficient samples',()=>{
 const a=sample([10,20,30,255,40,50,60,255]);
 expect(()=>compareBarSamples([a])).toThrow('two');
 expect(()=>compareBarSamples([a,sample([10,20,30,255],1,1)])).toThrow('same');
 expect(()=>compareBarSamples([a,sample([0,0,0,255,0,0,0,255])])).toThrow('No matching');
});
it('requires integer crop bounds entirely inside the screenshot',()=>{
 expect(validBarCrop(2,3,8,6,10,10)).toBe(true);
 expect(validBarCrop(-1,0,5,5,10,10)).toBe(false);
 expect(validBarCrop(2,3,9,6,10,10)).toBe(false);
 expect(validBarCrop(0,0,1.5,2,10,10)).toBe(false);
 expect(BAR_TARGETS.map(t=>t.filename)).toEqual(['health.png','prayer_off.png','prayer_on.png','familiar_health.png']);
});
