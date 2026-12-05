import { editPixelArea, addPixelEditor } from '../pixel-editor';

it('clears a dragged rectangle in either direction without changing pixels outside it',()=>{
 const original=new Uint8ClampedArray(4*3*4).fill(255),edited=new Uint8ClampedArray(original);
 editPixelArea(edited,original,4,3,2,2,1,1);
 for(let y=0;y<3;y++)for(let x=0;x<4;x++)expect(edited[(y*4+x)*4+3]).toBe(x>=1&&x<=2&&y>=1?0:255);
 expect(original.every(v=>v===255)).toBe(true);
 editPixelArea(edited,original,4,3,1,1,2,2,true);
 expect(edited).toEqual(original);
});

it('clips edits at image bounds and restores original transparency',()=>{
 const original=new Uint8ClampedArray([10,20,30,255,0,0,0,0]),edited=new Uint8ClampedArray(original);
 editPixelArea(edited,original,2,1,-20,-20,20,20);expect(edited.every(v=>v===0)).toBe(true);
 editPixelArea(edited,original,2,1,0,0,1,0,true);expect(edited).toEqual(original);
});

it('applies a rectangle drag to the download and supports undo',()=>{
 const data=new WeakMap<HTMLCanvasElement,Uint8ClampedArray>();
 const ctx=jest.spyOn(HTMLCanvasElement.prototype,'getContext').mockImplementation(function(this:HTMLCanvasElement){const canvas=this;return {createImageData:(w:number,h:number)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4)}),putImageData:(p:ImageData)=>data.set(canvas,new Uint8ClampedArray(p.data)),fillRect:()=>{},drawImage:()=>{},beginPath:()=>{},moveTo:()=>{},lineTo:()=>{},stroke:()=>{},strokeRect:()=>{}} as any;});
 const encode=jest.spyOn(HTMLCanvasElement.prototype,'toDataURL').mockImplementation(function(this:HTMLCanvasElement){return 'data:image/png;base64,'+Array.from(data.get(this)||[]).join(',');});
 try{
 const host=document.createElement('div'),link=document.createElement('a'),preview=document.createElement('img');
 addPixelEditor(host,{width:2,height:2,data:new Uint8ClampedArray(16).fill(255)} as ImageData,link,preview);
 const canvas=host.querySelector('canvas')!;canvas.setPointerCapture=()=>{};canvas.hasPointerCapture=()=>false;
 canvas.getBoundingClientRect=()=>({left:0,top:0,width:16,height:16}) as DOMRect;
 host.querySelector('select')!.value='rectangle';
 const pointer=(type:string,x:number,y:number)=>{const event=new Event(type);Object.assign(event,{button:0,pointerId:1,clientX:x,clientY:y});const handler=canvas[type as keyof HTMLCanvasElement] as (event:PointerEvent)=>void; handler.call(canvas,event as PointerEvent);};
 pointer('onpointerdown',1,1);pointer('onpointermove',15,1);pointer('onpointerup',15,1);
 expect(link.href).toContain('0,0,0,0,0,0,0,0,255,255,255,255');
 host.querySelector<HTMLButtonElement>('[data-undo]')!.click();
 expect(link.href).toContain(new Array(16).fill(255).join(','));
 }finally{ctx.mockRestore();encode.mockRestore();}
});

