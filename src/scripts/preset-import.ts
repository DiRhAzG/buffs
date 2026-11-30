interface Preset {
    id: string;
    presetName: string;
    options: { name: string; setting: boolean }[];
}

export function importPresets(data: string, existing: Preset[], newId: () => string): Preset[] {
    const parsed = JSON.parse(data);
    const presets = Array.isArray(parsed) ? parsed : [parsed];
    for (const preset of presets) {
        if (!preset || typeof preset.id !== 'string' || typeof preset.presetName !== 'string' ||
            !Array.isArray(preset.options) || preset.options.some((option: any) =>
                !option || typeof option.name !== 'string' || typeof option.setting !== 'boolean')) {
            throw new Error('Choose a valid exported preset or preset collection.');
        }
    }
    // Preserve the existing collection import behavior. Single presets are added as copies.
    if (Array.isArray(parsed)) return presets;
    const copy = { ...parsed, id: newId() };
    const baseName = copy.presetName;
    let number = 2;
    while (existing.some(preset => preset.presetName === copy.presetName)) {
        copy.presetName = `${baseName} (${number++})`;
    }
    return [...existing, copy];
}
