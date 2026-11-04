const shellTranslations=[];
for(const root of document.querySelectorAll('.sidebar,.topbar,.app-footer,#login,.skip-link')){
 const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let node;
 while((node=walker.nextNode()))if(node.nodeValue.trim()&&!node.parentElement.closest('[data-language],#side-status,#today,#breadcrumb,#nav-count,#orders-label'))shellTranslations.push({node,text:node.nodeValue});
 for(const element of [root,...root.querySelectorAll('[aria-label],[title],[placeholder]')])for(const attribute of ['aria-label','title','placeholder'])if(element.hasAttribute(attribute))shellTranslations.push({element,attribute,text:element.getAttribute(attribute)});
}
function localizeChrome(){
 document.documentElement.lang=language;document.title=t('Pagans · Kontor der Heiden');
 for(const entry of shellTranslations){if(entry.node?.isConnected)entry.node.nodeValue=uiText(entry.text);else if(entry.element?.isConnected)entry.element.setAttribute(entry.attribute,uiText(entry.text));}
 for(const button of document.querySelectorAll('[data-language]'))button.setAttribute('aria-pressed',String(button.dataset.language===language));
 $('#today').textContent=new Date().toLocaleDateString(locale(),{day:'numeric',month:'long',year:'numeric'});
 if(state){$('#breadcrumb').textContent=t(pageNames[page]);$('#side-status').textContent=state.discord.state==='verbunden'?t('Discord verbunden'):state.discord.configured?t('Discord getrennt'):t('Discord einrichten');}
}
document.addEventListener('click',event=>{
 const button=event.target.closest('[data-language]');if(!button||button.dataset.language===language)return;
 const drafts=[...document.querySelectorAll('#settings-form input,#bot-prepare-form input')].map(input=>({form:input.form.id,name:input.name,value:input.value,checked:input.checked}));
 setLanguage(button.dataset.language);if(state)renderPage();localizeChrome();
 for(const draft of drafts){const input=document.getElementById(draft.form)?.elements.namedItem(draft.name);if(input){input.value=draft.value;input.checked=draft.checked;}}
});
localizeChrome();
