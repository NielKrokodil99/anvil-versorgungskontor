// Refreshes the planner's structure icons from the Official Anvil Empires Wiki.
// Only this maintenance script uses the network; `npm run generate` reads the committed results.
import {mkdirSync,readdirSync,rmSync,writeFileSync} from 'node:fs';
import {readPlanner} from './prepare-planner.mjs';

const WIKI='https://anvilempires.wiki.gg',PAGE='Structures',headers={'User-Agent':'anvil-versorgungskontor-structure-images/1.0'};
const output=new URL('../public/art/structures/',import.meta.url),mapping=new URL('../ui/planner/structure-images.json',import.meta.url);
const SAFE_FILE=/^[A-Za-z0-9_-]+\.png$/;
async function api(params){
 const response=await fetch(`${WIKI}/api.php?`+new URLSearchParams({format:'json',formatversion:'2',...params}),{headers});
 if(!response.ok)throw Error(`Wiki-API antwortet mit ${response.status}.`);
 return response.json();
}

// The Structures page shows every structure as an icon linking to its article.
const {parse}=await api({action:'parse',page:PAGE,prop:'text|revid'});
const shown=new Map();
for(const [,href,file] of parse.text.matchAll(/<a href="\/wiki\/([^"#]+)"[^>]*><img [^>]*?src="\/images\/(?:thumb\/)?([^"/?]+)/g)){
 const title=decodeURIComponent(href).replaceAll('_',' ');
 if(!title.startsWith('File:')&&!shown.has(title))shown.set(title,file);
}
const pageFiles=new Set(shown.values());

// Each article's infobox names the in-game code (per tier) that the planner uses as structure code.
const byCode=new Map(),titles=[...shown.keys()];
for(let i=0;i<titles.length;i+=50){
 const {query}=await api({action:'query',prop:'revisions',rvprop:'content',rvslots:'main',redirects:'1',titles:titles.slice(i,i+50).join('|')});
 for(const page of query.pages){
  const text=page.revisions?.[0]?.slots?.main?.content||'',field=name=>[...text.matchAll(new RegExp(`^\\|\\s*${name}\\s*=\\s*(.+?)\\s*$`,'gm'))].map(match=>match[1]);
  const codes=field('CodeNameString'),icons=field('Icon');
  codes.forEach((code,index)=>{
   const icon=icons[index]??icons[0];
   // Tier suffixes and two known wiki typos do not change which structure is meant.
   const base=code.replace(/T\d+$/,'').replace(/_$/,'').replace('Staight','Straight');
   if(icon&&pageFiles.has(icon)&&SAFE_FILE.test(icon)&&!byCode.has(base))byCode.set(base,icon);
  });
 }
}

const images={},missing=[];
for(const structure of readPlanner().data.structures){
 const code=structure.code,variants=[code,code.replace(/Diagonal$/,'Straight'),code.replace(/Straight$/,'Diagonal')];
 const icon=variants.map(variant=>byCode.get(variant)).find(Boolean);
 if(icon)images[code]=icon;else missing.push(code);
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
const sorted=Object.fromEntries(Object.entries(images).sort(([a],[b])=>a<b?-1:a>b?1:0));
writeFileSync(mapping,JSON.stringify({source:`${WIKI}/wiki/${PAGE}`,revision:parse.revid,images:sorted},null,1)+'\n');
console.log(`${Object.keys(images).length} Bauplätze mit Bild (${files.size} Dateien), ${missing.length} ohne passendes Wiki-Bild: ${missing.join(', ')}`);
