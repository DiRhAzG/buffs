import { pixelsWithinTolerance } from '../pixel-tolerance';
import { matchingBuffPixels } from '../extract-buffs';
import { compareBarSamples } from '../extract-bars';
import { newFontProject, compareGlyph, parseFontProject } from '../font-builder-model';

it('uses inclusive channel spread across all samples, not distance from the first alone', () => {
    expect(pixelsWithinTolerance([[100,100,100,255],[105,100,100,255]],0,5)).toBe(true);
    expect(pixelsWithinTolerance([[100,100,100,255],[106,100,100,255]],0,5)).toBe(false);
    expect(pixelsWithinTolerance([[100,100,100,255],[95,100,100,255],[105,100,100,255]],0,5)).toBe(false);
    expect(pixelsWithinTolerance([[100,100,100,255],[100,100,100,254]],0,5)).toBe(false);
});
it('applies tolerance to both extraction modes while retaining the first sample colors', () => {
    const samples = [100,105,103].map(v=>({width:1,height:1,data:new Uint8ClampedArray([v,100,100,255])} as ImageData));
    expect(Array.from(matchingBuffPixels(samples))).toEqual([0,0,0,0]);
    expect(Array.from(matchingBuffPixels(samples,5))).toEqual([100,100,100,255]);
    expect(Array.from(compareBarSamples(samples,5))).toEqual([100,100,100,255]);
    expect(()=>compareBarSamples(samples,4)).toThrow('No matching');
});
it('saves font tolerance, loads legacy drafts as exact, and still excludes translucent pixels', () => {
    const p = newFontProject(1,1); p.tolerance=5;
    p.glyphs['0'].samples=[100,105,103].map(v=>({name:'sample',pixels:[v,100,100,255]}));
    expect(Array.from(compareGlyph(p,'0'))).toEqual([100,100,100,255]);
    expect(parseFontProject(JSON.stringify(p)).tolerance).toBe(5);
    expect(parseFontProject(JSON.stringify({...p,tolerance:undefined})).tolerance).toBe(0);
    expect(()=>parseFontProject(JSON.stringify({...p,tolerance:-1}))).toThrow('Tolerance');
    p.glyphs['0'].samples[1].pixels[3]=254;
    expect(Array.from(compareGlyph(p,'0'))).toEqual([0,0,0,0]);
});
it('keeps tolerance independent for each glyph and preserves it in saved projects', () => {
    const p = newFontProject(1,1);
    for (const char of ['0','1']) p.glyphs[char].samples=[100,105].map(v=>({name:'sample',pixels:[v,100,100,255]}));
    p.glyphs['0'].tolerance=5;
    expect(compareGlyph(p,'0')[3]).toBe(255);
    expect(compareGlyph(p,'1')[3]).toBe(0);
    const loaded=parseFontProject(JSON.stringify(p));
    expect(compareGlyph(loaded,'0')[3]).toBe(255);
    expect(compareGlyph(loaded,'1')[3]).toBe(0);
});
