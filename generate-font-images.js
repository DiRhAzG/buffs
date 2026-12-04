// Keep the runtime buff font in sync with the editable PNG source.
const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'src/images/100%/buff_numbers.png');
const png = fs.readFileSync(file);
if (png.length < 24 || png.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') throw new Error('buff_numbers.png must be a PNG.');
const width = png.readUInt32BE(16), height = png.readUInt32BE(20);
if (!width || width % 12 !== 0 || !height) throw new Error('buff_numbers.png must contain 12 equal-width cells: 0123456789mh.');
fs.writeFileSync(path.join(__dirname, 'src/scripts/buff-font-data.js'), '// Generated from src/images/100%/buff_numbers.png\nexport const buffFontData = ' + JSON.stringify(png.toString('base64')) + ';\n');
console.log(`Generated buff font: ${width / 12} x ${height} pixels per character.`);
