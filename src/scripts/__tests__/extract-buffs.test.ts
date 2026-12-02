import { findBuffBoxes, normalizeImgurUrl, matchingBuffPixels, keepTopInterior, groupBuffCrops, selectBuffCrops } from '../extract-buffs';

it('compares manually selected icons when order or counts differ', () => {
    expect(selectBuffCrops([['a1', 'b1'], ['b2', 'a2', 'c2'], ['a3']], [0, 1, 0])).toEqual(['a1', 'a2', 'a3']);
    expect(selectBuffCrops([[], ['a1'], ['b2', 'a2']], [0, 0, 1])).toEqual(['a1', 'a2']);
    expect(() => selectBuffCrops([['a1']], [1])).toThrow('Choose an icon');
});

it('allows skipping sources where the desired buff is missing', () => {
    expect(selectBuffCrops([['a1', 'b1'], ['b2'], ['a3']], [0, -1, 0])).toEqual(['a1', 'a3']);
    expect(selectBuffCrops([['a1'], ['b2']], [-1, -1])).toEqual([]);
    expect(() => matchingBuffPixels([])).toThrow('at least two');
    expect(() => matchingBuffPixels([{ width: 1, height: 1, data: new Uint8ClampedArray(4) }])).toThrow('at least two');
});

it('compares two buffs from three screenshots in two separate groups', () => {
    expect(groupBuffCrops([['a1', 'b1'], ['a2', 'b2'], ['a3', 'b3']])).toEqual([
        ['a1', 'a2', 'a3'], ['b1', 'b2', 'b3'],
    ]);
});

it('does not compare unrelated buffs from only one screenshot or mismatched counts', () => {
    expect(groupBuffCrops([['a', 'b']])).toEqual([]);
    expect(() => groupBuffCrops([['a1', 'b1'], ['b2']])).toThrow('different numbers');
    expect(groupBuffCrops([[], ['a1'], ['a2']])).toEqual([['a1', 'a2']]);
});

it('keeps ten interior rows of a 27px icon, preserves its border, and clears the lower interior', () => {
    const original = new Uint8ClampedArray(27 * 27 * 4).fill(255);
    const masked = keepTopInterior(original, 27, 27);
    for (let y = 0; y < 27; y++) for (let x = 0; x < 27; x++) {
        const retained = x === 0 || x === 26 || y === 0 || y === 26 || y <= 10;
        expect(masked[(y * 27 + x) * 4 + 3]).toBe(retained ? 255 : 0);
    }
    expect(original.every(value => value === 255)).toBe(true);
});

it('keeps only exact RGBA matches across all inputs without changing the originals', () => {
    const first = { width: 2, height: 1, data: new Uint8ClampedArray([90, 150, 25, 255, 10, 20, 30, 255]) };
    const second = { ...first, data: new Uint8ClampedArray(first.data) };
    const third = { ...first, data: new Uint8ClampedArray([90, 150, 25, 255, 11, 20, 30, 255]) };
    expect(Array.from(matchingBuffPixels([first, second, third]))).toEqual([90, 150, 25, 255, 0, 0, 0, 0]);
    expect(Array.from(first.data)).toEqual([90, 150, 25, 255, 10, 20, 30, 255]);
    second.data[3] = 254;
    expect(Array.from(matchingBuffPixels([first, second, third]))).toEqual(new Array(8).fill(0));
});

it('rejects comparisons with different dimensions', () => {
    const image = { width: 1, height: 1, data: new Uint8ClampedArray(4) };
    expect(() => matchingBuffPixels([image, { ...image, width: 2 }])).toThrow('same size');
});

it('normalizes direct and single-image Imgur links', () => {
    expect(normalizeImgurUrl(' https://i.imgur.com/rhHFhPO.png ')).toBe('https://i.imgur.com/rhHFhPO.png');
    expect(normalizeImgurUrl('https://imgur.com/rhHFhPO')).toBe('https://i.imgur.com/rhHFhPO.png');
    expect(normalizeImgurUrl('http://www.imgur.com/rhHFhPO.jpg?share=1')).toBe('https://i.imgur.com/rhHFhPO.jpg');
});

it('rejects albums, unrelated hosts, and non-image URLs', () => {
    for (const url of ['bad', 'https://imgur.com/a/abc', 'https://imgur.com/gallery/abc', 'https://imgur.com.evil.test/abc.png', 'https://example.com/a.png', 'https://i.imgur.com/a.mp4', 'ftp://imgur.com/a.png']) {
        expect(() => normalizeImgurUrl(url)).toThrow();
    }
});

function fixture() {
    const image = { width: 100, height: 70, data: new Uint8ClampedArray(100 * 70 * 4) };
    const box = (x: number, y: number, size: number, color: number[]) => {
        for (let n = 0; n < size; n++) for (const [px, py] of [[x + n, y], [x + n, y + size - 1], [x, y + n], [x + size - 1, y + n]]) {
            image.data.set([...color, 255], (py * image.width + px) * 4);
        }
    };
    return { image, box };
}

it('finds green and red borders with exact inclusive crop bounds', () => {
    const { image, box } = fixture();
    box(3, 9, 27, [90, 150, 25]); box(60, 40, 27, [204, 0, 0]);
    expect(findBuffBoxes(image)).toEqual([
        { x: 3, y: 9, size: 27, color: 'green' }, { x: 60, y: 40, size: 27, color: 'red' },
    ]);
});

it('handles an already cropped icon and different square sizes', () => {
    const { image, box } = fixture(); box(0, 0, 35, [90, 150, 25]);
    expect(findBuffBoxes(image)).toEqual([{ x: 0, y: 0, size: 35, color: 'green' }]);
});

it('rejects broken borders and unrelated colors', () => {
    const { image, box } = fixture(); box(3, 9, 27, [90, 150, 25]);
    image.data[(15 * image.width + 3) * 4] = 0;
    box(60, 40, 27, [0, 255, 0]);
    expect(findBuffBoxes(image)).toEqual([]);
});
