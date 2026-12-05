import { pixelsWithinTolerance, validTolerance } from './pixel-tolerance';
import { initCapturePanel } from './alt1-capture';
import { addBuffNaming } from './buff-image-naming';
import { createBarExtraction } from './extract-bars';
import { addPixelEditor } from './pixel-editor';
export interface BuffBox { x: number; y: number; size: number; color: string; }

export function selectBuffCrops<T>(sources: T[][], selections: number[]): T[] {
    return sources.reduce<T[]>((selected, source, index) => {
        if (source.length) {
            const choice = selections[index];
            if (choice === -1) return selected;
            if (!Number.isInteger(choice) || choice < 0 || choice >= source.length) throw new Error('Choose an icon from each source image.');
            selected.push(source[choice]);
        }
        return selected;
    }, []);
}

export function groupBuffCrops<T>(sources: T[][]): T[][] {
    const populated = sources.filter(source => source.length > 0);
    if (populated.length < 2) return [];
    const count = populated[0].length;
    if (populated.some(source => source.length !== count)) {
        throw new Error('Images contain different numbers of buffs. Use images with the same buffs in the same order to compare them. Individual crops are still available.');
    }
    return populated[0].map((_, index) => populated.map(source => source[index]));
}

export function keepTopInterior(data: Uint8ClampedArray, width: number, height: number): Uint8ClampedArray {
    const result = new Uint8ClampedArray(data);
    const retainedRows = Math.floor(Math.max(0, height - 2) * 0.4);
    for (let y = 1 + retainedRows; y < height - 1; y++) {
        for (let x = 1; x < width - 1; x++) result.fill(0, (y * width + x) * 4, (y * width + x) * 4 + 4);
    }
    return result;
}

export function matchingBuffPixels(images: { width: number; height: number; data: Uint8ClampedArray }[], tolerance = 0): Uint8ClampedArray {
    if (images.length < 2) throw new Error('Choose at least two images to compare.');
    const first = images[0];
    if (images.some(image => image.width !== first.width || image.height !== first.height)) {
        throw new Error('Comparison requires icons of the same size. Individual crops are still available.');
    }
    const result = new Uint8ClampedArray(first.data);
    // Preserve the first sample color when every sample is within the inclusive tolerance.
    for (let i = 0; i < result.length; i += 4) {
        if (!pixelsWithinTolerance(images.map(image => image.data), i, tolerance)) {
            result.fill(0, i, i + 4);
        }
    }
    return result;
}

export function normalizeImgurUrl(value: string): string {
    let url: URL;
    try { url = new URL(value.trim()); } catch { throw new Error('Enter a valid Imgur image URL.'); }
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.port ||
        !['imgur.com', 'www.imgur.com', 'i.imgur.com'].includes(url.hostname)) {
        throw new Error('Use an imgur.com or i.imgur.com image link.');
    }
    const match = url.pathname.match(/^\/([a-zA-Z0-9]+)(\.(?:png|jpg|jpeg|webp))?\/?$/i);
    if (!match) throw new Error('Use a single image link, not an Imgur album or gallery.');
    return `https://i.imgur.com/${match[1]}${match[2] || '.png'}`;
}

export function findBuffBoxes(image: { width: number; height: number; data: ArrayLike<number> }): BuffBox[] {
    const { width, height, data } = image;
    const colorAt = (x: number, y: number): string => {
        const i = (y * width + x) * 4;
        if (data[i + 3] !== 255) return '';
        if (data[i] === 90 && data[i + 1] === 150 && data[i + 2] === 25) return 'green';
        if (data[i] === 204 && data[i + 1] === 0 && data[i + 2] === 0) return 'red';
        return '';
    };
    const boxes: BuffBox[] = [];
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const color = colorAt(x, y);
            if (!color || (x > 0 && colorAt(x - 1, y) === color)) continue;
            let end = x;
            while (end < width && colorAt(end, y) === color) end++;
            const size = end - x;
            if (size < 12 || size > 128 || y + size > height) continue;
            if (boxes.some(box => x >= box.x && y >= box.y && x + size <= box.x + box.size && y + size <= box.y + box.size)) continue;
            let complete = true;
            for (let offset = 0; offset < size; offset++) {
                if (colorAt(x, y + offset) !== color || colorAt(end - 1, y + offset) !== color ||
                    colorAt(x + offset, y + size - 1) !== color) { complete = false; break; }
            }
            if (complete) boxes.push({ x, y, size, color });
        }
    }
    return boxes;
}

export function initBuffExtractor(): void {
    const input = document.getElementById('extractImages') as HTMLInputElement;
    const results = document.getElementById('extractResults')!;
    const status = document.getElementById('extractStatus')!;
    const urlInput = document.getElementById('extractUrls') as HTMLTextAreaElement;
    const urlButton = document.getElementById('extractUrlButton') as HTMLButtonElement;
    let urls: string[] = [];
    let busy = false;
    const mode = document.createElement('select');
    mode.setAttribute('aria-label', 'Extraction mode');
    mode.add(new Option('Buff icons (automatic border)', 'buff'));
    mode.add(new Option('Bar locators (manual crop)', 'bar'));
    document.getElementById('extract-content')!.prepend(mode);
    let captureActive = false;
    let capturedFiles: File[] = [];
    const captureHost = document.createElement('div');
    document.getElementById('extract-content')!.insertBefore(captureHost, input.parentElement === document.getElementById('extract-content') ? input : results);
    initCapturePanel(captureHost, async files => {
        capturedFiles = [...capturedFiles, ...files].slice(-30);
        await processImages(capturedFiles.map(file => ({name: file.name, file})));
    }, () => !busy, active => {
        captureActive = active;
        input.disabled = urlButton.disabled = urlInput.disabled = active || busy;
        mode.disabled = active || busy;
    });
    async function processImages(files: { name: string; file?: File; url?: string }[]) {
        if (busy) return;
        if (!files.length) return;
        busy = true;
        mode.disabled = true;
        input.disabled = urlButton.disabled = urlInput.disabled = true;
        urls.forEach(url => URL.revokeObjectURL(url)); urls = [];
        results.textContent = '';
        results.onchange = null;
        const barMode = mode.value === 'bar';
        const barEditor = barMode ? createBarExtraction(results, url => urls.push(url)) : null;
        let count = 0;
        const sourceCrops: ImageData[][] = [];
        const selections: number[] = [];
        for (const file of files) {
            const fileCrops: ImageData[] = [];
            const sourceIndex = sourceCrops.length;
            sourceCrops.push(fileCrops);
            selections.push(0);
            status.textContent = `Processing ${file.name}…`;
            const section = document.createElement('section');
            const title = document.createElement('h3'); title.textContent = file.name;
            section.appendChild(title); results.appendChild(section);
            const skipLabel = document.createElement('label'); skipLabel.className = 'extract-choice';
            const skip = document.createElement('input'); skip.type = 'radio'; skip.name = 'extract-source-' + sourceIndex;
            skip.setAttribute('aria-label', 'Skip ' + file.name);
            skip.addEventListener('change', () => { selections[sourceIndex] = -1; });
            skipLabel.appendChild(skip); skipLabel.appendChild(document.createTextNode('Skip this image'));
            section.appendChild(skipLabel);
            if (barMode) skipLabel.hidden = true;
            let source = '';
            try {
                source = file.file ? URL.createObjectURL(file.file) : normalizeImgurUrl(file.url!);
                const image = await new Promise<HTMLImageElement>((resolve, reject) => {
                    const img = new Image();
                    const timer = setTimeout(() => {
                        img.onload = img.onerror = null; img.src = '';
                        reject(new Error('Image loading timed out. Save the image and upload it instead.'));
                    }, 20000);
                    img.onload = () => { clearTimeout(timer); resolve(img); };
                    img.onerror = () => {
                        clearTimeout(timer);
                        reject(new Error(file.file ? 'Could not read this image.' : 'Imgur could not load this image or blocked access. Use a direct image link, or save the image and upload it.'));
                    };
                    if (!file.file) { img.crossOrigin = 'anonymous'; img.referrerPolicy = 'no-referrer'; }
                    img.src = source;
                });
                if (image.naturalWidth * image.naturalHeight > 20000000) throw new Error('Image is too large. Use an image under 20 million pixels.');
                const canvas = document.createElement('canvas'); canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
                const context = canvas.getContext('2d')!;
                context.drawImage(image, 0, 0);
                if (barEditor) { barEditor.addSource(canvas, section, file.name); count++; continue; }
                const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
                const boxes = findBuffBoxes(pixels);
                if (!boxes.length) throw new Error('No complete green or red buff border found. Use an original, unscaled PNG screenshot.');
                for (let i = 0; i < boxes.length; i++) {
                    const box = boxes[i];
                    const crop = document.createElement('canvas'); crop.width = crop.height = box.size;
                    const cropPixels = context.getImageData(box.x, box.y, box.size, box.size);
                    crop.getContext('2d')!.putImageData(cropPixels, 0, 0);
                    const blob = await new Promise<Blob>((resolve, reject) => crop.toBlob(value => value ? resolve(value) : reject(new Error('Could not create PNG.')), 'image/png'));
                    const url = URL.createObjectURL(blob); urls.push(url);
                    const row = document.createElement('div'); row.className = 'extracted-buff';
                    const preview = document.createElement('img'); preview.src = url; preview.alt = `${box.color} buff ${i + 1}`; preview.width = preview.height = box.size;
                    const link = document.createElement('a'); link.href = url; link.download = `${file.name.replace(/\.[^.]+$/, '')}_${i + 1}.png`; link.textContent = `Download PNG · ${box.size} × ${box.size}`;
                    const choice = document.createElement('input'); choice.type = 'radio';
                    choice.name = 'extract-source-' + sourceIndex; choice.checked = i === 0;
                    choice.setAttribute('aria-label', 'Compare buff ' + (i + 1) + ' from ' + file.name);
                    choice.addEventListener('change', () => { selections[sourceIndex] = i; });
                    const pick = document.createElement('label'); pick.className = 'extract-choice';
                    pick.appendChild(choice); pick.appendChild(preview);
                    row.appendChild(pick); row.appendChild(link); section.appendChild(row); count++;
                    addBuffNaming(row, link, link.download);
                    fileCrops.push(cropPixels);
                }
            } catch (error) {
                const message = document.createElement('p'); message.textContent = error instanceof Error ? error.message : 'Could not process this image.'; section.appendChild(message);
            } finally { if (file.file && source) URL.revokeObjectURL(source); }
        }
        let groups: ImageData[][] = [];
        try { groups = groupBuffCrops(sourceCrops); }
        catch (error) {
            const message = document.createElement('p');
            message.textContent = error instanceof Error ? error.message : 'Could not group the extracted buffs.';
            results.appendChild(message);
        }
        async function renderComparison(crops: ImageData[], section: HTMLElement, label: string, filename: string, tolerance = 0) {
            const oldUrl = section.querySelector('a')?.href;
            if (oldUrl) { URL.revokeObjectURL(oldUrl); urls = urls.filter(url => url !== oldUrl); }
            section.textContent = '';
            const title = document.createElement('h3'); title.textContent = label;
            section.appendChild(title);
            const control = document.createElement('label'); control.textContent = 'Comparison tolerance ';
            const field = document.createElement('input'); field.type = 'number'; field.min = '0'; field.max = '255'; field.step = '1'; field.value = String(tolerance);
            field.setAttribute('aria-label', 'Comparison tolerance'); control.appendChild(field); section.appendChild(control);
            const help = document.createElement('p'); help.className = 'settings-help'; help.textContent = '0 = exact; maximum RGB difference across all samples, inclusive. Changing tolerance rebuilds the result and resets pixel edits.'; section.appendChild(help);
            field.onchange = async () => {
                const value = Number(field.value);
                if (!validTolerance(value)) { field.value = String(tolerance); return; }
                field.disabled = true;
                await renderComparison(crops, section, label, filename, value);
            };
            try {
                const matching = keepTopInterior(matchingBuffPixels(crops, tolerance), crops[0].width, crops[0].height);
                const canvas = document.createElement('canvas'); canvas.width = crops[0].width; canvas.height = crops[0].height;
                const context = canvas.getContext('2d')!;
                const pixels = context.createImageData(canvas.width, canvas.height); pixels.data.set(matching);
                context.putImageData(pixels, 0, 0);
                const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error('Could not create comparison PNG.')), 'image/png'));
                const url = URL.createObjectURL(blob); urls.push(url);
                const row = document.createElement('div'); row.className = 'extracted-buff comparison-buff';
                const preview = document.createElement('img'); preview.src = url; preview.alt = 'Pixels shared by all extracted icons'; preview.width = canvas.width; preview.height = canvas.height;
                const link = document.createElement('a'); link.href = url; link.download = filename; link.textContent = `Download comparison · ${canvas.width} × ${canvas.height}`;
                row.appendChild(preview); row.appendChild(control); row.appendChild(link); section.appendChild(row);
                addBuffNaming(row, link, filename);
                addPixelEditor(section, pixels, link, preview);
                const note = document.createElement('p');
                note.textContent = `Compared ${crops.length} icons. Keeps the top 40% inside the border; differences and the lower interior are transparent.`;
                if (!matching.some((value, index) => index % 4 === 3 && value > 0)) note.textContent += ' No visible pixels match across all icons.';
                section.appendChild(note);
            } catch (error) {
                const message = document.createElement('p'); message.textContent = error instanceof Error ? error.message : 'Could not compare these icons.'; section.appendChild(message);
            }
        }
        if (sourceCrops.filter(source => source.length).length > 1) {
            const controls = document.createElement('div'); controls.className = 'extract-selection-controls';
            const help = document.createElement('p'); help.textContent = 'Pick an icon or skip each source image. Select icons from at least two images to compare.';
            const button = document.createElement('button'); button.type = 'button'; button.textContent = 'Compare selected';
            const manual = document.createElement('section'); manual.hidden = true;
            controls.appendChild(help); controls.appendChild(button); results.appendChild(controls); results.appendChild(manual);
            button.addEventListener('click', async () => {
                if (busy || captureActive) return;
                busy = true; button.disabled = input.disabled = urlButton.disabled = urlInput.disabled = true;
                const choices = Array.from(results.querySelectorAll<HTMLInputElement>('input[type="radio"]'));
                choices.forEach(choice => choice.disabled = true);
                try {
                    manual.hidden = false;
                    await renderComparison(selectBuffCrops(sourceCrops, selections), manual, 'Comparison · selected icons', 'buff_comparison_selected.png');
                } finally {
                    busy = false; button.disabled = input.disabled = urlButton.disabled = urlInput.disabled = false;
                    choices.forEach(choice => choice.disabled = false);
                }
            });
            results.onchange = event => {
                if ((event.target as HTMLInputElement).type === 'radio') manual.hidden = true;
            };
        }
        for (let groupIndex = 0; groupIndex < groups.length; groupIndex++) {
            const section = document.createElement('section'); results.appendChild(section);
            await renderComparison(groups[groupIndex], section, 'Automatic comparison · buff ' + (groupIndex + 1), 'buff_comparison_' + (groupIndex + 1) + '.png');
        }
        status.textContent = `${count} buff icon${count === 1 ? '' : 's'} extracted from ${files.length} image${files.length === 1 ? '' : 's'}.`;
        if (barMode) status.textContent = `${count} images loaded. Select and add locator crops, then compare samples.`;
        busy = false;
        input.disabled = urlButton.disabled = urlInput.disabled = false; input.value = '';
        mode.disabled = captureActive;
    }
    input.addEventListener('change', () => {
        capturedFiles = [];
        void processImages(Array.from(input.files || []).map(file => ({ name: file.name, file })));
    });
    urlButton.addEventListener('click', () => {
        capturedFiles = [];
        const links = urlInput.value.split(/\s+/).filter(Boolean);
        if (!links.length) { status.textContent = 'Paste an Imgur image link first.'; return; }
        void processImages(links.map(url => {
            let name = url;
            try { name = new URL(normalizeImgurUrl(url)).pathname.slice(1); } catch { /* Show validation per image. */ }
            return { name, url };
        }));
    });
}
