import { enforceExclusiveBuffs } from '../exclusive-buffs';

const names = ['vampBuff', 'penanceBuff', 'darknessBuff', 'animateDeadBuff'];
beforeEach(() => {
    localStorage.clear();
    document.body.innerHTML = names.map(name => ['', 'Preset'].map(suffix =>
        `<input type="checkbox" id="${name}${suffix}">`).join('')).join('');
});

it('switches from an existing buff to the newly enabled buff in storage and the UI', () => {
    localStorage.setItem('vampBuff', 'true');
    localStorage.setItem('darknessBuff', 'true');
    enforceExclusiveBuffs(false, 'darknessBuff');
    for (const name of names) {
        expect(localStorage.getItem(name)).toBe(String(name === 'darknessBuff'));
        expect((document.getElementById(name) as HTMLInputElement).checked).toBe(name === 'darknessBuff');
    }
});

it('resolves conflicting saved selections and permits all buffs to be off', () => {
    names.forEach(name => localStorage.setItem(name, 'true'));
    enforceExclusiveBuffs();
    expect(names.filter(name => localStorage.getItem(name) === 'true')).toEqual(['vampBuff']);
    localStorage.setItem('vampBuff', 'false');
    enforceExclusiveBuffs(false, 'vampBuff');
    expect(names.filter(name => localStorage.getItem(name) === 'true')).toEqual([]);
});

it('enforces preset choices without changing active settings', () => {
    localStorage.setItem('darknessBuff', 'true');
    for (const name of names) (document.getElementById(name + 'Preset') as HTMLInputElement).checked = true;
    enforceExclusiveBuffs(true, 'penanceBuff');
    expect(names.filter(name => (document.getElementById(name + 'Preset') as HTMLInputElement).checked)).toEqual(['penanceBuff']);
    expect(localStorage.getItem('darknessBuff')).toBe('true');
});
