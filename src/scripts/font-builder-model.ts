export const FONT_CHARACTERS = '0123456789mh';
export interface FontSample { name: string; pixels: number[]; }
export interface FontGlyph { samples: FontSample[]; ignored: number[]; }
export interface FontProject { version: 1; width: number; height: number; glyphs: { [character: string]: FontGlyph }; }
export function newFontProject(width = 6, height = 9): FontProject {
    const glyphs: FontProject['glyphs'] = {};
    for (const character of FONT_CHARACTERS) glyphs[character] = { samples: [], ignored: [] };
    return { version: 1, width, height, glyphs };
}
export function parseFontProject(text: string): FontProject {
    const value = JSON.parse(text);
    if (value?.version !== 1 || !Number.isInteger(value.width) || !Number.isInteger(value.height) ||
        value.width < 1 || value.width > 32 || value.height < 1 || value.height > 32) throw new Error('Invalid font project dimensions.');
    const clean = newFontProject(value.width, value.height);
    for (const char of FONT_CHARACTERS) {
        const glyph = value.glyphs?.[char];
        if (!glyph || !Array.isArray(glyph.samples) || glyph.samples.length > 100 || !Array.isArray(glyph.ignored) ||
            glyph.ignored.some((n: number) => !Number.isInteger(n) || n < 0 || n >= value.width * value.height)) throw new Error('Invalid character samples.');
        clean.glyphs[char] = { ignored: [...glyph.ignored], samples: glyph.samples.map((sample: FontSample) => {
            if (typeof sample.name !== 'string' || !Array.isArray(sample.pixels) || sample.pixels.length !== value.width * value.height * 4 ||
                sample.pixels.some(n => !Number.isInteger(n) || n < 0 || n > 255)) throw new Error('Invalid sample pixels.');
            return { name: sample.name, pixels: [...sample.pixels] };
        }) };
    }
    return clean;
}
export function compareGlyph(project: FontProject, character: string): Uint8ClampedArray {
    const { samples, ignored } = project.glyphs[character];
    const result = new Uint8ClampedArray(project.width * project.height * 4);
    if (!samples.length) return result;
    for (let i = 0; i < result.length; i += 4) {
        if (ignored.includes(i / 4) || samples[0].pixels[i + 3] !== 255) continue;
        if (samples.every(sample => [0, 1, 2, 3].every(channel => sample.pixels[i + channel] === samples[0].pixels[i + channel]))) {
            result.set(samples[0].pixels.slice(i, i + 4), i);
        }
    }
    return result;
}
export function glyphReady(project: FontProject, char: string): boolean {
    return project.glyphs[char].samples.length >= 2 && compareGlyph(project, char).some((v, i) => i % 4 === 3 && v === 255);
}
export function buildFontSheet(project: FontProject): Uint8ClampedArray {
    if ([...FONT_CHARACTERS].some(char => !glyphReady(project, char))) throw new Error('Each character needs at least two samples and at least one retained pixel.');
    const result = new Uint8ClampedArray(project.width * 12 * project.height * 4);
    [...FONT_CHARACTERS].forEach((char, slot) => {
        const glyph = compareGlyph(project, char);
        for (let y = 0; y < project.height; y++) {
            result.set(glyph.slice(y * project.width * 4, (y + 1) * project.width * 4), (y * project.width * 12 + slot * project.width) * 4);
        }
    });
    return result;
}
export function findFontMatches(project: FontProject, image: { width: number; height: number; data: ArrayLike<number> }): { char: string; x: number; y: number }[] {
    const matches: { char: string; x: number; y: number }[] = [];
    for (const char of FONT_CHARACTERS) {
        if (!glyphReady(project, char)) continue;
        const glyph = compareGlyph(project, char);
        const indices: number[] = [];
        for (let i = 0; i < glyph.length; i += 4) if (glyph[i + 3]) indices.push(i);
        for (let y = 0; y <= image.height - project.height; y++) for (let x = 0; x <= image.width - project.width; x++) {
            if (indices.every(i => {
                const pixel = i / 4;
                const target = ((y + Math.floor(pixel / project.width)) * image.width + x + pixel % project.width) * 4;
                return [0, 1, 2, 3].every(channel => Math.abs(glyph[i + channel] - image.data[target + channel]) < 15);
            })) {
                matches.push({ char, x, y });
                if (matches.length >= 500) return matches;
            }
        }
    }
    return matches.sort((a, b) => a.y - b.y || a.x - b.x);
}
