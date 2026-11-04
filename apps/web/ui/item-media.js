// Goods media in orders and the catalog: every catalog good shows its wiki icon; vehicles and siege engines
// that are planner building sites also get the optional 3D model (docs/item-images.md, docs/structure-models.md).
// ITEM_MEDIA ({images,models}) is generated from ui/item-media.json by prepare-source.mjs.
let itemModelIndex=null,itemViewer=null,itemHelpId=0;
const itemImage=id=>Object.hasOwn(ITEM_MEDIA.images,id)?ITEM_MEDIA.images[id]:null;
const itemModelCode=id=>Object.hasOwn(ITEM_MEDIA.models,id)?ITEM_MEDIA.models[id]:null;
// Thumbnails are decorative: the good's name always stands next to them.
function itemThumb(id){const file=itemImage(id);return file?`<img class="item-thumb" src="/art/items/${esc(file)}" alt="" loading="lazy" decoding="async" width="64" height="64">`:'';}
function itemSymbol(i){return itemImage(i.id)?`<span class="item-symbol item-pic">${itemThumb(i.id)}</span>`:`<span class="item-symbol">${symbols[i.category]||'◇'}</span>`;}
function itemImagePanel(id){const file=itemImage(id);return file?`<img class="imedia-img" src="/art/items/${esc(file)}" alt="${esc(item(id)?.name||id)}" decoding="async">`:`<p class="info-line">${t('Für diese Ware gibt es kein Wiki-Bild.')}</p>`;}
function itemMedia(id){
 const code=itemModelCode(id);
 if(!itemImage(id)&&!code)return '';
 if(!code)return `<div class="imedia"><div class="imedia-panel">${itemImagePanel(id)}</div></div>`;
 const tab=(value,label)=>`<button type="button" role="tab" class="tab${value==='img'?' active':''}" id="imedia-${value}" aria-controls="imedia-panel" aria-selected="${value==='img'}" tabindex="${value==='img'?0:-1}" data-imedia="${value}">${label}</button>`;
 // Image/3D tabs stay hidden until the optional model manifest confirms a model for this good.
 return `<div class="imedia" data-media-item="${esc(id)}"><div class="tabs imedia-tabs" role="tablist" aria-label="${t('Darstellung')}" hidden>${tab('img',t('Bild'))}${tab('3d',t('3D-Modell'))}</div><div class="imedia-panel" id="imedia-panel">${itemImagePanel(id)}</div></div>`;
}
function structureModels(){
 itemModelIndex??=fetch('/models/structures/index.json',{cache:'no-cache'}).then(r=>r.ok?r.json():{models:{}}).catch(()=>({models:{}}));
 return itemModelIndex;
}
async function hydrateItemMedia(){
 const media=$('#modal .imedia[data-media-item]'),tabs=media?.querySelector('.imedia-tabs');
 if(!tabs)return;
 const index=await structureModels();
 if(!tabs.isConnected||!index.models?.[itemModelCode(media.dataset.mediaItem)])return;
 const panel=media.querySelector('.imedia-panel');
 panel.setAttribute('role','tabpanel');panel.setAttribute('aria-labelledby','imedia-img');tabs.hidden=false;
}
function showItemMedia(media,value){
 const panel=media.querySelector('.imedia-panel');
 for(const tab of media.querySelectorAll('[data-imedia]')){const active=tab.dataset.imedia===value;tab.classList.toggle('active',active);tab.setAttribute('aria-selected',String(active));tab.tabIndex=active?0:-1;if(active)panel.setAttribute('aria-labelledby',tab.id);}
 if(value==='img'){panel.innerHTML=itemImagePanel(media.dataset.mediaItem);return;}
 panel.innerHTML='<div class="imodel"></div>';
 mountItemModel(media);
}
async function mountItemModel(media,wanted){
 const id=media.dataset.mediaItem,index=await structureModels(),tiers=index.models?.[itemModelCode(id)],box=media.querySelector('.imodel');
 if(!box?.isConnected)return;
 if(!tiers){box.innerHTML=`<p class="info-line">${t('Für diese Ware gibt es kein 3D-Modell.')}</p>`;return;}
 const keys=Object.keys(tiers),key=keys.includes(wanted)?wanted:keys[0];
 box.innerHTML=`<div class="imodel-bar">${keys.length>1?keys.map(k=>`<button type="button" class="tab${k===key?' active':''}" data-imodel-tier="${esc(k)}" aria-pressed="${k===key}">${k==='base'?t('Grundbau'):esc(k.toUpperCase())}</button>`).join(''):''}<button type="button" class="link-button" data-imodel-reset>${t('Ansicht zurücksetzen')}</button><small class="imodel-status" role="status"></small></div><div class="imodel-view"></div><small id="item-model-help-${++itemHelpId}">${t('Ziehen dreht, Mausrad oder zwei Finger zoomen, Rechtsklick verschiebt. Tastatur: Pfeiltasten drehen, Umschalt + Pfeiltasten verschieben, + und − zoomen, Pos1 setzt die Ansicht zurück.')}</small>`;
 const status=box.querySelector('.imodel-status'),view=box.querySelector('.imodel-view'),help=view.nextElementSibling.id;
 try{
  status.textContent=t('3D-Modell wird geladen …');
  itemViewer??=import('/model-viewer.js').then(module=>module.createViewer());
  itemViewer.catch(()=>{itemViewer=null;});
  const viewer=await itemViewer;
  if(!view.isConnected)return;
  viewer.attach(view,t('3D-Modell')+': '+(item(id)?.name||id),help);
  // A newer tier selection supersedes this load and updates its own status line.
  if(await viewer.show('/models/structures/'+tiers[key])&&status.isConnected)status.textContent='';
 }catch{
  if(status.isConnected)status.textContent=t('3D-Modell konnte nicht geladen werden.');
 }
}
document.addEventListener('click',event=>{
 const tab=event.target.closest?.('.imedia [data-imedia]');
 if(tab){if(tab.getAttribute('aria-selected')!=='true')showItemMedia(tab.closest('.imedia'),tab.dataset.imedia);return;}
 const tier=event.target.closest?.('.imedia [data-imodel-tier]');
 if(tier){mountItemModel(tier.closest('.imedia'),tier.dataset.imodelTier);return;}
 if(event.target.closest?.('.imedia [data-imodel-reset]'))itemViewer?.then(viewer=>viewer.reset(),()=>{});
});
document.addEventListener('keydown',event=>{
 const tab=event.target.closest?.('.imedia [role="tab"]');
 if(!tab||!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
 event.preventDefault();const tabs=[...tab.parentElement.children],i=tabs.indexOf(tab);
 const next=event.key==='Home'?tabs[0]:event.key==='End'?tabs[tabs.length-1]:tabs[(i+(event.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length];
 next.focus();next.click();
});
// The order form shows the selected good's icon next to each position.
document.addEventListener('change',event=>{
 if(!event.target.matches?.('.line-entry select[name="item"]'))return;
 const box=event.target.closest('.line-entry').querySelector('.line-thumb');
 if(box)box.innerHTML=itemThumb(event.target.value);
});
