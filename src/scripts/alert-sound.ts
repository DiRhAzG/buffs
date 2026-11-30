export const defaultSound = 'src/sounds/alert_1.mp3';
const storageKey = 'customAlertSound';

export function getCustomSound(): { name: string; data: string } | null {
    try {
        const sound = JSON.parse(localStorage.getItem(storageKey) || 'null');
        return sound && typeof sound.name === 'string' && typeof sound.data === 'string' &&
            /^data:audio\/[\w.+-]+;base64,/.test(sound.data) ? sound : null;
    } catch { return null; }
}

export function saveCustomSound(name: string, data: string): void {
    localStorage.setItem(storageKey, JSON.stringify({ name, data }));
}

export function resetCustomSound(): void {
    localStorage.removeItem(storageKey);
}

export function getAlertSoundSource(): string {
    return getCustomSound()?.data || defaultSound;
}

export function validateSound(source: string): Promise<void> {
    return new Promise((resolve, reject) => {
        const sound = new Audio();
        const finish = (error?: string) => {
            clearTimeout(timeout);
            sound.onloadeddata = null;
            sound.onerror = null;
            sound.removeAttribute('src');
            sound.load();
            if (error) reject(new Error(error)); else resolve();
        };
        const timeout = setTimeout(() => finish('This sound could not be loaded. Try another audio file.'), 10000);
        sound.onloadeddata = () => finish();
        sound.onerror = () => finish('This audio format is not supported. Try an MP3 or WAV file.');
        sound.preload = 'auto';
        sound.src = source;
        sound.load();
    });
}
