let access={authenticated:false,admin:false,requester:false};

function showAccessDenied(){
 if(!access.authenticated||access.requester)return;
 // Restore keyboard focus to a useful visitor control when the dialog closes.
 ($('#main [data-action="logout"]')||$('#main')).focus({preventScroll:true});
 modal('Discord-Zugriff nicht freigegeben',`<div class="modal-body" id="access-denied-message"><p>Du bist bei Discord angemeldet, aber dein Konto ist noch nicht für Anfragen freigegeben.</p><p>Dafür musst du Mitglied unseres Community-Servers sein und die Mitgliedsrolle oder eine freigegebene Clanrolle besitzen. Bitte die Serververwaltung, deine Mitgliedschaft und Rolle zu prüfen.</p><p>Waren, Rezepte und Crafting-Planer kannst du weiterhin ohne Anmeldung nutzen.</p></div>`,`<button type="button" data-action="logout">Abmelden</button><button type="button" class="primary" data-action="close">Als Besucher fortfahren</button>`);
 $('#modal').setAttribute('aria-describedby','access-denied-message');
 $('#modal').addEventListener('close',()=>$('#modal').removeAttribute('aria-describedby'),{once:true});
}

function updateAccessChrome(){
 pageNames.orders=access.admin?'Auftragsbuch':access.requester?'Meine Anfragen':'Anfragen';
 $('#orders-label').textContent=t(pageNames.orders);
 for(const button of $$('[data-page="clans"],[data-page="settings"]'))button.classList.toggle('hidden',!access.admin);
 $('#nav-count').classList.toggle('hidden',!access.requester);
 const profile=$('.profile');
 profile.dataset.action=access.admin||access.authenticated?'logout':'login';
 profile.innerHTML=access.admin
  ?`<span class="avatar">K</span><span>${t('Kontorleitung')}<small>${t('Verwaltung · Abmelden ↗')}</small></span>`
  :access.requester?`<span class="avatar">⚒</span><span>${t('Meine Anfragen')}<small>${t('Abmelden')}</small></span>`:`<span class="avatar">⚒</span><span>${t('Besucherzugang')}<small>${t(access.authenticated?'Konto wechseln ↗':'Mit Discord anmelden ↗')}</small></span>`;
 $('.local-label').textContent=t(access.admin?'Gemeinsames Auftragsbuch · Verwaltung geschützt':'Waren & Planer · ohne Anmeldung');
 if(!access.admin){$('#side-status').textContent=t('Anfragen auf der Website');$('#side-dot').className='dot green';}
}

function renderVisitor(){
 $('#main').innerHTML=head('DIE PAGANS · ANVIL EMPIRES','Willkommen im Kontor der Heiden.','Plane eure Ausrüstung und finde die passenden Rezepte.',`<button class="primary" data-page="planner">${t('Crafting-Planer öffnen')} →</button><button data-page="catalog">${t('Waren & Rezepte')} ↗</button>`)+
 `<div class="settings-grid"><section class="panel"><div class="eyebrow">FÜR EUREN CLAN & VERBÜNDETE</div><h2>So bestellst du bei den Pagans.</h2><p>Melde dich mit Discord an. Mit der Mitgliedsrolle oder einer freigegebenen Clanrolle kannst du hier Anfragen stellen.</p><ol class="guide"><li><strong>Clan freischalten lassen.</strong> Die Kontorleitung schaltet Mitgliedsrollen und Clanrollen für Anfragen frei.</li><li><strong>Bestellung aufgeben.</strong> Öffne „Meine Anfragen“ auf dieser Website und gib Ware, Menge und Zielmarkt an.</li><li><strong>Übergabe wählen.</strong> Selbstabholung, Lieferung oder Transport zum Markt mit anschließendem Verkauf.</li></ol><p>Der Bot veröffentlicht deine Anfrage in Discord. Mitglieder übernehmen sie per Schaltfläche und melden sie nach der Erledigung fertig.</p></section><aside class="panel"><div class="eyebrow">HANDWERK VORAUSPLANEN</div><h2>Was kostet euer nächster Feldzug?</h2><p>Der Crafting-Planer berechnet Rohstoffe, Herstellungsschritte und Zeiten. Du kannst ihn ohne Anmeldung verwenden.</p><p>Dein Plan wird nur in diesem Browser gespeichert.</p><button data-page="planner">Crafting-Planer öffnen →</button><div class="divider"></div><p>Melde dich an, um deine Anfragen zu erstellen und ihren Status zu verfolgen.</p><button data-action="${access.authenticated?'logout':'login'}">${t(access.authenticated?'Konto wechseln ↗':'Mit Discord anmelden ↗')}</button></aside></div>`;
}

function visitorOrder(){
 modal('Anfragen auf der Website',`<div class="modal-body"><p>Melde dich mit Discord an. Mit der Mitgliedsrolle oder einer freigegebenen Clanrolle kannst du hier Anfragen stellen.</p><p>Öffne „Meine Anfragen“ auf dieser Website und gib Ware, Menge und Zielmarkt an.</p><p>Die Mitgliedsrolle oder eine freigegebene Clanrolle erlaubt Anfragen. Zum Übernehmen in Discord ist die Mitgliedsrolle erforderlich.</p></div>`,`<button data-action="close">Schließen</button>${!access.authenticated?'<button class="primary" data-action="login">Mit Discord anmelden</button>':''}`);
}

function renderRequests(){
 $('#main').innerHTML=head('DEIN KONTO','Meine Anfragen','Erstelle eine Anfrage und verfolge ihren Status. Mitglieder übernehmen die Bearbeitung in Discord.',`<button class="primary" data-action="new-order">＋ Anfrage erstellen</button>`)+
 `<p class="info-line">Hier siehst du nur deine eigenen Anfragen. Die benötigten Artikel erscheinen als Nachricht im Discord-Auftragskanal.</p><div class="toolbar"><div class="tabs"><button class="tab ${filter==='active'?'active':''}" data-filter="active">Aktive Anfragen</button><button class="tab ${filter==='archive'?'active':''}" data-filter="archive">Archiv</button></div><input class="search" id="order-search" type="search" aria-label="Aufträge suchen" placeholder="Auftrag, Clan oder Markt suchen …" value="${esc(search)}"></div><section class="board"><div class="board-heading"><h2>Deine Versorgung</h2><small id="result-count"></small></div><div id="order-results"></div></section>`;
 renderOrderResults();
}
