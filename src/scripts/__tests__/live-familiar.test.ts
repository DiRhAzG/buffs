import * as fs from 'fs';
import * as path from 'path';
import * as vm from 'vm';
const sharp = require('sharp');
it('does not truncate repeated 8s at false slash matches inside digits', async () => {
    const load = async (p: string) => {
        const {data, info} = await sharp(p).ensureAlpha().raw().toBuffer({resolveWithObject:true});
        return {data, width:info.width, height:info.height};
    };
    const screen = await load(path.join(__dirname,'fixtures/familiar-19388.png'));
    const sheet = await load(path.join(__dirname,'../../images/100%/familiar_numbers.png'));
    const buffers = [];
    for (let n=0;n<11;n++) {
        const width=sheet.width/11, data=Buffer.alloc(width*sheet.height*4);
        for(let y=0;y<sheet.height;y++) sheet.data.copy(data,y*width*4,(y*sheet.width+n*width)*4,(y*sheet.width+(n+1)*width)*4);
        buffers.push({width,height:sheet.height,data});
    }
    let source=fs.readFileSync(path.join(__dirname,'../image-reader.js'),'utf8');
    source=source.slice(source.indexOf('export function readNumbers'));
    source=source.slice(0,source.indexOf('/* Show the pixel')).replace(/export /g,'');
    const context:any={familiarNumbers:{buffers},familiarValues:'0123456789/',warnings:[],localStorage:{}};
    vm.createContext(context); vm.runInContext(source,context);
    expect(context.readNumbers(screen,'lowFamiliarBar')).toBe('19388');
});
