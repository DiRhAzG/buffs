const fs=require('fs'),path=require('path');
const root=path.join(__dirname,'src/images/100%');
const archives=fs.readdirSync(root,{withFileTypes:true}).filter(e=>e.isDirectory()&&/^\d{4}-\d{2}-\d{2}$/.test(e.name)).map(e=>e.name).sort().reverse();
const names=['health','prayer_off','prayer_on','familiar_health'];const data={};
for(const name of names){const candidates=[root,...archives.map(d=>path.join(root,d))].map(dir=>path.join(dir,name+'.png'));const file=candidates.find(f=>fs.existsSync(f));if(!file)throw new Error('Missing bar locator '+name+'.png');data[name]=fs.readFileSync(file).toString('base64');}
fs.writeFileSync(path.join(__dirname,'src/scripts/bar-images-data.js'),'// Generated from bar locator PNGs; current images take priority over dated archives.\nexport const barImagesData = '+JSON.stringify(data)+';\n');
