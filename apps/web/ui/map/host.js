const MAP_STORAGE='anvil-kontor-map-v1';
// The map frame reports its filter state as a URL hash; only plain form-encoded text is accepted.
const mapHashValid=value=>typeof value==='string'&&value.length<=2000&&/^[A-Za-z0-9=&._%+*\-]*$/.test(value);
function mapUrl(){let hash='';try{const saved=localStorage.getItem(MAP_STORAGE)||'';if(mapHashValid(saved))hash=saved;}catch{}return `/map/index.html?lang=${language}&v=${APP_RELEASE.buildId}`+(hash?'#'+hash:'');}
function renderMap(){
 const url=mapUrl();
 $('#main').innerHTML=head('KARTE & RESSOURCEN','Wo liegt was?','Städte, Banditenlager, Werften, Spawnpunkte, Wald und Gebiete beider Welten auf der Spielkarte.')+`<div class="planner-notes map-notes"><p>Positionen aus dem Playtest-Client vom 02.11.2026: Weltdaten, Kartendefinition und Kartentexturen des Spiels.</p><p>Erzminen, Erzvorkommen an der Oberfläche und Höhleneingänge stehen nicht in den Spieldaten. Der Server erzeugt sie zur Laufzeit; Minen gibt es in den Höhlen.</p><small>Filter und Kartenauswahl werden in diesem Browser gespeichert. <a id="map-open" href="${url}" target="_blank" rel="noopener">Karte im eigenen Tab öffnen ↗</a></small></div><iframe id="map-frame" class="map-frame" src="${url}" title="Interaktive Weltkarte" sandbox="allow-scripts" loading="eager"></iframe>`;
}
window.addEventListener('message',event=>{
 const frame=$('#map-frame');if(!frame||event.source!==frame.contentWindow||event.data?.type!=='kontor-map-state'||!mapHashValid(event.data.hash))return;
 try{localStorage.setItem(MAP_STORAGE,event.data.hash);}catch{}
 const link=$('#map-open');if(link)link.href=`/map/index.html?lang=${language}&v=${APP_RELEASE.buildId}#${event.data.hash}`;
});
