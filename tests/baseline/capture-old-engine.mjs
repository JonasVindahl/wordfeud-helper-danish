// Fryser den gamle motors resultater, som de er i drift (searchWorker.js, uændret fra live).
// Kør: node tests/baseline/capture-old-engine.mjs <mappe-med-gammel-release>
import fs from 'node:fs';import vm from 'node:vm';import crypto from 'node:crypto';import path from 'node:path';
const root=path.resolve(process.argv[2]);
const src=fs.readFileSync(path.join(root,'src/workers/searchWorker.js'),'utf8');
const words=JSON.parse(fs.readFileSync(path.join(root,'public/words.json'),'utf8'));
let handler,last;
const self={addEventListener:(t,f)=>{handler=f},postMessage:m=>{last=m}};
vm.runInNewContext(src,{self,console:{warn(){},error(){},log(){}},performance});
const send=(type,payload)=>{last=null;handler({data:{type,payload}});return last};
send('loadWordlist',words);
export const QUERIES=[
 ['TRÆNOES',{}],['TRÆNOE?',{}],['TRÆNOE??',{}],['trænoes',{}],['ÆØÅ',{}],['ÅRSDAG',{}],['SMØRBRØD',{}],['AABBCCD',{}],['EENNRRT',{}],['ANNANAS',{}],
 ['?',{}],['??',{}],['QQQ',{}],['X?',{}],['ZIGZAG?',{}],['ABCDEFGHIJKLMNO',{}],
 ['TRÆNOES',{sortBy:'length'}],['TRÆNOES',{sortBy:'alpha'}],['TRÆNOE?',{sortBy:'length'}],['TRÆNOE?',{sortBy:'alpha'}],
 ['TRÆNOES',{lengthMode:'exact',exactLength:5}],['TRÆNOE?',{lengthMode:'range',minLength:6,maxLength:8}],['TRÆNOE?',{lengthMode:'range',minLength:7}],
 ['TRÆNOES',{boardPattern:'M*'}],['TRÆNOES',{boardPattern:'*D'}],['TRÆNOES',{boardPattern:'..A*'}],['TRÆNOES',{boardPattern:'M..GE*'}],['RST?NE',{boardPattern:'..E*'}],['RST?NE',{boardPattern:'M..E'}],
 ['TRÆNOE?',{boardPattern:'*ING*'}],['TRÆNOE?',{boardPattern:'*Å*'}],['TRÆNOES',{boardPattern:'*ØD'}],['TRÆNOES',{boardPattern:'.....'}],['TRÆNOES',{boardPattern:'*'}],['TRÆNOES',{boardPattern:'S*S*'}],['TRÆNOES',{boardPattern:'QX*'}],
 ['TRÆNOE?',{boardPattern:'..A*',lengthMode:'exact',exactLength:6,sortBy:'length'}],
];
const out={captured:new Date().toISOString(),engine_sha256:crypto.createHash('sha256').update(src).digest('hex'),dictionary_sha256:crypto.createHash('sha256').update(fs.readFileSync(path.join(root,'public/words.json'))).digest('hex'),words:words.length,cases:[]};
for(const [letters,f] of QUERIES){const filters={sortBy:'score',lengthMode:'all',boardPattern:'',...f};
 const r=send('search',{lettersString:letters,filters});const res=r?r.payload.results:null;
 out.cases.push({letters,filters:f,count:res?res.length:null,set_sha256:res&&crypto.createHash('sha256').update(res.map(x=>x.word).sort().join('\n')).digest('hex'),top:res&&res.slice(0,8).map(x=>[x.word,x.score,x.usedJokers])});}
fs.writeFileSync(new URL('./old-engine-da.json',import.meta.url),JSON.stringify(out,null,1));
for(const c of out.cases)console.log(c.letters.padEnd(16),JSON.stringify(c.filters).padEnd(60),String(c.count).padStart(6),(c.top||[]).slice(0,3).map(t=>t.join(':')).join(' '));
