import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {localizeSource} from './localize-source.mjs';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
// three.js modules for the 3D structure viewer, copied from the pinned npm package and served from /vendor/three/.
export const THREE_FILES=['build/three.module.min.js','build/three.core.min.js','examples/jsm/loaders/GLTFLoader.js','examples/jsm/utils/BufferGeometryUtils.js','examples/jsm/controls/OrbitControls.js','examples/jsm/libs/meshopt_decoder.module.js','LICENSE'];
export const THREE_MODULE='/vendor/three/build/three.module.min.js';
// The add-ons import the bare specifier 'three'; pointing it at the served build makes them usable without an
// import map, which the main page cannot add before its framework scripts load.
function copyThree(){
 const root=new URL('../node_modules/three/',import.meta.url);
 for(const file of THREE_FILES){
  const target=new URL('../public/vendor/three/'+file,import.meta.url);mkdirSync(new URL('./',target),{recursive:true});
  let source=readFileSync(new URL(file,root));
  if(file.startsWith('examples/'))source=source.toString('utf8').replaceAll("from 'three';",`from '${THREE_MODULE}';`);
  writeFileSync(target,source);
 }
 writeFileSync(new URL('../public/model-viewer.js',import.meta.url),read('ui/model-viewer.mjs'));
}
export function readPlanner(){
 const original=read('resources/planner-original.html').replaceAll('\r\n','\n');
 const styles=original.match(/<style>([\s\S]*?)<\/style>/i)?.[1],body=original.match(/<body[^>]*>([\s\S]*?)<script>/i)?.[1],source=original.match(/<script>([\s\S]*?)<\/script>/i)?.[1];
 if(!styles||!body||!source)throw Error('Der hochgeladene Bauplaner hat nicht das erwartete HTML-Format.');
 const dataStart=source.indexOf('const DATA = ')+13,dataEnd=source.indexOf('\nconst D = DATA',dataStart);if(dataEnd<0)throw Error('Planerdaten fehlen.');
 return {styles,body,data:JSON.parse(source.slice(dataStart,dataEnd).trim().replace(/;$/,'')),script:source.slice(dataEnd)};
}
// Every structure-image insertion must still find its anchor in the imported planner.
function patch(script,from,to,count=1){const found=script.split(from).length-1;if(found!==count)throw Error(`Planer-Anpassung für Gebäudebilder nicht eindeutig (${found}× gefunden): ${from.slice(0,60)}`);return script.replaceAll(from,to);}
export function preparePlanner(){
 const planner=readPlanner(),{styles,body,data}=planner;let script=planner.script;
 // Let graph cards derive their accessible names from all visible text.
 script=script.replace(/role="button" aria-label="[^"]*"/g,'role="button"');
 // Recipe controls must not be nested inside the interactive disclosure label.
 script=script.replace('${sw}<button class="btn sm ghost"', '</summary><div class="tree-actions">${sw}<button class="btn sm ghost"');
 script=script.replace('</button></summary><ul>${kids}', '</button></div><ul>${kids}');
 script=script.replace("$(tab).setAttribute('aria-selected', String(v === view));", "$(tab).setAttribute('aria-selected', String(v === view)); $(tab).tabIndex = v === view ? 0 : -1;");
 script=script.replace('localStorage.getItem(STORE)','savedJSON');
 script=script.replace('localStorage.setItem(STORE, JSON.stringify(S))',"savePlanState(S)");
 script=script.replace("const nm = c => item(c).name;","const nm = c => t(item(c).name);").replace("const station = s => D.stations[s] || s;","const station = s => t(D.stations[s] || s);");
 script=script.replaceAll('esc(it.name)','esc(t(it.name))').replaceAll("toLocaleString('de-DE'",'toLocaleString(locale()');
 script=script.replace("const txt = farmText();","const txt = farmText();if(parent!==self){parent.postMessage({type:'kontor-planner-copy',text:txt},'*');return;}");
 // Show each structure's wiki icon wherever the planner lists, graphs or inspects it.
 const structureImages=JSON.parse(read('ui/planner/structure-images.json')).images;
 for(const [code,file] of Object.entries(structureImages))if(!data.structures.some(s=>s.code===code)||!/^[A-Za-z0-9_-]+\.png$/.test(file))throw Error(`Ungültiges Gebäudebild für ${code}.`);
 script=patch(script,'<div class="t"><span>${esc(s.name)}</span></div><div class="v">','${structImg(s)}<div class="t"><span>${esc(s.name)}</span></div><div class="v">');
 script=patch(script,'<div class="t"><span>${esc(name)}</span></div><div class="s">${esc(tiers)}</div>','${structImg(s)}<div class="t"><span>${esc(name)}</span></div><div class="s">${esc(tiers)}</div>');
 script=patch(script,'<div><div class="nm">${esc(title)}</div><code>${esc(code)}</code></div>',"<div class=\"ehead\">${e.t === 's' ? structImg(SBY[e.id]) : ''}<div><div class=\"nm\">${esc(title)}</div><code>${esc(code)}</code></div></div>");
 script=patch(script,'<div><div>${esc(h.name)}',"<div class=\"rname\">${h.t === 's' ? structImg(SBY[h.id]) : ''}<div><div>${esc(h.name)}");
 script=patch(script,'</code></div><span class="kind">','</code></div></div><span class="kind">');
 script=patch(script,'<summary><span class="q">${e.q}</span><span>${esc(s.name)}</span>','<summary><span class="q">${e.q}</span>${structImg(s)}<span>${esc(s.name)}</span>');
 script=patch(script,'<span class="ttl">${nd.code ?',"<span class=\"ttl\">${nd.kind === 'struct' ? structImg(nd.s) : ''}${nd.code ?",2);
 // Pinned structures get an image/3D-model tab pair below their details in both graph inspectors.
 script=patch(script,"html += `<button class=\"btn sm ghost\" type=\"button\" data-act=\"unpin\">schließen</button>`;\n  box.innerHTML = html;","html += `<button class=\"btn sm ghost\" type=\"button\" data-act=\"unpin\">schließen</button>`;\n  if (nd.kind === 'struct') html += structMedia(nd.s, nd.s.start == null ? null : nd.s.start + (nd.e.lvl || 0));\n  box.innerHTML = html;");
 script=patch(script,"box.innerHTML = html + '</span>';","box.innerHTML = html + '</span>' + (AV.pinned && nd.kind === 'struct' ? structMedia(nd.s, nd.s.start) : '');");
 const extra=JSON.parse(read('ui/planner/en.json')),translations={...JSON.parse(read('ui/en.json')),...extra};
 script=localizeSource(script,{extraKeys:Object.keys(extra)}).replace(/^import[^\n]+\n/,'');
 const runtime=read('ui/i18n-runtime.mjs').replace(/^export /gm,'');
 const bootstrap=`
const DATA=${JSON.stringify(data).replaceAll('<','\\u003c')};
const translations=${JSON.stringify(translations).replaceAll('<','\\u003c')};
${runtime}
language=new URLSearchParams(location.search).get('lang')==='en'?'en':'de';
document.documentElement.lang=language;document.documentElement.dataset.theme='dark';
document.title=t('Anvil Empires Bauplaner');
const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let textNode;while((textNode=walker.nextNode()))if(!textNode.parentElement.closest('script,style'))textNode.nodeValue=uiText(textNode.nodeValue);
for(const element of document.querySelectorAll('[placeholder],[aria-label],[title]'))for(const name of ['placeholder','aria-label','title'])if(element.hasAttribute(name))element.setAttribute(name,uiText(element.getAttribute(name)));
const STRUCTURE_IMAGES=${JSON.stringify(structureImages)};
${read('ui/planner/structure-images.js')}
${read('ui/planner/structure-models.js')}
let started=false;
function savePlanState(state){if(parent===self){try{localStorage.setItem('anvil-kontor-planner-v1',JSON.stringify(state));}catch{}}else parent.postMessage({type:'kontor-planner-save',state},'*');}
function startPlanner(saved){if(started)return;started=true;const savedJSON=JSON.stringify(saved);
${script}
${read('ui/planner/accessibility.js')}
window.addEventListener('message',event=>{if(event.source!==parent||event.data?.type!=='kontor-planner-copy-result')return;if(event.data.ok){flash(t('Kopiert'));return;}flash(t('Text zum Kopieren markieren'));document.querySelector('.manual-copy')?.remove();const box=document.createElement('section');box.className='panel manual-copy';const label=document.createElement('p');label.className='hint';label.textContent=t('Text markieren und mit Strg+C kopieren.');const field=document.createElement('textarea');field.value=farmText();field.readOnly=true;field.rows=8;field.style.cssText='width:100%;background:var(--raised);color:var(--ink);border:1px solid var(--line);padding:10px;font:12px var(--mono)';const close=document.createElement('button');close.className='btn';close.textContent=t('Schließen');close.addEventListener('click',()=>box.remove());box.append(label,field,close);document.body.appendChild(box);box.scrollIntoView({block:'nearest'});field.select();});
let heightRequest=0;function sendHeight(){cancelAnimationFrame(heightRequest);heightRequest=requestAnimationFrame(()=>{if(parent!==self)parent.postMessage({type:'kontor-planner-height',height:Math.ceil(document.body.getBoundingClientRect().height)+12},'*');});}
new ResizeObserver(sendHeight).observe(document.body);sendHeight();
}
if(parent===self){let saved=null;try{saved=JSON.parse(localStorage.getItem('anvil-kontor-planner-v1')||'null');}catch{}startPlanner(saved);}else{window.addEventListener('message',event=>{if(event.source===parent&&event.data?.type==='kontor-planner-init')startPlanner(event.data.state);});parent.postMessage({type:'kontor-planner-ready'},'*');}
`;
 // 'self' scripts and connections serve the shared viewer, three.js and the optional models; meshopt decoding needs 'wasm-unsafe-eval'.
 const document=`<!doctype html><html lang="de" data-theme="dark"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'self' 'wasm-unsafe-eval'; style-src 'unsafe-inline'; img-src data: blob: 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'"><title>Anvil Empires Bauplaner</title><style>${styles}\n${read('ui/planner/theme.css')}</style></head><body>${body}<script>${bootstrap.replaceAll('</script','<\\/script')}</script></body></html>`;
 mkdirSync(new URL('../public/planner/',import.meta.url),{recursive:true});writeFileSync(new URL('../public/planner/index.html',import.meta.url),document);
 copyThree();
 return {items:Object.keys(data.items).length,recipes:data.recipes.length,structures:data.structures.length,stamp:data.stamp};
}
