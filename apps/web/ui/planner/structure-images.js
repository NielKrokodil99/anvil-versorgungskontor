// Structure icons come from the Anvil Empires Wiki; the name is always visible beside them, so they stay decorative.
function structImg(structure){
 const file=structure&&STRUCTURE_IMAGES[structure.code];
 return file?`<img class="sicon" src="/art/structures/${file}" alt="" width="40" height="40" loading="lazy" decoding="async">`:'<span class="sicon none" aria-hidden="true"></span>';
}
// A blocked or missing file falls back to the neutral placeholder instead of a broken-image marker.
document.addEventListener('error',event=>{
 const image=event.target;
 if(!(image instanceof HTMLImageElement)||!image.classList.contains('sicon'))return;
 const empty=document.createElement('span');empty.className='sicon none';empty.setAttribute('aria-hidden','true');image.replaceWith(empty);
},true);
