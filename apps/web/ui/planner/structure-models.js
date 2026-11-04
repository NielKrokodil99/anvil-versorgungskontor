// Detail media for a selected structure: tab 1 shows the wiki icon, tab 2 an interactive 3D model.
// Models are optional local assets in /models/structures/ (see docs/structure-models.md); the shared
// viewer (/model-viewer.js, three.js from /vendor/three/) is loaded only when the 3D tab is first opened.
const MEDIA={tab:'img',tier:{}};
let modelIndexRequest=null,viewer=null,viewerRequest=null,modelHelpId=0;
const mediaEscape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
function structMedia(structure,tier){
 if(!structure)return '';
 const code=mediaEscape(structure.code),file=STRUCTURE_IMAGES[structure.code],id='smedia-'+code;
 const tab=(selected,value,label)=>`<button type="button" role="tab" id="${id}-${value}" aria-controls="${id}-panel" aria-selected="${selected}" tabindex="${selected?0:-1}" data-media="${value}">${label}</button>`;
 const image=file?`<img class="smedia-img" src="/art/structures/${file}" alt="${mediaEscape(t(structure.name))}" decoding="async">`:`<p class="hint">${t('Für diese Struktur gibt es kein Wiki-Bild.')}</p>`;
 return `<div class="smedia" data-code="${code}" data-tier="${tier??''}"><div class="smedia-tabs" role="tablist" aria-label="${mediaEscape(t('Darstellung'))}">${tab(MEDIA.tab==='img','img',t('Bild'))}${tab(MEDIA.tab==='3d','3d',t('3D-Modell'))}</div><div class="smedia-panel" id="${id}-panel" role="tabpanel" aria-labelledby="${id}-${MEDIA.tab}">${MEDIA.tab==='img'?image:'<div class="smodel"></div>'}</div></div>`;
}
function modelIndex(){
 modelIndexRequest??=fetch('/models/structures/index.json',{cache:'no-cache'}).then(r=>r.ok?r.json():{models:{}}).catch(()=>({models:{}}));
 return modelIndexRequest;
}
// Inspector panels are re-rendered often; keep one renderer and move its canvas into the newest panel.
async function mountModel(box){
 const media=box.closest('.smedia'),code=media.dataset.code,index=await modelIndex(),tiers=index.models?.[code];
 if(!box.isConnected)return;
 if(!tiers){box.innerHTML=`<p class="hint">${t(Object.keys(index.models||{}).length?'Für diese Struktur gibt es kein 3D-Modell.':'Keine 3D-Modelle installiert.')}</p>`;return;}
 const keys=Object.keys(tiers),wanted=media.dataset.tier?'t'+media.dataset.tier:null;
 const key=keys.includes(MEDIA.tier[code])?MEDIA.tier[code]:keys.includes(wanted)?wanted:keys[0];
 box.innerHTML=`<div class="smodel-bar">${keys.length>1?keys.map(k=>`<button type="button" class="btn sm${k===key?' primary':''}" data-model-tier="${mediaEscape(k)}" aria-pressed="${k===key}">${k==='base'?t('Grundbau'):k.toUpperCase()}</button>`).join(''):''}<button type="button" class="btn sm ghost" data-model-reset>${t('Ansicht zurücksetzen')}</button><span class="hint smodel-status" role="status"></span></div><div class="smodel-view"></div><p class="hint smodel-help" id="model-help-${++modelHelpId}">${t('Ziehen dreht, Mausrad oder zwei Finger zoomen, Rechtsklick verschiebt. Tastatur: Pfeiltasten drehen, Umschalt + Pfeiltasten verschieben, + und − zoomen, Pos1 setzt die Ansicht zurück.')}</p>`;
 const status=box.querySelector('.smodel-status'),view=box.querySelector('.smodel-view'),help=box.querySelector('.smodel-help').id;
 try{
  status.textContent=t('3D-Modell wird geladen …');
  const v=await loadViewer();
  if(!view.isConnected)return;
  v.attach(view,t('3D-Modell')+': '+t(media.closest('.inspect')?.querySelector('.ttl')?.textContent||code),help);
  // A newer tier selection supersedes this load and updates its own status line.
  if(await v.show('/models/structures/'+tiers[key])&&status.isConnected)status.textContent='';
 }catch{
  if(status.isConnected)status.textContent=t('3D-Modell konnte nicht geladen werden.');
 }
}
function loadViewer(){
 viewerRequest??=import('/model-viewer.js').then(module=>module.createViewer());
 viewerRequest.then(v=>{viewer=v;},()=>{viewerRequest=null;});
 return viewerRequest;
}
function hydrateMedia(root=document){
 for(const box of root.querySelectorAll('.smedia .smodel:not([data-mounted])')){box.dataset.mounted='1';mountModel(box);}
}
document.addEventListener('click',event=>{
 const tab=event.target.closest('.smedia [data-media]');
 if(tab){
  const media=tab.closest('.smedia');MEDIA.tab=tab.dataset.media;
  const fresh=document.createElement('div');fresh.innerHTML=structMedia({code:media.dataset.code,name:media.querySelector('.smedia-img')?.alt||media.dataset.code},media.dataset.tier||null);
  const next=fresh.firstElementChild;media.replaceWith(next);next.querySelector(`[data-media="${MEDIA.tab}"]`)?.focus();hydrateMedia(next);return;
 }
 const tier=event.target.closest('.smedia [data-model-tier]');
 if(tier){const media=tier.closest('.smedia');MEDIA.tier[media.dataset.code]=tier.dataset.modelTier;const box=media.querySelector('.smodel');delete box.dataset.mounted;hydrateMedia(media);return;}
 if(event.target.closest('.smedia [data-model-reset]'))viewer?.reset();
});
document.addEventListener('keydown',event=>{
 const tab=event.target.closest?.('.smedia [role="tab"]');
 if(!tab||!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
 event.preventDefault();const tabs=[...tab.parentElement.children],i=tabs.indexOf(tab);
 const next=event.key==='Home'?tabs[0]:event.key==='End'?tabs[tabs.length-1]:tabs[(i+(event.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length];
 next.click();
});
new MutationObserver(()=>hydrateMedia()).observe(document.body,{childList:true,subtree:true});
