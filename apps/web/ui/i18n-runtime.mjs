// Only interface literals are translated. Saved names, notes and form values are never passed through the fragment translator.
export let language='de';
try{if(globalThis.localStorage?.getItem('kontor-language')==='en')language='en';}catch{}
export const locale=()=>language==='en'?'en-GB':'de-DE';
export function setLanguage(next){language=next==='en'?'en':'de';try{globalThis.localStorage?.setItem('kontor-language',language);}catch{}}
export function t(value){const text=String(value??'');if(language==='de')return text;if(Object.hasOwn(translations,text))return translations[text];const validation=/^(.+) fehlt oder ist zu lang \(max\. (\d+) Zeichen\)\.$/.exec(text);if(validation)return `${t(validation[1])} is missing or too long (maximum ${validation[2]} characters).`;const discord=/^Discord hat die Anfrage abgelehnt \((\d+)\)\. Bot-Token, Einladung und Kanalrechte prüfen\.$/.exec(text);if(discord)return `Discord rejected the request (${discord[1]}). Check the bot token, invite and channel permissions.`;return text;}
const escapeRegExp=value=>value.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const fragments=new RegExp('(?<![\\p{L}\\p{N}_])(?:'+Object.keys(translations).sort((a,b)=>b.length-a.length).map(escapeRegExp).join('|')+')(?![\\p{L}\\p{N}_])','gu');
export function uiText(text){return language==='de'?text:text.replace(fragments,key=>translations[key]);}
export function ui(parts,...values){let text='';for(let i=0;i<parts.length;i++)text+=uiText(parts[i])+(i<values.length?String(values[i]):'');return text;}
