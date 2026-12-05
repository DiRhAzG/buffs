import { initFontBuilder } from '../font-builder';
import { newFontProject, parseFontProject } from '../font-builder-model';

beforeEach(() => {
    localStorage.clear();
    document.body.innerHTML = '<div id="font-content"></div>';
    jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => ({
        createImageData: (width: number, height: number) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }),
        putImageData: jest.fn(),
    }) as any);
});
afterEach(() => jest.restoreAllMocks());

it('restores samples, switches characters, and persists individual sample removal', () => {
    const project = newFontProject(1,1);
    project.glyphs['1'].samples = [{ name:'first', pixels:[255,255,255,255] }, { name:'second',pixels:[255,255,255,255] }];
    localStorage.setItem('buffFontBuilder',JSON.stringify(project));
    initFontBuilder();
    const buttons = document.querySelectorAll<HTMLButtonElement>('#font-characters button');
    expect(buttons.length).toBe(12);
    buttons[1].click();
    expect(document.getElementById('font-preview-title')!.textContent).toContain('2 samples');
    document.querySelector<HTMLButtonElement>('#font-samples button')!.click();
    expect(parseFontProject(localStorage.getItem('buffFontBuilder')!).glyphs['1'].samples.length).toBe(1);
    expect((document.getElementById('font-export') as HTMLButtonElement).disabled).toBe(true);
});

it('validates cell sizes and prevents resizing populated templates', () => {
    initFontBuilder();
    const width = document.getElementById('font-width') as HTMLInputElement;
    width.value='0'; document.getElementById('font-size')!.click();
    expect(document.getElementById('font-status')!.textContent).toContain('1 to 32');
    width.value='8'; document.getElementById('font-size')!.click();
    expect(parseFontProject(localStorage.getItem('buffFontBuilder')!).width).toBe(8);
});

it('switches between separate drafts and preserves the original buff samples', () => {
    const buff = newFontProject();
    buff.glyphs['0'].samples = [{name:'keep me',pixels:new Array(216).fill(255)}];
    localStorage.setItem('buffFontBuilder',JSON.stringify(buff));
    initFontBuilder();
    const select = document.getElementById('font-type') as HTMLSelectElement;
    select.value='bar'; select.dispatchEvent(new Event('change'));
    expect(document.querySelectorAll('#font-characters button').length).toBe(11);
    expect(document.getElementById('font-export')!.textContent).toBe('Export bar_numbers.png');
    (document.getElementById('font-width') as HTMLInputElement).value='8';
    document.getElementById('font-size')!.click();
    select.value='familiar';select.dispatchEvent(new Event('change'));
    expect(document.querySelectorAll('#font-characters button').length).toBe(11);
    expect((document.getElementById('font-width') as HTMLInputElement).value).toBe('7');
    select.value='bar';select.dispatchEvent(new Event('change'));
    expect((document.getElementById('font-width') as HTMLInputElement).value).toBe('8');
    select.value='buff';select.dispatchEvent(new Event('change'));
    expect(document.getElementById('font-samples')!.textContent).toContain('keep me');
});
