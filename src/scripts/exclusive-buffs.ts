const exclusiveBuffs = ['vampBuff', 'penanceBuff', 'darknessBuff', 'animateDeadBuff'];

export function enforceExclusiveBuffs(preset = false, preferred?: string): void {
    const suffix = preset ? 'Preset' : '';
    const isActive = (name: string) => preset
        ? (document.getElementById(name + suffix) as HTMLInputElement | null)?.checked
        : localStorage.getItem(name) === 'true';
    const selected = preferred && exclusiveBuffs.includes(preferred) && isActive(preferred)
        ? preferred : exclusiveBuffs.find(isActive);

    for (const name of exclusiveBuffs) {
        const checked = name === selected;
        const input = document.getElementById(name + suffix) as HTMLInputElement | null;
        if (input) input.checked = checked;
        if (!preset) localStorage.setItem(name, String(checked));
    }
}
