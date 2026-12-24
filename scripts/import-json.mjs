// Engangsimport: laver dictionaries/<sprog>/words.txt ud fra den oprindelige JSON og beviser, at intet går tabt.
// Kør: node scripts/import-json.mjs <sprog> <fil.json>
import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';
const [lang,file]=process.argv.slice(2);
const raw=fs.readFileSync(file);let list=JSON.parse(raw);if(!Array.isArray(list))list=list.words;
if(!Array.isArray(list)||list.some(w=>typeof w!=='string'||/[\r\n]/.test(w)))throw new Error('Uventet indhold i '+file);
const dir=path.join(import.meta.dirname,'../dictionaries',lang);fs.mkdirSync(dir,{recursive:true});
const out=path.join(dir,'words.txt');fs.writeFileSync(out,list.join('\n')+'\n');
const back=fs.readFileSync(out,'utf8').split('\n').slice(0,-1);
if(back.length!==list.length||back.some((w,i)=>w!==list[i]))throw new Error('Rundturen fejlede');
for(const [n,t] of [['added.txt','# Ét ord pr. linje. Ord her lægges til ordlisten ved næste build. Linjer med # er kommentarer.\n'],['excluded.txt','# Ét ord pr. linje. Ord her fjernes til sidst, også hvis de står i added.txt. Linjer med # er kommentarer.\n']])if(!fs.existsSync(path.join(dir,n)))fs.writeFileSync(path.join(dir,n),t);
console.log(lang,list.length,'ord, sha256 kilde',crypto.createHash('sha256').update(raw).digest('hex').slice(0,16),'words.txt',crypto.createHash('sha256').update(fs.readFileSync(out)).digest('hex').slice(0,16));
