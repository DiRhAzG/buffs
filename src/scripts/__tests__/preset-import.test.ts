import { importPresets } from '../preset-import';

const preset = { id: 'original', presetName: 'Boss', options: [{ name: 'vampBuffPreset', setting: true }] };

it('adds a single exported preset without overwriting the original or reusing its ID', () => {
    const existing = [preset];
    const result = importPresets(JSON.stringify(preset), existing, () => 'new-id');
    expect(result).toHaveLength(2);
    expect(result[0]).toEqual(preset);
    expect(result[1]).toEqual({ ...preset, id: 'new-id', presetName: 'Boss (2)' });
    expect(existing).toEqual([preset]);
});

it('keeps full collection import compatible with existing exports', () => {
    expect(importPresets(JSON.stringify([preset]), [], () => 'unused')).toEqual([preset]);
});

it('rejects malformed imports', () => {
    for (const data of ['invalid', 'null', '{}', JSON.stringify({ ...preset, options: [{ name: 'vampBuffPreset', setting: 'false' }] })]) {
        expect(() => importPresets(data, [preset], () => 'new-id')).toThrow();
    }
});
