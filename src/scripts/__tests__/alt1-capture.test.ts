import { validateCaptureRegion, sameCapture, initCapturePanel } from '../alt1-capture';
import { buffImageFilename, addBuffNaming } from '../buff-image-naming';

it('validates game-relative capture regions and size limits', () => {
    expect(() => validateCaptureRegion({x:10,y:10,width:100,height:60},800,600)).not.toThrow();
    for(const region of [{x:-1,y:0,width:1,height:1},{x:790,y:0,width:20,height:1},{x:0,y:0,width:0,height:1},{x:0.5,y:0,width:1,height:1}]) expect(()=>validateCaptureRegion(region,800,600)).toThrow();
    expect(()=>validateCaptureRegion({x:0,y:0,width:2000,height:2000},3000,3000)).toThrow('smaller');
});
it('skips unchanged frames but retains changed pixels', () => {
    const a={width:1,height:1,data:new Uint8ClampedArray([1,2,3,255])} as ImageData;
    expect(sameCapture(undefined,a)).toBe(false);
    expect(sameCapture(a,{...a,data:new Uint8ClampedArray(a.data)})).toBe(true);
    expect(sameCapture(a,{...a,data:new Uint8ClampedArray([2,2,3,255])})).toBe(false);
});
it('names known buffs and numbered variants consistently', () => {
    expect(buffImageFilename('overloadBuff','','crop.png')).toBe('overloadBuff.png');
    expect(buffImageFilename('bookBuff','','crop.png')).toBe('bookBuff_1.png');
    expect(buffImageFilename('bookBuff','6','crop.png')).toBe('bookBuff_6.png');
    expect(buffImageFilename('spiritAttractionBuff','2','crop.png')).toBe('spiritAttractionBuff_2.png');
    expect(buffImageFilename('../bad','','crop.png')).toBe('crop.png');
});
it('updates a download when the chosen buff changes', () => {
    const host=document.createElement('div'),link=document.createElement('a');
    addBuffNaming(host,link,'crop.png');
    const select=host.querySelector('select')!; select.value='porterBuff';select.dispatchEvent(new Event('change'));
    expect(link.download).toBe('porterBuff.png');
});
it('explains unavailable capture outside Alt1 without starting collection', () => {
    delete (window as any).alt1;
    const host=document.createElement('div'),callback=jest.fn();initCapturePanel(host,callback);
    host.querySelector<HTMLButtonElement>('[data-action="capture"]')!.click();
    expect(host.textContent).toContain('Open the app in Alt1');expect(callback).not.toHaveBeenCalled();
});

it('collects changed frames, skips duplicates, and delivers the batch at the limit', async () => {
    jest.useFakeTimers();
    const base = require('@alt1/base');
    const originalCapture = base.capture;
    const frame = (v: number) => ({width:1,height:1,data:new Uint8ClampedArray([v,0,0,255])});
    base.capture = jest.fn().mockReturnValueOnce(frame(1)).mockReturnValueOnce(frame(1)).mockReturnValue(frame(2));
    (window as any).alt1 = {permissionPixel:true,rsLinked:true,rsWidth:800,rsHeight:600,captureInterval:100};
    const context=jest.spyOn(HTMLCanvasElement.prototype,'getContext').mockReturnValue({putImageData:jest.fn()} as any);
    const blob=jest.spyOn(HTMLCanvasElement.prototype,'toBlob').mockImplementation(callback=>callback(new Blob(['png'],{type:'image/png'})));
    try {
        const host=document.createElement('div'),callback=jest.fn().mockResolvedValue(undefined);
        initCapturePanel(host,callback);
        host.querySelector<HTMLInputElement>('[data-field="limit"]')!.value='2';
        host.querySelector<HTMLButtonElement>('[data-action="start"]')!.click();
        await jest.advanceTimersByTimeAsync(4000);
        expect(base.capture).toHaveBeenCalledTimes(3);
        expect(callback).toHaveBeenCalledTimes(1);
        expect(callback.mock.calls[0][0]).toHaveLength(2);
        expect(host.querySelector<HTMLButtonElement>('[data-action="stop"]')!.disabled).toBe(true);
        await jest.advanceTimersByTimeAsync(10000);
        expect(base.capture).toHaveBeenCalledTimes(3);
    } finally {
        base.capture=originalCapture;context.mockRestore();blob.mockRestore();delete (window as any).alt1;jest.useRealTimers();
    }
});
