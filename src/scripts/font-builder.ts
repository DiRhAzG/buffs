import * as a1lib from '@alt1/base';
import { validateCaptureRegion } from './alt1-capture';
import { groupFontMatches } from './font-recognition';
import { validTolerance } from './pixel-tolerance';
import { FONT_TYPES, FontType, fontCharacters, FontProject, newFontProject, parseFontProject, compareGlyph, glyphReady, buildFontSheet, findFontMatches } from './font-builder-model';
import { initCapturePanel } from './alt1-capture';

export function initFontBuilder(): void {
    const root = document.getElementById('font-content')!;
    root.innerHTML = `
        <label>Font type <select id="font-type"><option value="buff">Buff</option><option value="bar">Bar</option><option value="familiar">Familiar</option></select></label>
        <div class="font-actions"><button id="font-save">Save project</button><label>Load project<input id="font-load" type="file" accept=".json" hidden></label><button id="font-clear">Clear</button></div>
        <p id="font-status" role="status"></p>
        <div class="font-actions"><label>Cell W <input id="font-width" type="number" min="1" max="32" value="6"></label><label>H <input id="font-height" type="number" min="1" max="32" value="9"></label><button id="font-size">Set size</button></div>
        <div id="font-characters" aria-label="Character checklist"></div>
        <label class="font-upload"><input aria-label="Add screenshots" id="font-files" type="file" accept="image/png" multiple></label>
        <select id="font-source" aria-label="Source screenshot"></select>
        <div class="font-actions"><label>Zoom <select id="font-zoom"><option>4</option><option selected>8</option><option>12</option><option>16</option></select></label><label>X <input id="font-x" type="number" min="0" value="0"></label><label>Y <input id="font-y" type="number" min="0" value="0"></label></div>
        <div class="font-source-scroll"><div class="font-image-grid"><canvas id="font-canvas" aria-label="Screenshot crop selector"></canvas></div></div>
        <button id="font-add">Add sample for 0</button>
        <div id="font-samples"></div>
        <h3 id="font-preview-title">0 · compared pixels</h3>
        <div class="font-comparison"><canvas id="font-preview" aria-label="Click a pixel to ignore or restore it"></canvas><label>Comparison tolerance <input id="font-tolerance" type="number" min="0" max="255" step="1" value="0"></label></div>
        <button id="font-reset-mask">Reset ignored pixels</button>
        <p id="font-progress"></p><button id="font-export">Export buff_numbers.png</button>
        <h3>Test recognition</h3><button type="button" id="font-read-area">Read selected area</button><label>New screenshot <input id="font-test" type="file" accept="image/png"></label>
        <div id="font-test-result"></div>`;
    const el = <T extends HTMLElement>(id: string) => root.querySelector<T>('#' + id)!;
    const status = (text: string) => { el('font-status').textContent = text; };
    const storageKey = (type: FontType) => type === 'buff' ? 'buffFontBuilder' : type + 'FontBuilder';
    const drafts: Partial<Record<FontType, FontProject>> = {};
    function loadDraft(type: FontType): FontProject {
        if (drafts[type]) return drafts[type]!;
        const saved = localStorage.getItem(storageKey(type));
        if (saved) { const parsed = parseFontProject(saved); if (parsed.fontType !== type) throw new Error('Saved draft has the wrong font type.'); return parsed; }
        return newFontProject(FONT_TYPES[type].width, FONT_TYPES[type].height, type);
    }
    let project = newFontProject();
    try { project = loadDraft('buff'); } catch { status('Saved draft could not be loaded. You can import a saved project.'); }
    let character = '0';
    const sources: { name: string; canvas: HTMLCanvasElement }[] = [];
    const captureHost = document.createElement('div');
    el('font-source').before(captureHost);
    initCapturePanel(captureHost, async files => {
        for (const file of files) {
            const canvas = await loadImage(file);
            sources.push({name:file.name,canvas});
            const option = document.createElement('option'); option.value = String(sources.length-1); option.textContent=file.name;
            el('font-source').appendChild(option);
        }
        render();
        status(`${files.length} Alt1 captures added. Select a character and align samples before adding them.`);
    });
    const save = () => { drafts[project.fontType] = project; try { localStorage.setItem(storageKey(project.fontType), JSON.stringify(project)); } catch { status('Draft could not be saved locally. Use Save project to keep your work.'); } };
    const paint = (canvas: HTMLCanvasElement, data: Uint8ClampedArray, width: number, height: number, scale = 1) => {
        canvas.width = width; canvas.height = height;
        const ctx = canvas.getContext('2d')!; const pixels = ctx.createImageData(width, height); pixels.data.set(data); ctx.putImageData(pixels, 0, 0);
        canvas.style.width = width * scale + 'px'; canvas.style.height = height * scale + 'px';
    };
    const number = (id: string) => Number(el<HTMLInputElement>(id).value);
    const source = () => sources[number('font-source')];
    const draw = () => {
        const current = source(); const canvas = el<HTMLCanvasElement>('font-canvas');
        if (!current) { canvas.width = canvas.height = 0; return; }
        const zoom = number('font-zoom'); canvas.width = current.canvas.width; canvas.height = current.canvas.height;
        canvas.style.width = canvas.width * zoom + 'px'; canvas.style.height = canvas.height * zoom + 'px';
        canvas.parentElement!.style.setProperty('--font-zoom', zoom + 'px');
        const ctx = canvas.getContext('2d')!; ctx.drawImage(current.canvas, 0, 0);
        ctx.strokeStyle = '#ffdc72'; ctx.lineWidth = 1;
        ctx.strokeRect(number('font-x') + .5, number('font-y') + .5, project.width - 1, project.height - 1);
    };
    const render = () => {
        el<HTMLSelectElement>('font-type').value = project.fontType;
        el<HTMLInputElement>('font-tolerance').value = String(project.glyphs[character].tolerance ?? project.tolerance ?? 0);
        el('font-export').textContent = 'Export ' + FONT_TYPES[project.fontType].filename;
        el<HTMLInputElement>('font-width').value = String(project.width); el<HTMLInputElement>('font-height').value = String(project.height);
        const checklist = el('font-characters'); checklist.textContent = '';
        for (const char of fontCharacters(project)) {
            const button = document.createElement('button'); button.textContent = char + (glyphReady(project, char) ? ' ✓' : '');
            button.title = `${project.glyphs[char].samples.length} samples`; button.setAttribute('aria-pressed', String(char === character));
            button.onclick = () => { character = char; render(); }; checklist.appendChild(button);
        }
        el('font-add').textContent = 'Add sample for ' + character;
        el<HTMLButtonElement>('font-add').disabled = !source();
        const samples = el('font-samples'); samples.textContent = '';
        project.glyphs[character].samples.forEach((sample, index) => {
            const row = document.createElement('div'); row.className = 'font-sample'; const canvas = document.createElement('canvas');
            paint(canvas, new Uint8ClampedArray(sample.pixels), project.width, project.height, 3);
            const label = document.createElement('span'); label.textContent = sample.name;
            const remove = document.createElement('button'); remove.textContent = 'Remove'; remove.onclick = () => { project.glyphs[character].samples.splice(index, 1); save(); render(); };
            row.appendChild(canvas); row.appendChild(label); row.appendChild(remove); samples.appendChild(row);
        });
        const compared = compareGlyph(project, character); const retained = compared.filter((v, i) => i % 4 === 3 && v === 255).length;
        el('font-preview-title').textContent = `${character} · ${project.glyphs[character].samples.length} samples · ${retained} pixels retained`;
        paint(el<HTMLCanvasElement>('font-preview'), compared, project.width, project.height, 12);
        const ready = [...fontCharacters(project)].filter(char => glyphReady(project, char));
        el('font-progress').textContent = `${ready.length}/${fontCharacters(project).length} ready. Each needs two or more samples and retained pixels.`;
        el<HTMLButtonElement>('font-export').disabled = ready.length !== fontCharacters(project).length;
        el('font-test-result').textContent = ''; draw();
    };
    async function loadImage(file: File): Promise<HTMLCanvasElement> {
        const url = URL.createObjectURL(file);
        try {
            const image = await new Promise<HTMLImageElement>((resolve, reject) => {
                const img = new Image(); img.onload = () => resolve(img); img.onerror = () => reject(new Error('Could not read image.')); img.src = url;
            });
            if (image.width * image.height > 2000000) throw new Error('Crop the screenshot to the buff area first (maximum 2 million pixels).');
            const canvas = document.createElement('canvas'); canvas.width = image.width; canvas.height = image.height; canvas.getContext('2d')!.drawImage(image, 0, 0); return canvas;
        } finally { URL.revokeObjectURL(url); }
    }
    const download = (blob: Blob, name: string) => { const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); };
    el('font-files').addEventListener('change', async () => {
        const input = el<HTMLInputElement>('font-files');
        for (const file of Array.from(input.files || [])) {
            try { const canvas = await loadImage(file); sources.push({ name: file.name, canvas }); const option = document.createElement('option'); option.value = String(sources.length - 1); option.textContent = file.name; el('font-source').appendChild(option); }
            catch (error) { status((error as Error).message); }
        }
        input.value = ''; render();
    });
    ['font-source', 'font-zoom', 'font-x', 'font-y'].forEach(id => el(id).addEventListener('change', () => { draw(); el<HTMLButtonElement>('font-add').disabled = !source(); }));
    el('font-canvas').addEventListener('click', event => {
        const canvas = el<HTMLCanvasElement>('font-canvas'), rect = canvas.getBoundingClientRect(), zoom = number('font-zoom');
        el<HTMLInputElement>('font-x').value = String(Math.floor((event.clientX - rect.left) * canvas.width / rect.width));
        el<HTMLInputElement>('font-y').value = String(Math.floor((event.clientY - rect.top) * canvas.height / rect.height)); draw();
    });
    el('font-add').onclick = () => {
        const current = source(), x = number('font-x'), y = number('font-y');
        if (!current || !Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x + project.width > current.canvas.width || y + project.height > current.canvas.height) { status('Position the entire cell inside the screenshot.'); return; }
        if (project.glyphs[character].samples.length >= 100) { status('Maximum 100 samples per character.'); return; }
        const pixels = Array.from(current.canvas.getContext('2d')!.getImageData(x, y, project.width, project.height).data);
        project.glyphs[character].samples.push({ name: `${current.name} (${x}, ${y})`, pixels }); status('Sample added. Select another screenshot or position for the next sample.'); save(); render();
    };
    el('font-preview').onclick = event => {
        const canvas = el<HTMLCanvasElement>('font-preview'), rect = canvas.getBoundingClientRect();
        const x = Math.floor((event.clientX - rect.left) * project.width / rect.width), y = Math.floor((event.clientY - rect.top) * project.height / rect.height);
        if (x < 0 || y < 0 || x >= project.width || y >= project.height) return;
        const index = y * project.width + x, ignored = project.glyphs[character].ignored;
        project.glyphs[character].ignored = ignored.includes(index) ? ignored.filter(n => n !== index) : [...ignored, index]; save(); render();
    };
    el('font-tolerance').addEventListener('change', () => {
        const value = number('font-tolerance');
        if (!validTolerance(value)) { status('Tolerance must be a whole number from 0 to 255.'); render(); return; }
        project.glyphs[character].tolerance = value; save(); render();
    });
    el('font-reset-mask').onclick = () => { project.glyphs[character].ignored = []; save(); render(); };
    el('font-size').onclick = () => {
        if ([...fontCharacters(project)].some(char => project.glyphs[char].samples.length)) { status('Save your project, then Clear before changing cell dimensions.'); render(); return; }
        const width = number('font-width'), height = number('font-height');
        if (![width, height].every(n => Number.isInteger(n) && n >= 1 && n <= 32)) { status('Cell dimensions must be whole numbers from 1 to 32.'); return; }
        project = newFontProject(width, height, project.fontType); save(); render();
    };
    el('font-clear').onclick = () => { if (window.confirm('Clear all font samples and masks? Save project first to keep a copy.')) { project = newFontProject(project.width, project.height, project.fontType); save(); render(); status('Draft cleared.'); } };
    el('font-save').onclick = () => download(new Blob([JSON.stringify(project)], { type: 'application/json' }), project.fontType + '_font_project.json');
    el('font-load').addEventListener('change', async () => {
        const input = el<HTMLInputElement>('font-load'), file = input.files?.[0]; if (!file) return;
        try {
            if (file.size > 8000000) throw new Error('Project file is too large.');
            const loaded = parseFontProject(await file.text());
            const target = loaded.fontType === project.fontType ? project : loadDraft(loaded.fontType);
            if ([...fontCharacters(target)].some(char => target.glyphs[char].samples.length) && !window.confirm('Replace the ' + FONT_TYPES[loaded.fontType].label + ' draft with this project?')) return;
            save(); project = loaded; character = '0'; save(); render(); status('Project loaded.');
        } catch (error) { status((error as Error).message); } finally { input.value = ''; }
    });
    el('font-export').onclick = () => {
        try { const data = buildFontSheet(project), canvas = document.createElement('canvas'); paint(canvas, data, project.width * fontCharacters(project).length, project.height);
            const filename = FONT_TYPES[project.fontType].filename;
            canvas.toBlob(blob => { if (blob) download(blob, filename); else status('Could not export PNG.'); }, 'image/png');
        } catch (error) { status((error as Error).message); }
    };
    function showRecognition(pixels: ImageData) {
        const matches = findFontMatches(project, pixels);
        const readings = groupFontMatches(matches, project.width);
        const output = el('font-test-result');
        output.textContent = FONT_TYPES[project.fontType].label + ': ' + (readings.length ? readings.map(r => r.text + ' (' + r.x + ', ' + r.y + ')').join('; ') : 'No numbers found.');
        if (matches.length === 500) output.appendChild(document.createTextNode(' Match limit reached; results may be incomplete.'));
        const canvas = document.createElement('canvas'); paint(canvas, pixels.data, pixels.width, pixels.height, 4); output.appendChild(canvas);
    }
    el('font-read-area').onclick = () => {
        try {
            const alt = (window as any).alt1;
            if (!alt) throw new Error('Open the app in Alt1 to read the selected area.');
            if (!alt.permissionPixel) throw new Error('Enable pixel permission for this app in Alt1.');
            if (!alt.rsLinked) throw new Error('Link Alt1 to RuneScape first.');
            const value = (name: string) => Number(captureHost.querySelector<HTMLInputElement>('[data-field="' + name + '"]')!.value);
            const region = {x:value('x'), y:value('y'), width:value('width'), height:value('height')};
            validateCaptureRegion(region, alt.rsWidth, alt.rsHeight);
            if (region.width * region.height > 100000) throw new Error('Choose a smaller number area (under 100,000 pixels).');
            if (![...fontCharacters(project)].some(c => glyphReady(project, c))) throw new Error('Add at least two samples for a character before testing this font.');
            showRecognition(a1lib.capture(region.x, region.y, region.width, region.height));
            status(FONT_TYPES[project.fontType].label + ' read from selected area. Positions are relative to the area; ? means ambiguous characters.');
        } catch (error) { el('font-test-result').textContent = ''; status((error as Error).message); }
    };
    el('font-test').addEventListener('change', async () => {
        const input = el<HTMLInputElement>('font-test'), file = input.files?.[0]; if (!file) return;
        try {
            const canvas = await loadImage(file);
            if (canvas.width * canvas.height > 100000) throw new Error('Use a cropped number screenshot under 100,000 pixels for testing.');
            showRecognition(canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height));
        } catch (error) { status((error as Error).message); } finally { input.value = ''; }
    });
    el('font-type').addEventListener('change', () => {
        const type = el<HTMLSelectElement>('font-type').value as FontType;
        save();
        try { project = loadDraft(type); character = '0'; status(FONT_TYPES[type].label + ' draft selected.'); }
        catch (error) { status((error as Error).message); }
        render();
    });
    render();
}
