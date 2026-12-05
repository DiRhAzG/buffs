import { FONT_CHARACTERS, newFontProject, parseFontProject, compareGlyph, glyphReady, buildFontSheet, findFontMatches } from '../font-builder-model';

it('removes changed and translucent pixels while keeping exact opaque matches', () => {
    const p = newFontProject(3, 1);
    p.glyphs['0'].samples = [
        { name: 'first', pixels: [255,255,255,255, 100,100,100,255, 200,200,200,128] },
        { name: 'second', pixels: [255,255,255,255, 101,100,100,255, 200,200,200,128] },
    ];
    expect(Array.from(compareGlyph(p, '0'))).toEqual([255,255,255,255, 0,0,0,0, 0,0,0,0]);
    expect(p.glyphs['0'].samples[0].pixels[4]).toBe(100);
    p.glyphs['0'].ignored = [0];
    expect(compareGlyph(p, '0').every(v => v === 0)).toBe(true);
    expect(glyphReady(p, '0')).toBe(false);
});

it('requires multiple samples and rejects empty templates for export', () => {
    const p = newFontProject(1, 1);
    expect(() => buildFontSheet(p)).toThrow('two');
    p.glyphs['0'].samples.push({ name: 'one', pixels: [255,255,255,255] });
    expect(glyphReady(p, '0')).toBe(false);
});

it('assembles all characters in row-major filmstrip order with their original pixels', () => {
    const p = newFontProject(2, 2);
    [...FONT_CHARACTERS].forEach((char, i) => {
        const pixels = [i,1,2,255, i,3,4,255, i,5,6,255, i,7,8,255];
        p.glyphs[char].samples = [{name:'a',pixels}, {name:'b',pixels:[...pixels]}];
    });
    const sheet = buildFontSheet(p);
    expect(sheet.length).toBe(24 * 2 * 4);
    [...FONT_CHARACTERS].forEach((char, i) => {
        expect(Array.from(sheet.slice(i*8, i*8+8))).toEqual(p.glyphs[char].samples[0].pixels.slice(0,8));
        expect(Array.from(sheet.slice(96+i*8, 96+i*8+8))).toEqual(p.glyphs[char].samples[0].pixels.slice(8));
    });
});

it('round-trips projects and rejects malformed dimensions, pixel data, and masks', () => {
    const p = newFontProject();
    p.glyphs['h'].samples = [{ name:'test', pixels:new Array(216).fill(255) }]; p.glyphs['h'].ignored=[1];
    expect(parseFontProject(JSON.stringify(p))).toEqual(p);
    expect(() => parseFontProject(JSON.stringify({...p,width:0}))).toThrow();
    p.glyphs['h'].samples[0].pixels[0] = 999;
    expect(() => parseFontProject(JSON.stringify(p))).toThrow();
    expect(() => parseFontProject('{}')).toThrow();
});

it('tests recognition using opaque template pixels and reader tolerance without row wrap', () => {
    const p = newFontProject(2,1);
    p.glyphs['5'].samples = [{name:'a',pixels:[255,255,255,255,0,0,0,0]}, {name:'b',pixels:[255,255,255,255,0,0,0,0]}];
    const image = {width:3,height:1,data:new Uint8ClampedArray([0,0,0,255,245,245,245,255,255,255,255,255])};
    expect(findFontMatches(p,image)).toEqual([{char:'5',x:1,y:0}]);
});

it('exports bar and familiar sheets with the proper character counts and slash placement', () => {
    for (const type of ['bar', 'familiar'] as const) {
        const p = newFontProject(1, 1, type);
        const chars = '0123456789/';
        [...chars].forEach((char, index) => {
            const pixels = [index, 20, 30, 255];
            p.glyphs[char].samples = [{name:'a',pixels}, {name:'b',pixels:[...pixels]}];
        });
        const sheet = buildFontSheet(p);
        expect(sheet.length).toBe(chars.length * 4);
        expect(sheet[10 * 4]).toBe(10);
        expect(parseFontProject(JSON.stringify(p)).fontType).toBe(type);
    }
});

it('loads legacy buff drafts and rejects unknown font types', () => {
    const legacy: any = newFontProject(); delete legacy.fontType;
    expect(parseFontProject(JSON.stringify(legacy)).fontType).toBe('buff');
    expect(() => parseFontProject(JSON.stringify({...legacy,fontType:'unknown'}))).toThrow('font type');
});

it('loads older bar drafts without timer letters and recognizes the slash', () => {
    const p = newFontProject(1, 1, 'bar');
    const pixels = [255, 255, 255, 255];
    p.glyphs['/'].samples = [{name:'a', pixels}, {name:'b', pixels:[...pixels]}];
    p.glyphs['m'] = {samples:[], ignored:[]};
    p.glyphs['h'] = {samples:[], ignored:[]};
    const loaded = parseFontProject(JSON.stringify(p));
    expect(Object.keys(loaded.glyphs).join('')).toBe('0123456789/');
    expect(loaded.glyphs['/']).toEqual(p.glyphs['/']);
    expect(findFontMatches(loaded, {width:1, height:1, data:pixels})).toEqual([{char:'/', x:0, y:0}]);
});
