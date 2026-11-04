import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
// Builds the self-contained world map page from the imported map data (resources/map/worlds.json)
// and the authored viewer (ui/map/viewer.html). Tiles and overlay images in public/map/ are imported
// assets produced by the extraction tool from the game client; npm generate does not change them.
export function prepareMap(){
 const data=JSON.parse(read('resources/map/worlds.json'));
 const translations=JSON.parse(read('ui/map/en.json'));
 const viewer=read('ui/map/viewer.html').replaceAll('\r\n','\n');
 if(!viewer.includes('/*__MAP_DATA__*/null')||!viewer.includes('/*__MAP_EN__*/{}'))throw Error('Die Kartenvorlage hat nicht das erwartete Format.');
 const json=value=>JSON.stringify(value).replaceAll('<','\\u003c');
 const page=viewer.replace('/*__MAP_DATA__*/null',()=>json(data)).replace('/*__MAP_EN__*/{}',()=>json(translations));
 mkdirSync(new URL('../public/map/',import.meta.url),{recursive:true});
 writeFileSync(new URL('../public/map/index.html',import.meta.url),page);
 const counts=Object.fromEntries(Object.entries(data.worlds).map(([id,w])=>[id,Object.fromEntries(Object.entries(w.points).map(([k,v])=>[k,v.length]))]));
 return {stamp:data.stamp,worlds:Object.keys(data.worlds),counts};
}
