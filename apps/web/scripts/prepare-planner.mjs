import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {localizeSource} from './localize-source.mjs';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
export function preparePlanner(){
 const original=read('resources/planner-original.html').replaceAll('\r\n','\n');
 const styles=original.match(/<style>([\s\S]*?)<\/style>/i)?.[1],body=original.match(/<body[^>]*>([\s\S]*?)<script>/i)?.[1],source=original.match(/<script>([\s\S]*?)<\/script>/i)?.[1];
 if(!styles||!body||!source)throw Error('Der hochgeladene Bauplaner hat nicht das erwartete HTML-Format.');
 const dataStart=source.indexOf('const DATA = ')+13,dataEnd=source.indexOf('\nconst D = DATA',dataStart);if(dataEnd<0)throw Error('Planerdaten fehlen.');
 const data=JSON.parse(source.slice(dataStart,dataEnd).trim().replace(/;$/,''));
 let script=source.slice(dataEnd);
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
 const document=`<!doctype html><html lang="de" data-theme="dark"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'"><title>Anvil Empires Bauplaner</title><style>${styles}\n${read('ui/planner/theme.css')}</style></head><body>${body}<script>${bootstrap.replaceAll('</script','<\\/script')}</script></body></html>`;
 mkdirSync(new URL('../public/planner/',import.meta.url),{recursive:true});writeFileSync(new URL('../public/planner/index.html',import.meta.url),document);
 return {items:Object.keys(data.items).length,recipes:data.recipes.length,structures:data.structures.length,stamp:data.stamp};
}
