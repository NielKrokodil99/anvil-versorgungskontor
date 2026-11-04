const PLANNER_STORAGE='anvil-kontor-planner-v1';
function plannerState(value){
 if(!value||!Array.isArray(value.list))return null;
 const strings=v=>Array.isArray(v)?[...new Set(v.filter(x=>typeof x==='string'&&x.length<=160))].slice(0,2000):[];
 const choices=Object.fromEntries(Object.entries(value.choice||{}).filter(([key,v])=>key.length<=160&&typeof v==='string'&&v.length<=180).slice(0,2000));
 return {list:value.list.filter(e=>e&&['s','i'].includes(e.t)&&typeof e.id==='string'&&e.id.length<=160&&Number.isFinite(e.q)&&e.q>=1&&e.q<=1000000).slice(0,500).map(e=>({t:e.t,id:e.id,q:Math.round(e.q),lvl:Math.max(0,Math.min(32,Math.round(e.lvl||0)))})),choice:choices,raw:strings(value.raw),done:strings(value.done),doneSteps:strings(value.doneSteps),example:!!value.example,opts:{round:value.opts?.round!==false,crates:!!value.opts?.crates,view:['graph','all','list'].includes(value.opts?.view)?value.opts.view:'graph',allBuild:typeof value.opts?.allBuild==='string'?value.opts.allBuild.slice(0,160):''}};
}
function renderPlanner(){
 $('#main').innerHTML=head('HANDWERK & BAUPLANUNG','Crafting-Aufwand im Blick.','Plane Gebäude und Gegenstände bis zum Rohstoff – mit Rezeptvarianten, Herstellschritten und Zeitbedarf.')+`<div class="planner-notes"><p>Dein Bauplaner mit 192 Materialien und Gegenständen, 164 Rezepten und 335 Bauplätzen. Datenstand der eingebundenen Datei: 02.11.2026.</p><p>Die geschätzte Zeit summiert die hinterlegten Herstellzeiten. Sammeln, Transport, Wartezeiten und parallele Produktion werden nicht eingerechnet.</p><small>Deine Planung und abgehakten Schritte werden in diesem Browser gespeichert. Die Beispielliste kannst du jederzeit leeren oder neu laden.</small><small>Gebäudebilder: <a href="https://anvilempires.wiki.gg/wiki/Structures" target="_blank" rel="noopener noreferrer">Anvil Empires Wiki</a>. Die Rechte an den Spielgrafiken liegen bei den jeweiligen Inhabern.</small></div><iframe id="planner-frame" class="planner-frame" src="/planner/index.html?lang=${language}&v=${APP_RELEASE.buildId}" title="Crafting- und Bauplaner" sandbox="allow-scripts allow-downloads" allow="clipboard-write" loading="eager"></iframe>`;
}
window.addEventListener('message',event=>{
 const frame=$('#planner-frame');if(!frame||event.source!==frame.contentWindow||!event.data||typeof event.data!=='object')return;
 if(event.data.type==='kontor-planner-ready'){
  let saved=null;try{saved=plannerState(JSON.parse(localStorage.getItem(PLANNER_STORAGE)||'null'));}catch{}
  frame.contentWindow.postMessage({type:'kontor-planner-init',state:saved},'*');
 }else if(event.data.type==='kontor-planner-save'){
  const saved=plannerState(event.data.state);if(!saved)return;const serialized=JSON.stringify(saved);if(serialized.length>1000000)return;try{localStorage.setItem(PLANNER_STORAGE,serialized);}catch{}
 }else if(event.data.type==='kontor-planner-height'){
  const height=Number(event.data.height);if(Number.isFinite(height)&&height>0)frame.style.height=Math.min(2400,Math.max(820,Math.ceil(height)))+'px';
 }else if(event.data.type==='kontor-planner-copy'&&typeof event.data.text==='string'&&event.data.text.length<=200000){
  const respond=ok=>frame.contentWindow?.postMessage({type:'kontor-planner-copy-result',ok},'*');
  Promise.resolve().then(async()=>{if(!navigator.clipboard?.writeText)throw Error('Clipboard unavailable');await navigator.clipboard.writeText(event.data.text);respond(true);}).catch(()=>{
   const field=document.createElement('textarea');field.value=event.data.text;field.style.position='fixed';field.style.opacity='0';document.body.appendChild(field);field.select();let copied=false;try{copied=document.execCommand('copy');}catch{}field.remove();respond(copied);
  });
 }
});
