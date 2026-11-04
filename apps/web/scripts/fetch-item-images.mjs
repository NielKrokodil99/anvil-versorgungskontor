// Refreshes the icons of the order catalog from the Official Anvil Empires Wiki.
// Only this maintenance script uses the network; `npm run generate` reads the committed results.
import {mkdirSync,readdirSync,rmSync,writeFileSync} from 'node:fs';
import {catalog} from '../lib/catalog.mjs';
import {readPlanner} from './prepare-planner.mjs';

const WIKI='https://anvilempires.wiki.gg',headers={'User-Agent':'anvil-versorgungskontor-item-images/1.0'};
const output=new URL('../public/art/items/',import.meta.url),mapping=new URL('../ui/item-media.json',import.meta.url);
const SAFE_FILE=/^[A-Za-z0-9_-]+\.png$/;
async function api(params){
 const response=await fetch(`${WIKI}/api.php?`+new URLSearchParams({format:'json',formatversion:'2',...params}),{headers});
 if(!response.ok)throw Error(`Wiki-API antwortet mit ${response.status}.`);
 return response.json();
}
// An article can hold one infobox per empire; the Kontor belongs to the Pagans, so their variant wins.
function infobox(text){
 const boxes=[...text.matchAll(/\{\{[^{}|]*Infobox\s*\n([\s\S]*?)\n\}\}/g)].map(([,body])=>Object.fromEntries([...body.matchAll(/^\|\s*([A-Za-z]+)\s*=\s*(.*?)\s*$/gm)].map(([,key,value])=>[key,value])));
 return boxes.find(box=>box.Empire==='Pagans')||boxes[0]||null;
}

const structures=readPlanner().data.structures,codes=new Set(structures.map(s=>s.code));
const byName=new Map(structures.map(s=>[s.name.toLowerCase(),s.code]));
const ids=catalog.map(item=>item.id),boxes=new Map();
let revision=0;
for(let i=0;i<ids.length;i+=50){
 const {query}=await api({action:'query',prop:'revisions',rvprop:'content|ids',rvslots:'main',redirects:'1',titles:ids.slice(i,i+50).join('|')});
 // Map normalized and redirected titles back to the catalog id that asked for them.
 const origin=new Map(ids.slice(i,i+50).map(id=>[id,id]));
 for(const {from,to} of query.normalized||[])origin.set(to,origin.get(from)??from);
 for(const {from,to} of query.redirects||[])origin.set(to,origin.get(from)??from);
 for(const page of query.pages){
  const id=origin.get(page.title),rev=page.revisions?.[0];
  if(!id||!rev)continue;
  revision=Math.max(revision,rev.revid||0);
  const box=infobox(rev.slots?.main?.content||'');
  if(box)boxes.set(id,box);
 }
}

const images={},models={},missing=[];
for(const id of ids){
 const box=boxes.get(id),icon=box?.Icon;
 if(icon&&SAFE_FILE.test(icon))images[id]=icon;else missing.push(id);
 // Vehicles and siege engines are building sites in the planner; their 3D models share its codes.
 const code=box?.CodeNameString?.replace(/T\d+$/,''),structure=codes.has(code)?code:byName.get(id.toLowerCase());
 if(structure)models[id]=structure;
}

mkdirSync(output,{recursive:true});
const files=new Set(Object.values(images));
for(const file of files){
 const response=await fetch(`${WIKI}/images/${encodeURIComponent(file)}`,{headers});
 const bytes=Buffer.from(await response.arrayBuffer());
 if(!response.ok||!bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))throw Error(`${file} ist kein gültiges PNG (${response.status}).`);
 writeFileSync(new URL(file,output),bytes);
}
for(const file of readdirSync(output))if(!files.has(file))rmSync(new URL(file,output));
const sorted=object=>Object.fromEntries(Object.entries(object).sort(([a],[b])=>a<b?-1:a>b?1:0));
writeFileSync(mapping,JSON.stringify({source:WIKI,revision,images:sorted(images),models:sorted(models)},null,1)+'\n');
console.log(`${Object.keys(images).length} von ${ids.length} Waren mit Bild (${files.size} Dateien), ${Object.keys(models).length} mit Bauplatz-Code. Ohne Wiki-Bild: ${missing.join(', ')||'keine'}`);
