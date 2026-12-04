// Generate runtime font data directly from the editable PNG sheets.
const fs = require('fs');
const path = require('path');
const fonts = [
    {name:'buff',characters:'0123456789mh'},
    {name:'bar',characters:'0123456789/mh'},
    {name:'familiar',characters:'0123456789/'},
];
const lines = ['// Generated from src/images/100%/*_numbers.png'];
for (const font of fonts) {
    const filename = font.name + '_numbers.png';
    const png = fs.readFileSync(path.join(__dirname, 'src/images/100%', filename));
    if (png.length < 24 || png.subarray(0,8).toString('hex') !== '89504e470d0a1a0a') throw new Error(filename + ' must be a PNG.');
    const width = png.readUInt32BE(16), height = png.readUInt32BE(20);
    if (!width || width % font.characters.length !== 0 || !height) throw new Error(filename + ' must contain equal-width cells: ' + font.characters);
    lines.push('export const ' + font.name + 'FontData = ' + JSON.stringify(png.toString('base64')) + ';');
    console.log(`Generated ${font.name} font: ${width / font.characters.length} x ${height} pixels per character.`);
}
fs.writeFileSync(path.join(__dirname, 'src/scripts/buff-font-data.js'), lines.join('\n') + '\n');
