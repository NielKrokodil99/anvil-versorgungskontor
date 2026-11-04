let access={authenticated:false,admin:false};

function updateAccessChrome(){
 for(const button of $$('[data-page="clans"],[data-page="settings"]'))button.classList.toggle('hidden',!access.admin);
 $('#nav-count').classList.toggle('hidden',!access.admin);
 const profile=$('.profile');
 profile.dataset.action=access.admin||access.authenticated?'logout':'login';
 profile.innerHTML=access.admin
  ?`<span class="avatar">K</span><span>${t('Kontorleitung')}<small>${t('Verwaltung · Abmelden ↗')}</small></span>`
  :`<span class="avatar">⚒</span><span>${t('Besucherzugang')}<small>${t(access.authenticated?'Konto wechseln ↗':'Verwaltung anmelden ↗')}</small></span>`;
 $('.local-label').textContent=t(access.admin?'Gemeinsames Auftragsbuch · Verwaltung geschützt':'Waren & Planer · ohne Anmeldung');
 if(!access.admin){$('#side-status').textContent=t('Bestellen im Discord');$('#side-dot').className='dot green';}
}

function renderVisitor(){
 $('#main').innerHTML=head('DIE PAGANS · ANVIL EMPIRES','Willkommen im Kontor der Heiden.','Plane eure Ausrüstung und finde die passenden Rezepte.',`<button class="primary" data-page="planner">${t('Crafting-Planer öffnen')} →</button><button data-page="catalog">${t('Waren & Rezepte')} ↗</button>`)+
 `<div class="settings-grid"><section class="panel"><div class="eyebrow">FÜR EUREN CLAN & VERBÜNDETE</div><h2>So bestellst du bei den Pagans.</h2><p>Bestellungen erfolgen in unserem Discord. Nur Mitglieder freigeschalteter Partnerclans können bestellen.</p><ol class="guide"><li><strong>Clan freischalten lassen.</strong> Die Kontorleitung weist dir auf unserem Discord-Server die passende Clanrolle zu.</li><li><strong>Bestellung aufgeben.</strong> Nutze <code>/bestellen</code> im Auftragskanal. Gib Ware, Menge und Zielmarkt an.</li><li><strong>Übergabe wählen.</strong> Selbstabholung, Lieferung oder Transport zum Markt mit anschließendem Verkauf.</li></ol><p>Aufträge, Partnerfreigaben und Bot-Einstellungen sind der Kontorleitung vorbehalten.</p></section><aside class="panel"><div class="eyebrow">HANDWERK VORAUSPLANEN</div><h2>Was kostet euer nächster Feldzug?</h2><p>Der Crafting-Planer berechnet Rohstoffe, Herstellungsschritte und Zeiten. Du kannst ihn ohne Anmeldung verwenden.</p><p>Dein Plan wird nur in diesem Browser gespeichert.</p><button data-page="planner">Crafting-Planer öffnen →</button><div class="divider"></div><p>Du leitest dieses Kontor? Melde dich mit deinem Verwaltungskonto an.</p><button data-action="${access.authenticated?'logout':'login'}">${t(access.authenticated?'Konto wechseln ↗':'Verwaltung anmelden ↗')}</button></aside></div>`;
}

function visitorOrder(){
 modal('Bestellen im Discord',`<div class="modal-body"><p>Bestellungen erfolgen in unserem Discord. Nur Mitglieder freigeschalteter Partnerclans können bestellen.</p><p>Nutze <code>/bestellen</code> im Auftragskanal. Gib Ware, Menge und Zielmarkt an.</p><p>Du kannst Selbstabholung, Lieferung oder Marktverkauf wählen. Deine Clanrolle wird vom Bot geprüft.</p></div>`,`<button data-action="close">Schließen</button>`);
}
