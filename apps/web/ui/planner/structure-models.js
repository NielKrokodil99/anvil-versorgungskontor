// Detail media for a selected structure: tab 1 shows the wiki icon, tab 2 an interactive 3D model.
// Models are optional local assets in /models/structures/ (see docs/structure-models.md); three.js is
// served from /vendor/three/ and loaded only when the 3D tab is first opened.
const MEDIA={tab:'img',tier:{}};
let modelIndexRequest=null,viewer=null,viewerRequest=null;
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
 box.innerHTML=`<div class="smodel-bar">${keys.length>1?keys.map(k=>`<button type="button" class="btn sm${k===key?' primary':''}" data-model-tier="${mediaEscape(k)}" aria-pressed="${k===key}">${k==='base'?t('Grundbau'):k.toUpperCase()}</button>`).join(''):''}<button type="button" class="btn sm ghost" data-model-reset>${t('Ansicht zurücksetzen')}</button><span class="hint smodel-status" role="status"></span></div><div class="smodel-view"></div><p class="hint smodel-help">${t('Ziehen dreht, Mausrad oder zwei Finger zoomen, Rechtsklick verschiebt.')}</p>`;
 const status=box.querySelector('.smodel-status'),view=box.querySelector('.smodel-view');
 try{
  status.textContent=t('3D-Modell wird geladen …');
  const v=await loadViewer();
  if(!view.isConnected)return;
  v.attach(view,t(media.closest('.inspect')?.querySelector('.ttl')?.textContent||code));
  await v.show('/models/structures/'+tiers[key]);
  if(status.isConnected)status.textContent='';
 }catch{
  if(status.isConnected)status.textContent=t('3D-Modell konnte nicht geladen werden.');
 }
}
function loadViewer(){
 viewerRequest??=Promise.all([import('three'),import('three/addons/loaders/GLTFLoader.js'),import('three/addons/controls/OrbitControls.js'),import('three/addons/libs/meshopt_decoder.module.js')]).then(([THREE,{GLTFLoader},{OrbitControls},{MeshoptDecoder}])=>{
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer=new THREE.WebGLRenderer({antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;
  const canvas=renderer.domElement;canvas.setAttribute('role','img');canvas.tabIndex=0;
  const scene=new THREE.Scene();scene.background=new THREE.Color('#17271e');
  scene.add(new THREE.HemisphereLight('#f3f0e2','#3b4a35',2.2));
  const sun=new THREE.DirectionalLight('#fff4dc',2.4);sun.position.set(4,8,6);scene.add(sun);
  const camera=new THREE.PerspectiveCamera(40,1,0.05,5000);
  const controls=new OrbitControls(camera,canvas);controls.enableDamping=!reduced;controls.screenSpacePanning=true;
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  let model=null,grid=null,url='',home=null,frame=0,host=null;
  const render=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{if(controls.update())render();renderer.render(scene,camera);});};
  controls.addEventListener('change',render);
  const resize=()=>{if(!host)return;const w=Math.max(1,host.clientWidth),h=Math.max(1,host.clientHeight);renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();render();};
  const observer=new ResizeObserver(resize);
  const dispose=object=>object?.traverse(o=>{o.geometry?.dispose();for(const m of [].concat(o.material||[])){for(const value of Object.values(m))if(value?.isTexture)value.dispose();m.dispose();}});
  const frameModel=()=>{
   const box=new THREE.Box3().setFromObject(model),size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3());
   model.position.sub(new THREE.Vector3(center.x,box.min.y,center.z));
   const radius=Math.max(size.length()/2,0.5);
   if(grid){scene.remove(grid);grid.geometry.dispose();grid.material.dispose();}
   const span=Math.ceil(Math.max(size.x,size.z)*1.6+2);grid=new THREE.GridHelper(span,Math.min(60,span),'#58704c','#2f4229');scene.add(grid);
   // Look across the longer horizontal side so walls and bridges are seen from the side, not end-on.
   const side=size.x>=size.z?new THREE.Vector3(0.9,0,2.4):new THREE.Vector3(2.4,0,0.9);
   camera.near=radius/200;camera.far=radius*60;camera.position.set(side.x*radius,radius*0.9+size.y*0.35,side.z*radius);
   controls.target.set(0,size.y*0.4,0);controls.update();home={position:camera.position.clone(),target:controls.target.clone()};camera.updateProjectionMatrix();
  };
  return {
   attach(element,label){host=element;element.appendChild(canvas);canvas.setAttribute('aria-label',t('3D-Modell')+': '+label);observer.disconnect();observer.observe(element);resize();},
   async show(next){
    if(next===url&&model){render();return;}
    const gltf=await loader.loadAsync(next);
    if(model){scene.remove(model);dispose(model);}
    model=gltf.scene;url=next;scene.add(model);frameModel();resize();
   },
   reset(){if(!home)return;camera.position.copy(home.position);controls.target.copy(home.target);controls.update();render();},
  };
 });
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
