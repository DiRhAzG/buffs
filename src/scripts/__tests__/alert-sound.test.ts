import { defaultSound, getAlertSoundSource, getCustomSound, resetCustomSound, saveCustomSound, validateSound } from '../alert-sound';

beforeEach(() => localStorage.clear());

it('uses the saved custom sound until the default is restored', () => {
    expect(getAlertSoundSource()).toBe(defaultSound);
    const data = 'data:audio/mpeg;base64,YWJj';
    saveCustomSound('My alert.mp3', data);
    expect(getCustomSound()?.name).toBe('My alert.mp3');
    expect(getAlertSoundSource()).toBe(data);
    resetCustomSound();
    expect(getAlertSoundSource()).toBe(defaultSound);
});

it('falls back to the default for invalid stored data', () => {
    for (const data of ['{', 'null', JSON.stringify({ name: 'bad', data: 'https://example.com' })]) {
        localStorage.setItem('customAlertSound', data);
        expect(getAlertSoundSource()).toBe(defaultSound);
    }
});

it('reports storage failures without discarding the previous sound', () => {
    saveCustomSound('Existing.wav', 'data:audio/wav;base64,YWJj');
    const setItem = jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('Quota exceeded'); });
    expect(() => saveCustomSound('New.wav', 'data:audio/wav;base64,ZGVm')).toThrow();
    setItem.mockRestore();
    expect(getCustomSound()?.name).toBe('Existing.wav');
});

it('validates audio loading and rejects unsupported files', async () => {
    const original = global.Audio;
    let audio: any;
    global.Audio = jest.fn(() => audio = { load: jest.fn(), removeAttribute: jest.fn() }) as any;
    try {
        const success = validateSound('data:audio/wav;base64,YWJj');
        audio.onloadeddata();
        await expect(success).resolves.toBeUndefined();
        const failure = validateSound('data:audio/wav;base64,YWJj');
        audio.onerror();
        await expect(failure).rejects.toThrow('not supported');
    } finally { global.Audio = original; }
});
