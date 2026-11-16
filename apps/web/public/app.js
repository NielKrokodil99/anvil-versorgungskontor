import {showPrices} from '/prices.js?v=ca0716d5a246454dfc9e';
import {installUpdateNotice} from '/update-notice.js?v=ca0716d5a246454dfc9e';
const APP_RELEASE={"version":"0.7.4","buildId":"ca0716d5a246454dfc9e"};
import {language,locale,setLanguage,t,uiText,ui} from '/i18n.js?v=ca0716d5a246454dfc9e';
// itemThumb, itemSymbol, itemMedia and hydrateItemMedia come from ui/item-media.js (inserted by prepare-source.mjs).
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = n => Number(n).toLocaleString(locale());
const date = d => new Date(d).toLocaleString(locale(), { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
let state, page = 'orders', filter = 'active', search = '', catSearch = '', category = '', polling = false, toastTimer;
const pageNames = { orders: 'Auftragsbuch', catalog: 'Waren & Rezepte', prices: 'Preiskontor', planner: 'Crafting-Planer', map: 'Weltkarte', clans: 'Partnerclans', settings: 'Discord & Einrichtung' };
const symbols = { 'Nahrung': '♨', 'Holz': '♧', 'Erze & Metalle': '◈', 'Materialien': '▱', 'Waffen': '⚔', 'Rüstungen': '♜', 'Kleidung': '♙', 'Pfeile': '➶', 'Belagerung': '♖', 'Tiere': '♞', 'Schiffe & Transport': '⚓' };
const localCatalog = () => state.catalog.map(i => ({ ...i, name: language === 'en' ? i.id : i.name }));
const quantityLabel = (n, de, one, many) => language === 'de' ? de : n === 1 ? one : many;
const item = id => localCatalog().find(i => i.id === id);
const code = o => ui `AE-${String(o.id).padStart(4, '0')}`;
const badge = o => ui `<span class="status ${esc(o.status)}"><span class="dot"></span>${esc(t(state.statuses[o.status]))}</span>${o.support?.active ? uiText("<span class=\"status\">\u26A0 Hilfe angefordert</span>") : ''}`;
function toast(message, error = false) { clearTimeout(toastTimer); $('#toast').textContent = t(message); $('#toast').className = ui `toast${error ? ' error-toast' : ''}`; toastTimer = setTimeout(() => $('#toast').classList.add('hidden'), 6000); }
let bootstrapRetryAt = 0, bootstrapRetryError, pollNextAt = 0;
function requestError(error, method) { return method !== 'GET' && error.code === 'DISCORD_RATE_LIMITED' ? Object.assign(Error(uiText("Discord begrenzt gerade die Berechtigungspr\u00FCfungen. Die Aktion wurde nicht ausgef\u00FChrt. Bitte nach der Wartezeit erneut versuchen.")), { status: error.status, code: error.code, retryAfter: error.retryAfter }) : error; }
async function api(path, method = 'GET', data, options = {}) {
    if (!path.startsWith('/auth/') && Date.now() < bootstrapRetryAt)
        throw requestError(Object.assign(Error(bootstrapRetryError.message), { status: bootstrapRetryError.status, code: bootstrapRetryError.code, retryAfter: bootstrapRetryAt - Date.now() }), method);
    const r = await fetch(ui `/api${path}`, { method, headers: data ? { 'Content-Type': 'application/json' } : {}, body: data ? JSON.stringify(data) : undefined, ...options });
    const pollDelay = Number(r.headers.get('X-Kontor-Poll-After'));
    if (Number.isFinite(pollDelay) && pollDelay > 0)
        pollNextAt = Date.now() + pollDelay * 1000;
    else if (path.startsWith('/bootstrap'))
        pollNextAt = Date.now() + 60000;
    const checkDelay = Number(r.headers.get('X-Kontor-Check-After'));
    if (r.ok && Number.isFinite(checkDelay) && checkDelay > 0) {
        bootstrapRetryAt = Date.now() + checkDelay * 1000;
        bootstrapRetryError = { message: uiText("Discord begrenzt gerade die Berechtigungspr\u00FCfungen. Wir versuchen es nach der Wartezeit erneut."), status: 503, code: 'DISCORD_RATE_LIMITED' };
    }
    if (r.status === 204 && options.headers?.['X-Kontor-Background'] === '1')
        return null;
    const result = await r.json().catch(() => null);
    if (!r.ok || !result) {
        const error = Error(result?.error || uiText("Die Verbindung zum Kontor ist gerade nicht verf\u00FCgbar."));
        error.status = r.ok ? 502 : r.status;
        error.code = result?.code;
        const retry = r.headers.get('retry-after');
        error.retryAfter = retry ? (Number.isFinite(Number(retry)) ? Number(retry) * 1000 : Date.parse(retry) - Date.now()) : 0;
        if ([429, 503].includes(error.status) && Number.isFinite(error.retryAfter) && error.retryAfter > 0 && Date.now() + error.retryAfter > bootstrapRetryAt) {
            bootstrapRetryAt = Date.now() + error.retryAfter;
            bootstrapRetryError = error;
        }
        throw requestError(error, method);
    }
    return result;
}
async function showLogin() { const result = await api('/auth/sign-in/social', 'POST', { provider: 'discord', callbackURL: '/' }); location.assign(result.url); }
let refreshing = null;
async function refresh(render = true, background = false) { while (refreshing)
    await refreshing.catch(() => { }); if (state && Date.now() < bootstrapRetryAt)
    return; const operation = refreshData(render, background); refreshing = operation; try {
    return await operation;
}
finally {
    if (refreshing === operation)
        refreshing = null;
} }
async function refreshData(render = true, background = false) { const payload = await api(state?.catalog ? '/bootstrap?catalog=0' : '/bootstrap', 'GET', undefined, { signal: AbortSignal.timeout(15000), ...(background ? { headers: { 'X-Kontor-Background': '1' } } : {}) }); if (!payload)
    return; const previous = access; access = payload.access; state = { catalog: state?.catalog, recipes: state?.recipes, ...payload.state }; if (previous.admin !== access.admin || previous.requester !== access.requester) {
    $('#modal').close();
    render = true;
} $('#shell').classList.remove('hidden'); $('#login').classList.add('hidden'); $('#side-status').textContent = state.discord.state === 'verbunden' ? t('Discord verbunden') : state.discord.configured ? t('Discord getrennt') : t('Discord einrichten'); $('#side-dot').className = 'dot' + (state.discord.state === 'verbunden' ? ' green' : ''); $('#nav-count').textContent = state.orders.filter(o => !['completed', 'cancelled'].includes(o.status)).length; $('#today').textContent = new Date().toLocaleDateString(locale(), { day: 'numeric', month: 'long', year: 'numeric' }); updateAccessChrome(); if (render)
    renderPage();
else if (access.admin && page === 'settings')
    updateConnectionStatus(); }
function updateConnectionStatus() { if (!$('#web-bot-status'))
    return; const d = state.discord; $('#web-bot-status').textContent = t(d.state) + (d.user ? ' · ' + d.user : ''); $('#web-bot-error').textContent = d.error || ''; const invite = $('#bot-invite'); if (invite) {
    invite.href = d.inviteUrl || '#';
    invite.classList.toggle('hidden', !d.inviteUrl);
} const validation = $('#bot-validation'); if (validation)
    validation.textContent = t(d.configured ? uiText("Bot-Token gepr\u00FCft.") : uiText("Starte den Bot-Dienst, um den Token zu pr\u00FCfen und die Einladung zu erstellen.")); const button = $('[data-action="test-order"]'); if (button)
    button.disabled = !(d.live && d.state === 'verbunden'); }
function navigate(next) { if (!pageNames[next])
    return; page = next; history.replaceState(null, '', ui `#${page}`); renderPage(); $('#main').focus({ preventScroll: true }); }
function renderPage() { if (!state)
    return; updateAccessChrome(); $$('[data-page]').forEach(el => { el.classList.toggle('active', el.dataset.page === page); if (el.closest('nav')) {
    if (el.dataset.page === page)
        el.setAttribute('aria-current', 'page');
    else
        el.removeAttribute('aria-current');
} }); $('#breadcrumb').textContent = t(pageNames[page]); if (!access.admin && !['catalog', 'planner', 'map', 'prices'].includes(page)) {
    if (access.requester)
        renderRequests();
    else
        renderVisitor();
    return;
} ({ orders: renderOrders, catalog: renderCatalog, prices: renderPrices, planner: renderPlanner, map: renderMap, clans: renderClans, settings: renderSettings }[page])(); }
const head = (kicker, title, description, actions = '') => ui `<div class="page-head${page === 'orders' ? ' faction-hero' : ''}"><div><div class="kicker">${esc(kicker)}</div><h1>${esc(title)}</h1><p>${esc(description)}</p></div><div class="head-actions">${actions}</div></div>`;
function filteredOrders() { return state.orders.filter(o => { const inTab = filter === 'active' ? !['completed', 'cancelled'].includes(o.status) : filter === 'work' ? ['accepted', 'working', 'ready'].includes(o.status) : filter === 'archive' ? ['completed', 'cancelled'].includes(o.status) : o.status === filter; const haystack = ui `${code(o)} ${o.clan_name} ${o.buyer_name} ${o.market} ${o.lines.map(l => ui `${l.item} ${item(l.item)?.name}`).join(' ')}`; return inTab && haystack.toLocaleLowerCase('de').includes(search.toLocaleLowerCase('de')); }); }
function renderOrders() {
    const active = state.orders.filter(o => !['completed', 'cancelled'].includes(o.status)), open = state.orders.filter(o => o.status === 'open'), work = state.orders.filter(o => ['accepted', 'working', 'ready'].includes(o.status)), transit = state.orders.filter(o => o.status === 'transit'), complete = state.orders.filter(o => o.status === 'completed');
    $('#main').innerHTML = head(uiText("DIE PAGANS \u00B7 ANVIL EMPIRES"), uiText("Das Kontor der Heiden."), uiText("Vorr\u00E4te f\u00FCr euren Clan. R\u00FCckenwind f\u00FCr eure Verb\u00FCndeten."), ui `<a class="export-link" href="/api/export" download>Export ↓</a><button class="primary" data-action="new-order">＋ Neuer Auftrag</button>`) + ui `<div class="overview"><button class="stat" data-filter="open"><span class="stat-label">Offene Aufträge</span><span class="stat-icon">▱</span><span class="number">${num(open.length)}</span><small>Warten auf einen Bearbeiter</small></button><button class="stat" data-filter="work"><span class="stat-label">In Bearbeitung</span><span class="stat-icon">⚒</span><span class="number">${num(work.length)}</span><small>Angenommen, in Arbeit oder bereit</small></button><button class="stat" data-filter="transit"><span class="stat-label">Auf dem Weg</span><span class="stat-icon">➶</span><span class="number">${num(transit.length)}</span><small>Unterwegs zum Zielmarkt</small></button><button class="stat complete" data-filter="archive"><span class="stat-label">Abgeschlossen</span><span class="stat-icon">✓</span><span class="number">${num(complete.length)}</span><small>Erfolgreich übergeben oder verkauft</small></button></div>` +
        (!state.discord.live || state.discord.state !== 'verbunden' ? ui `<div class="notice"><span class="notice-icon">⚑</span><div><strong>Euer Netzwerk beginnt mit Discord.</strong><p>Richte deinen Discord-Testkanal ein und probiere einen Testauftrag aus. Dein privates Auftragsbuch ist bereit.</p></div><button data-page="settings">Discord einrichten ↗</button></div>` : '') + ui `<div class="toolbar"><div class="tabs">${[['active', uiText("Alle aktiven"), active.length], ['open', uiText("Offen"), open.length], ['work', uiText("Bearbeitung"), work.length], ['transit', uiText("Transport"), transit.length], ['archive', uiText("Archiv"), state.orders.length - active.length]].map(([id, label, count]) => ui `<button class="tab ${filter === id ? 'active' : ''}" data-filter="${id}">${label}<span>${count}</span></button>`).join('')}</div><input class="search" id="order-search" type="search" aria-label="Aufträge suchen" placeholder="Auftrag, Clan oder Markt suchen …" value="${esc(search)}"></div><section class="board"><div class="board-heading"><h2>${filter === 'archive' ? uiText("Abgeschlossene & stornierte Auftr\u00E4ge") : uiText("Versorgung im Blick")}</h2><small id="result-count"></small></div><div id="order-results"></div></section><p class="supply-note">◈ Ein gemeinsames Auftragsbuch für euren Clan und freigegebene Partner. Mengen werden in einzelnen Stücken geführt.</p>`;
    renderOrderResults();
}
function renderOrderResults() {
    const orders = filteredOrders();
    $('#result-count').textContent = ui `${orders.length} ${orders.length === 1 ? uiText("Auftrag") : uiText("Auftr\u00E4ge")}`;
    $('#order-results').innerHTML = orders.length ? ui `<div class="table-wrap"><table><thead><tr><th>AUFTRAG / WARE</th><th>PARTNERCLAN</th><th>ÜBERGABE / MARKT</th><th>STATUS</th><th>BEARBEITER</th><th>Details</th></tr></thead><tbody>${orders.map(o => ui `<tr class="order-row" data-order="${o.id}" tabindex="0" aria-label="${code(o)} öffnen"><td><span class="order-id">${code(o)}</span><strong class="good">${itemThumb(o.lines[0].item)}${num(o.lines[0].quantity)} × ${esc(item(o.lines[0].item)?.name || o.lines[0].item)}</strong><small>${o.lines.length > 1 ? ui `+ ${o.lines.length - 1} weitere Positionen · ` : ''}${date(o.created_at)}</small></td><td><strong>${esc(o.clan_name)}</strong><small>${esc(o.buyer_name)}</small></td><td><strong>${o.mode === 'pickup' ? uiText("\u2199 Selbstabholung") : o.mode === 'market_sale' ? uiText("\u2197 Marktverkauf") : uiText("\u2192 Lieferung")}</strong><small>${esc(o.market)}</small></td><td>${badge(o)}${o.discord_error ? uiText("<small class=\"sync-error\">Discord-\u00DCbertragung ausstehend</small>") : ''}</td><td>${esc(o.assignee_name || uiText("Noch offen"))}</td><td>↗</td></tr>`).join('')}</tbody></table></div><div class="table-bottom"><span>${orders.length} Aufträge im aktuellen Filter</span><span>Aktualisiert sich automatisch · Auftragsdetails per Klick</span></div>` : ui `<div class="empty"><div class="empty-icon">▱</div><h2>${state.orders.length ? uiText("Hier ist alles erledigt.") : uiText("Bereit f\u00FCr euren ersten Auftrag.")}</h2><p>${state.orders.length ? uiText("F\u00FCr diesen Filter wurden keine passenden Auftr\u00E4ge gefunden.") : uiText("Von Brot bis Frachtschiff: Erstelle deine erste Anfrage auf dieser Website.")}</p><button class="primary" data-action="new-order">＋ Auftrag anlegen</button>${!state.orders.length ? uiText("<div class=\"empty-steps\"><span><b>01</b> Partner freischalten</span><span><b>02</b> Bestellung aufnehmen</span><span><b>03</b> Gemeinsam liefern</span></div>") : ''}</div>`;
}
function renderCatalog() { const categories = [...new Set(localCatalog().map(i => i.category))]; $('#main').innerHTML = head(uiText("WARENKUNDE & HANDWERK"), uiText("Handwerk f\u00FCr euren Feldzug."), ui `${localCatalog().length} Artikel aus dem Wiki. ${state.recipes.length} hinterlegte Rezeptvarianten.`) + ui `<p class="info-line">Manuell zusammengestellter Startkatalog · Quellenstand 04.11.2026 · Deutsche Namen sind Arbeitshilfen; daneben steht immer der englische Spielname. Der Katalog ist kein vollständiger Wiki-Export. <a target="_blank" rel="noreferrer" href="https://anvilempires.wiki.gg">Warenbilder aus dem offiziellen Anvil Empires Wiki ↗</a></p><div class="catalog-tools"><input type="search" id="catalog-search" class="search" aria-label="Katalog durchsuchen" placeholder="Brot, Eisenerz, Longbow Arrows …" value="${esc(catSearch)}"><select id="category" aria-label="Kategorie"><option value="">Alle Kategorien</option>${categories.map(c => ui `<option${category === c ? ' selected' : ''} value="${esc(c)}">${esc(t(c))}</option>`).join('')}</select></div><div id="catalog-count" class="count-label"></div><div id="catalog-results" class="catalog-grid"></div>`; renderCatalogResults(); }
function renderCatalogResults() { const items = localCatalog().filter(i => (!category || i.category === category) && ui `${i.name} ${i.id}`.toLocaleLowerCase('de').includes(catSearch.toLocaleLowerCase('de'))); $('#catalog-count').textContent = ui `${num(items.length)} ${quantityLabel(items.length, uiText("Artikel"), 'item', 'items')}`; $('#catalog-results').innerHTML = items.length ? items.map(i => ui `<button class="item-card" data-item="${esc(i.id)}">${itemSymbol(i)}<span class="category-label">${esc(t(i.category))}</span><h2>${esc(i.name)}</h2><p>${esc(i.id)}</p>${state.recipes.some(r => r.item === i.id) ? uiText("<span class=\"recipe-state\">\u25C8 Rezept ansehen \u2197</span>") : ui `<span class="recipe-state missing">${['Horse', 'Donkey'].includes(i.id) ? uiText("Z\u00E4hmung / Zucht") : uiText("Rezept noch nicht hinterlegt")} ↗</span>`}</button>`).join('') : uiText("<p>Keine Artikel gefunden.</p>"); }
function renderClans() { $('#main').innerHTML = head(uiText("VERB\u00DCNDETE & FREIGABEN"), uiText("Euer Bund. Eure Verb\u00FCndeten."), uiText("Mitgliedsrollen und freigegebene Clanrollen erlauben Anfragen auf der Website."), ui `<button class="primary" data-action="new-clan">＋ Partnerclan hinzufügen</button>`) + ui `<p class="info-line">Jeder Partnerclan erhält eine eigene Discord-Rolle. Weise diese Rolle den Mitgliedern auf deinem Server zu. Clanrollen erlauben nur Anfragen; zum Übernehmen in Discord ist die Mitgliedsrolle erforderlich.</p><div class="clan-grid">${state.clans.map(c => ui `<article class="clan-card"><div class="clan-card-head"><span class="avatar">${esc(c.name[0])}</span><div><h2>${esc(c.name)}</h2><span class="tag ${c.active ? '' : 'inactive'}">${c.id === 1 ? uiText("Eigener Clan") : c.active ? uiText("Freigeschaltet") : uiText("Gesperrt")}</span></div></div><p>${c.id === 1 ? uiText("Interne Bestellungen der Kontorleitung und eurer Mitarbeiter.") : uiText("Bestellberechtigung \u00FCber die zugeordnete Discord-Rolle.")}</p><div class="role">${esc(c.role_id || uiText("Intern \u00B7 keine Partnerrolle erforderlich"))}</div><div class="clan-card-bottom"><small>${state.orders.filter(o => o.clan_id === c.id).length} Aufträge gesamt</small><button data-edit-clan="${c.id}">Bearbeiten ↗</button></div></article>`).join('')}</div>`; }
function renderSettings() {
    const s = state.settings, d = state.discord;
    $('#main').innerHTML = head(uiText("DISCORD & EINRICHTUNG"), uiText("Dein Discord. Eure Tickets."), uiText("Server und Kanal kommen aus der Umgebung. Hier siehst du Einladung und Verbindung.")) + ui `<div class="settings-grid"><div>
 <section class="panel"><div class="eyebrow">01 · UMGEBUNG</div><h2>Server & Auftragskanal</h2>
 <p>Setze <code>DISCORD_GUILD_ID</code> und <code>DISCORD_CHANNEL_ID</code> in der Web-Umgebung. <code>DISCORD_BOT_TOKEN</code> gehört in die Bot-Umgebung.</p>
 <dl><dt>Discord-Server-ID</dt><dd><code id="configured-guild">${esc(s.guildId || '—')}</code></dd><dt>Discord-Forum- oder Textkanal-ID</dt><dd><code id="configured-channel">${esc(s.channelId || '—')}</code></dd></dl>
 ${!s.channelId ? uiText("<p class=\"info-line\">DISCORD_CHANNEL_ID fehlt. Trage die ID des Auftragsforums in der Web-Umgebung ein.</p>") : !s.channelManaged ? uiText("<p class=\"info-line\">Der bisher gespeicherte Kanal bleibt aktiv. Setze DISCORD_CHANNEL_ID, um ihn \u00FCber die Umgebung zu verwalten.</p>") : ''}
 <p>Nach Änderungen an der Umgebung die Dienste mit Compose neu erstellen:</p><p><code>docker compose --profile bot up -d --no-build --wait</code></p>
 <form id="settings-form"><label>Name des Kontors<input name="name" value="${esc(s.name)}" required maxlength="60"></label><div class="form-actions"><button type="submit">Name speichern</button></div></form>
 </section>
 <section class="panel"><div class="eyebrow">02 · BOT EINLADEN</div><h2>Einladung & Verbindung</h2>
 <p>Der Bot prüft seinen Token beim Start. Nach erfolgreicher Prüfung erscheint die Einladung hier und im Bot-Protokoll, auch wenn der Bot noch keinen Serverzugriff hat.</p>
 <a id="bot-invite" class="export-link${d.inviteUrl ? '' : ' hidden'}" href="${esc(d.inviteUrl || '#')}" target="_blank" rel="noreferrer">Bot zu meinem Discord-Server hinzufügen ↗</a>
 <p id="bot-validation" class="info-line">${d.configured ? uiText("Bot-Token gepr\u00FCft.") : uiText("Starte den Bot-Dienst, um den Token zu pr\u00FCfen und die Einladung zu erstellen.")}</p>
 <p><code>docker compose logs bot</code></p><p>Einladung auf Discord bestätigen. Fehlenden Zugriff prüft der Bot automatisch erneut. Es sind keine Administratorrechte erforderlich.</p>
 <div id="web-bot-status" class="info-line">${esc(t(d.state))}${d.user ? ' · ' + esc(d.user) : ''}</div><p id="web-bot-error" class="error">${esc(d.error || '')}</p>
 <button class="primary" data-action="test-order"${d.live && d.state === 'verbunden' ? '' : ' disabled'}>Testauftrag in Discord senden →</button>
 </section>
 <section class="panel"><h2>Forum vorbereiten</h2>
 <p>Lege diese Tags genau einmal an: <code>Noch nicht erledigt</code>, <code>Erledigt</code>, <code>Brauche Hilfe</code>. Optional: <code>In Bearbeitung</code> und <code>Storniert</code>. Die deutschen Tagnamen gelten auch bei englischer Oberfläche.</p>
 <p>Wenn das Forum Tags verlangt, lege auch Storniert an. Der Bot erkennt die Tag-IDs automatisch über die Namen.</p>
 <p>Besteller und freigegebene Clanmitglieder benötigen im Forum Leserechte und die Berechtigung, in Threads zu schreiben. Forum-Tickets sind für alle mit Forumzugriff sichtbar. Für Hilfe-Benachrichtigungen muss die Kontorrolle erwähnbar sein.</p>
 <p class="info-line">Bot-Rechte: Kanal ansehen, Nachrichten senden, Links einbetten, Nachrichtenverlauf anzeigen, Nachrichten in Threads senden und Threads verwalten. Keine Administratorrechte oder privilegierten Intents erforderlich.</p>
 <p>Erstelle eine Anfrage auf der Website und teste Übernehmen, Hilfe anfordern, Hilfe auflösen und Abschluss.</p>
 </section>
 <details class="panel"><summary>Alternative: persönliches Bot-Paket</summary>
 <p>Für einen separat gestarteten Bot kannst du weiterhin einen Token prüfen und ein persönliches Paket herunterladen. Bei Docker ist dieser Schritt nicht nötig.</p>
 <form id="bot-prepare-form"><label>Discord-Bot-Token<input name="token" type="password" autocomplete="off" required placeholder="Token direkt aus dem Developer Portal"><small>Der Token wird verschlüsselt gespeichert und erscheint nicht im Export.</small></label><div class="form-actions"><button class="primary" type="submit">Bot prüfen & Einladung erstellen →</button></div></form>
 <a id="package-bot-invite" class="export-link hidden" href="#" target="_blank" rel="noreferrer">Bot zu meinem Discord-Server hinzufügen ↗</a>
 <a class="export-link" href="/api/bot/download" download>Persönliches Discord-Bot-Paket herunterladen ↓</a>
 <p class="supply-note">Das persönliche Paket enthält Zugangsdaten. Bewahre es bei dir auf. Das Bot-Fenster bleibt für Discord offen; deine Website ist unabhängig davon online.</p>
 </details>
 </div><aside><section class="panel"><h2>Rollen & Zugriff</h2>
 <p class="info-line">Kontor-Rollen verwalten die Website. Mitgliedsrollen dürfen Anfragen erstellen und in Discord übernehmen. Freigegebene Clanrollen erlauben nur Anfragen. Kontor- und Mitgliedsrollen werden in der Serverumgebung konfiguriert.</p>
 <p>Neue Anfragen erscheinen im Forum als eigener Post mit Besteller-Erwähnung und Schaltflächen. Bestehende Textkanal-Nachrichten bleiben im bisherigen Kanal. Änderungen und Hilferufe werden zwischen Website und Discord synchronisiert.</p>
 </section><section class="panel"><h2>Aufträge & Sicherung</h2>
 <p>Mitglieder übernehmen Anfragen in Discord und markieren sie nach der Erledigung als fertig. Nur der Bearbeiter oder die Kontorleitung kann abschließen. Besteller und Mitglieder können Hilfe anfordern; Bearbeiter und Kontorleitung lösen Hilferufe auf.</p>
 <a class="export-link" href="/api/export" download>Aufträge und Clans exportieren ↓</a><p class="supply-note">Der Export enthält keine Bot-Token und keine Zugangsdaten.</p>
 </section></aside></div>`;
}
const PLANNER_STORAGE = 'anvil-kontor-planner-v1';
function plannerState(value) {
    if (!value || !Array.isArray(value.list))
        return null;
    const strings = v => Array.isArray(v) ? [...new Set(v.filter(x => typeof x === 'string' && x.length <= 160))].slice(0, 2000) : [];
    const choices = Object.fromEntries(Object.entries(value.choice || {}).filter(([key, v]) => key.length <= 160 && typeof v === 'string' && v.length <= 180).slice(0, 2000));
    return { list: value.list.filter(e => e && ['s', 'i'].includes(e.t) && typeof e.id === 'string' && e.id.length <= 160 && Number.isFinite(e.q) && e.q >= 1 && e.q <= 1000000).slice(0, 500).map(e => ({ t: e.t, id: e.id, q: Math.round(e.q), lvl: Math.max(0, Math.min(32, Math.round(e.lvl || 0))) })), choice: choices, raw: strings(value.raw), done: strings(value.done), doneSteps: strings(value.doneSteps), example: !!value.example, opts: { round: value.opts?.round !== false, crates: !!value.opts?.crates, view: ['graph', 'all', 'list'].includes(value.opts?.view) ? value.opts.view : 'graph', allBuild: typeof value.opts?.allBuild === 'string' ? value.opts.allBuild.slice(0, 160) : '' } };
}
function renderPlanner() {
    $('#main').innerHTML = head(uiText("HANDWERK & BAUPLANUNG"), uiText("Crafting-Aufwand im Blick."), uiText("Plane Geb\u00E4ude und Gegenst\u00E4nde bis zum Rohstoff \u2013 mit Rezeptvarianten, Herstellschritten und Zeitbedarf.")) + ui `<div class="planner-notes"><p>Dein Bauplaner mit 192 Materialien und Gegenständen, 164 Rezepten und 335 Bauplätzen. Datenstand der eingebundenen Datei: 02.11.2026.</p><p>Die geschätzte Zeit summiert die hinterlegten Herstellzeiten. Sammeln, Transport, Wartezeiten und parallele Produktion werden nicht eingerechnet.</p><small>Deine Planung und abgehakten Schritte werden in diesem Browser gespeichert. Die Beispielliste kannst du jederzeit leeren oder neu laden.</small><small>Gebäudebilder: <a href="https://anvilempires.wiki.gg/wiki/Structures" target="_blank" rel="noopener noreferrer">Anvil Empires Wiki</a>. Die Rechte an den Spielgrafiken liegen bei den jeweiligen Inhabern.</small></div><iframe id="planner-frame" class="planner-frame" src="/planner/index.html?lang=${language}&v=${APP_RELEASE.buildId}" title="Crafting- und Bauplaner" sandbox="allow-scripts allow-downloads" allow="clipboard-write" loading="eager"></iframe>`;
}
window.addEventListener('message', event => {
    const frame = $('#planner-frame');
    if (!frame || event.source !== frame.contentWindow || !event.data || typeof event.data !== 'object')
        return;
    if (event.data.type === 'kontor-planner-ready') {
        let saved = null;
        try {
            saved = plannerState(JSON.parse(localStorage.getItem(PLANNER_STORAGE) || 'null'));
        }
        catch { }
        frame.contentWindow.postMessage({ type: 'kontor-planner-init', state: saved }, '*');
    }
    else if (event.data.type === 'kontor-planner-save') {
        const saved = plannerState(event.data.state);
        if (!saved)
            return;
        const serialized = JSON.stringify(saved);
        if (serialized.length > 1000000)
            return;
        try {
            localStorage.setItem(PLANNER_STORAGE, serialized);
        }
        catch { }
    }
    else if (event.data.type === 'kontor-planner-height') {
        const height = Number(event.data.height);
        if (Number.isFinite(height) && height > 0)
            frame.style.height = Math.min(2400, Math.max(820, Math.ceil(height))) + 'px';
    }
    else if (event.data.type === 'kontor-planner-copy' && typeof event.data.text === 'string' && event.data.text.length <= 200000) {
        const respond = ok => frame.contentWindow?.postMessage({ type: 'kontor-planner-copy-result', ok }, '*');
        Promise.resolve().then(async () => { if (!navigator.clipboard?.writeText)
            throw Error('Clipboard unavailable'); await navigator.clipboard.writeText(event.data.text); respond(true); }).catch(() => {
            const field = document.createElement('textarea');
            field.value = event.data.text;
            field.style.position = 'fixed';
            field.style.opacity = '0';
            document.body.appendChild(field);
            field.select();
            let copied = false;
            try {
                copied = document.execCommand('copy');
            }
            catch { }
            field.remove();
            respond(copied);
        });
    }
});
const MAP_STORAGE = 'anvil-kontor-map-v1';
// The map frame reports its filter state as a URL hash; only plain form-encoded text is accepted.
const mapHashValid = value => typeof value === 'string' && value.length <= 2000 && /^[A-Za-z0-9=&._%+*\-]*$/.test(value);
function mapUrl() { let hash = ''; try {
    const saved = localStorage.getItem(MAP_STORAGE) || '';
    if (mapHashValid(saved))
        hash = saved;
}
catch { } return ui `/map/index.html?lang=${language}&v=${APP_RELEASE.buildId}` + (hash ? '#' + hash : ''); }
function renderMap() {
    const url = mapUrl();
    $('#main').innerHTML = head(uiText("KARTE & RESSOURCEN"), uiText("Wo liegt was?"), uiText("St\u00E4dte, Banditenlager, Werften, Spawnpunkte, Wald und Gebiete beider Welten auf der Spielkarte.")) + ui `<div class="planner-notes map-notes"><p>Positionen aus dem Playtest-Client vom 02.11.2026: Weltdaten, Kartendefinition und Kartentexturen des Spiels.</p><p>Erzminen, Erzvorkommen an der Oberfläche und Höhleneingänge stehen nicht in den Spieldaten. Der Server erzeugt sie zur Laufzeit; Minen gibt es in den Höhlen.</p><small>Filter und Kartenauswahl werden in diesem Browser gespeichert. <a id="map-open" href="${url}" target="_blank" rel="noopener">Karte im eigenen Tab öffnen ↗</a></small></div><iframe id="map-frame" class="map-frame" src="${url}" title="Interaktive Weltkarte" sandbox="allow-scripts" loading="eager"></iframe>`;
}
window.addEventListener('message', event => {
    const frame = $('#map-frame');
    if (!frame || event.source !== frame.contentWindow || event.data?.type !== 'kontor-map-state' || !mapHashValid(event.data.hash))
        return;
    try {
        localStorage.setItem(MAP_STORAGE, event.data.hash);
    }
    catch { }
    const link = $('#map-open');
    if (link)
        link.href = ui `/map/index.html?lang=${language}&v=${APP_RELEASE.buildId}#${event.data.hash}`;
});
function renderPrices() { showPrices(document.getElementById("main"), language); }
let access = { authenticated: false, admin: false, requester: false };
function showAccessDenied() {
    if (!access.authenticated || access.requester)
        return;
    // Restore keyboard focus to a useful visitor control when the dialog closes.
    ($('#main [data-action="logout"]') || $('#main')).focus({ preventScroll: true });
    modal(uiText("Discord-Zugriff nicht freigegeben"), ui `<div class="modal-body" id="access-denied-message"><p>Du bist bei Discord angemeldet, aber dein Konto ist noch nicht für Anfragen freigegeben.</p><p>Dafür musst du Mitglied unseres Community-Servers sein und die Mitgliedsrolle oder eine freigegebene Clanrolle besitzen. Bitte die Serververwaltung, deine Mitgliedschaft und Rolle zu prüfen.</p><p>Waren, Rezepte und Crafting-Planer kannst du weiterhin ohne Anmeldung nutzen.</p></div>`, ui `<button type="button" data-action="logout">Abmelden</button><button type="button" class="primary" data-action="close">Als Besucher fortfahren</button>`);
    $('#modal').setAttribute('aria-describedby', 'access-denied-message');
    $('#modal').addEventListener('close', () => $('#modal').removeAttribute('aria-describedby'), { once: true });
}
function updateAccessChrome() {
    pageNames.orders = access.admin ? uiText("Auftragsbuch") : access.requester ? uiText("Meine Anfragen") : uiText("Anfragen");
    $('#orders-label').textContent = t(pageNames.orders);
    for (const button of $$('[data-page="clans"],[data-page="settings"]'))
        button.classList.toggle('hidden', !access.admin);
    $('#nav-count').classList.toggle('hidden', !access.requester);
    const profile = $('.profile');
    profile.dataset.action = access.admin || access.authenticated ? 'logout' : 'login';
    profile.innerHTML = access.admin
        ? ui `<span class="avatar">K</span><span>${t('Kontorleitung')}<small>${t('Verwaltung · Abmelden ↗')}</small></span>` : access.requester ? ui `<span class="avatar">⚒</span><span>${t('Meine Anfragen')}<small>${t('Abmelden')}</small></span>` : ui `<span class="avatar">⚒</span><span>${t('Besucherzugang')}<small>${t(access.authenticated ? uiText("Konto wechseln \u2197") : uiText("Mit Discord anmelden \u2197"))}</small></span>`;
    $('.local-label').textContent = t(access.admin ? uiText("Gemeinsames Auftragsbuch \u00B7 Verwaltung gesch\u00FCtzt") : uiText("Waren & Planer \u00B7 ohne Anmeldung"));
    if (!access.admin) {
        $('#side-status').textContent = t('Anfragen auf der Website');
        $('#side-dot').className = 'dot green';
    }
}
function renderVisitor() {
    $('#main').innerHTML = head(uiText("DIE PAGANS \u00B7 ANVIL EMPIRES"), uiText("Willkommen im Kontor der Heiden."), uiText("Plane eure Ausr\u00FCstung und finde die passenden Rezepte."), ui `<button class="primary" data-page="planner">${t('Crafting-Planer öffnen')} →</button><button data-page="catalog">${t('Waren & Rezepte')} ↗</button>`) + ui `<div class="settings-grid"><section class="panel"><div class="eyebrow">FÜR EUREN CLAN & VERBÜNDETE</div><h2>So bestellst du bei den Pagans.</h2><p>Melde dich mit Discord an. Mit der Mitgliedsrolle oder einer freigegebenen Clanrolle kannst du hier Anfragen stellen.</p><ol class="guide"><li><strong>Clan freischalten lassen.</strong> Die Kontorleitung schaltet Mitgliedsrollen und Clanrollen für Anfragen frei.</li><li><strong>Bestellung aufgeben.</strong> Öffne „Meine Anfragen“ auf dieser Website und gib Ware, Menge und Zielmarkt an.</li><li><strong>Übergabe wählen.</strong> Selbstabholung, Lieferung oder Transport zum Markt mit anschließendem Verkauf.</li></ol><p>Der Bot veröffentlicht deine Anfrage in Discord. Mitglieder übernehmen sie per Schaltfläche und melden sie nach der Erledigung fertig.</p></section><aside class="panel"><div class="eyebrow">HANDWERK VORAUSPLANEN</div><h2>Was kostet euer nächster Feldzug?</h2><p>Der Crafting-Planer berechnet Rohstoffe, Herstellungsschritte und Zeiten. Du kannst ihn ohne Anmeldung verwenden.</p><p>Dein Plan wird nur in diesem Browser gespeichert.</p><button data-page="planner">Crafting-Planer öffnen →</button><div class="divider"></div><p>Melde dich an, um deine Anfragen zu erstellen und ihren Status zu verfolgen.</p><button data-action="${access.authenticated ? 'logout' : 'login'}">${t(access.authenticated ? uiText("Konto wechseln \u2197") : uiText("Mit Discord anmelden \u2197"))}</button></aside></div>`;
}
function visitorOrder() {
    modal(uiText("Anfragen auf der Website"), ui `<div class="modal-body"><p>Melde dich mit Discord an. Mit der Mitgliedsrolle oder einer freigegebenen Clanrolle kannst du hier Anfragen stellen.</p><p>Öffne „Meine Anfragen“ auf dieser Website und gib Ware, Menge und Zielmarkt an.</p><p>Die Mitgliedsrolle oder eine freigegebene Clanrolle erlaubt Anfragen. Zum Übernehmen in Discord ist die Mitgliedsrolle erforderlich.</p></div>`, ui `<button data-action="close">Schließen</button>${!access.authenticated ? uiText("<button class=\"primary\" data-action=\"login\">Mit Discord anmelden</button>") : ''}`);
}
function renderRequests() {
    $('#main').innerHTML = head(uiText("DEIN KONTO"), uiText("Meine Anfragen"), uiText("Erstelle eine Anfrage und verfolge ihren Status. Mitglieder \u00FCbernehmen die Bearbeitung in Discord."), ui `<button class="primary" data-action="new-order">＋ Anfrage erstellen</button>`) + ui `<p class="info-line">Hier siehst du nur deine eigenen Anfragen. Die benötigten Artikel erscheinen als Nachricht im Discord-Auftragskanal.</p><div class="toolbar"><div class="tabs"><button class="tab ${filter === 'active' ? 'active' : ''}" data-filter="active">Aktive Anfragen</button><button class="tab ${filter === 'archive' ? 'active' : ''}" data-filter="archive">Archiv</button></div><input class="search" id="order-search" type="search" aria-label="Aufträge suchen" placeholder="Auftrag, Clan oder Markt suchen …" value="${esc(search)}"></div><section class="board"><div class="board-heading"><h2>Deine Versorgung</h2><small id="result-count"></small></div><div id="order-results"></div></section>`;
    renderOrderResults();
}
const ITEM_MEDIA = { "images": { "Animal Bones": "IconAnimalBoneSmall.png", "Animal Fat": "IconAnimalFat.png", "Barrel": "IconBarrel.png", "Basic Saddle": "SaddleHorseDefault.png", "Battering Ram": "BatteringRamIcon.png", "Berries": "ResourceBerries.png", "Boar Meat": "IconResourceMeatBoar.png", "Boiled Cabbage": "IconCabbagePreserves.png", "Boiled Eggs": "IconBoiledEggs.png", "Branches": "IconResourceBranches.png", "Briar Spruce Log": "IconResourceWood02.png", "Bronze Armour Plating": "IconArmourPlatingBronze.png", "Bronze Ingot": "IconProcessedBronze.png", "Bronze Short Sword": "IconSwordBronze.png", "Bronze Spear": "IconSpearBronze.png", "Bronze Sword Blade": "IconBladeSwordBronze.png", "Bronze Tip Blade": "IconBladeTipBronze.png", "Cabbage": "IconCabbage.png", "Cabbage Seed": "IconCabbageSeeds.png", "Caravan": "CaravanIcon.png", "Cargo Ship": "BoatMediumIcon.png", "Cassiterite Fragments": "IconResourceCassiterite.png", "Cassiterite Ore": "IconResourceCassiterite.png", "Catapult": "CatapultIcon.png", "Catapult Boulder": "IconCatapultProjectile.png", "Chicken Egg": "IconEggs.png", "Coal": "IconResourceCoal.png", "Common Bottoms": "IconDefaultClothingLeg001_P.png", "Common Garment": "IconDefaultClothingBody001_P.png", "Common Meat": "IconResourceMeatSmall.png", "Copper Nails": "IconProcessedNailsCopper.png", "Crude Chest Armour": "IconAuxiliaryArmourBody001_P_M.png", "Crude Helmet": "IconAuxiliaryArmourHead001_P.png", "Crude Leg Armour": "IconAuxiliaryArmourLegs001_P_M.png", "Crude Short Sword": "IconSword100.png", "Crude Shortbow": "IconBow100.png", "Crude Shortbow Arrows": "IconShortbowArrow100.png", "Dead Wood Log": "IconResourceWoodHard.png", "Dead Wood Planks": "IconProcessedWoodHard.png", "Deer Meat": "IconResourceMeat.png", "Donkey": "IconDonkey.png", "Egg Tarte": "IconQuiche.png", "Equine Feed": "IconAnimalFeedCabbage.png", "Feathers": "IconFeathers.png", "Fibre": "IconFibre.png", "Flax": "IconResourceFlax.png", "Flint": "IconResourceFlint.png", "Flour": "IconWheatFlour.png", "Hand Cart": "CartIcon.png", "Heavy Battering Ram": "HeavyBatteringRamIcon.png", "Heavy Chest Armour": "IconHeavyArmourBody001_P.png", "Heavy Helmet": "IconHeavyArmourHelmet001_P.png", "Heavy Leg Armour": "IconHeavyArmourLeg001_P.png", "Horse": "HorseIcon.png", "Iron Armour Plating": "ArmourPlatingIron.png", "Iron Axe Blade": "IconBladeAxe.png", "Iron Ingot": "Ingot.png", "Iron Longsword": "IconLongSword300.png", "Iron Mace": "IconMace.png", "Iron Ore Fragment": "IconResourceIronFragments.png", "Iron Shield": "IconShield300.png", "Iron Short Sword": "IconSword.png", "Iron Spear": "IconSpear.png", "Iron Sword Blade": "IconBladeSword.png", "Iron Tool Blade": "IconBladeTool.png", "Iron Weapon Tip": "IconBladeTip.png", "Iron ore": "ResourceIron.png", "Javelin": "IconJavelin.png", "Lead Fragments": "IconResourceLeadFragments.png", "Lead Ingot": "IconProcessedLead.png", "Light Bottoms": "IconClothingLeg001_P_M.png", "Light Chest Armour": "IconLightArmourBody001_P_M.png", "Light Garment": "IconClothingBody001_P_M.png", "Light Helmet": "IconLightArmourHead001_P.png", "Light Leg Armour": "IconLightArmourLegs001_P_M.png", "Light Targe": "IconShieldSmall.png", "Linen": "IconLinen.png", "Long Bow": "IconLongBow.png", "Longbow Arrows": "IconLongbowArrow300.png", "Lost Bread": "IconFrenchToast.png", "Makeshift Battering Ram": "LightBatteringRamIcon.png", "Malachite Fragments": "IconResourceMalachiteFragments.png", "Malachite Ore": "IconResourceMalachite.png", "Mill Harness": "SaddleDonkeyMill.png", "Mireland Beech Log": "IconResourceWood01.png", "Mortar": "IconMortar.png", "North Astrian Pine Log": "IconResourceWood03.png", "Oil Flask": "IconOilFlask.png", "Pack Saddle": "SaddleDonkeyLiquid.png", "Pemmikan": "IconFoodRation.png", "Pulverized Coal": "IconResourceCoalFragments.png", "Rare Metals": "IconResourceRareMetal.png", "Reinforced Chest Armour": "IconMediumArmourBody001_P.png", "Reinforced Helmet": "IconMediumArmourHelmet001_P.png", "Reinforced Leg Armour": "IconMediumArmourLeg001_P.png", "Reinforced Wood Planks": "WoodReinforcedIcon.png", "Resource Wagon": "WagonIcon.png", "Roasted Hog’s Leg": "CuredMeatBoar.png", "Rope": "IconRope.png", "Rosin": "IconProcessedResin.png", "Scorpion": "IconScorpion.png", "Scorpion Arrows": "IconScorpionArrow.png", "Short Bow": "IconBow.png", "Shortbow Arrows": "IconShortbowArrow300.png", "Siege Ladder": "IconSiegeLadder.png", "Siege Tower": "SiegeTowerIcon.png", "Silver": "Gold.png", "Sinew Bow String": "IconBowString.png", "Small Boat": "BoatSmallIcon.png", "Small Roasted Game": "IconMeatRationCooked.png", "Steel Ingot": "IconProcessedSteel.png", "Stone Bricks": "Bricks.png", "Strong Fibre": "IconResourceFibreHeavy.png", "Strong Sinew": "IconResourceSinew.png", "Thick Leather": "IconProcessedThickLeather.png", "Thick Pelt": "IconResourceThickLeather.png", "Thin Leather": "IconLeatherCured.png", "Thin Pelt": "ResourceLeather.png", "Tin Ingot": "IconProcessedTin.png", "Trencher Bread": "IconCookedBread.png", "Water Bucket": "Water.png", "Water Pie": "IconSmallMeatPie.png", "Wheat Sheaf": "Wheat.png", "Wood Blank": "IconWoodBlank.png", "Wood Planks": "Planks.png" }, "models": { "Battering Ram": "BatteringRam", "Caravan": "Caravan", "Cargo Ship": "MediumBoat", "Catapult": "Catapult", "Hand Cart": "Handcart", "Heavy Battering Ram": "HeavyBatteringRam", "Makeshift Battering Ram": "LightBatteringRam", "Resource Wagon": "Cart", "Scorpion": "Scorpion", "Siege Ladder": "LadderVehicle", "Siege Tower": "SiegeTower", "Small Boat": "BoatSmall" } };
// Goods media in orders and the catalog: every catalog good shows its wiki icon; vehicles and siege engines
// that are planner building sites also get the optional 3D model (docs/item-images.md, docs/structure-models.md).
// ITEM_MEDIA ({images,models}) is generated from ui/item-media.json by prepare-source.mjs.
let itemModelIndex = null, itemViewer = null, itemHelpId = 0;
const itemImage = id => Object.hasOwn(ITEM_MEDIA.images, id) ? ITEM_MEDIA.images[id] : null;
const itemModelCode = id => Object.hasOwn(ITEM_MEDIA.models, id) ? ITEM_MEDIA.models[id] : null;
// Thumbnails are decorative: the good's name always stands next to them.
function itemThumb(id) { const file = itemImage(id); return file ? ui `<img class="item-thumb" src="/art/items/${esc(file)}" alt="" loading="lazy" decoding="async" width="64" height="64">` : ''; }
function itemSymbol(i) { return itemImage(i.id) ? ui `<span class="item-symbol item-pic">${itemThumb(i.id)}</span>` : ui `<span class="item-symbol">${symbols[i.category] || '◇'}</span>`; }
function itemImagePanel(id) { const file = itemImage(id); return file ? ui `<img class="imedia-img" src="/art/items/${esc(file)}" alt="${esc(item(id)?.name || id)}" decoding="async">` : ui `<p class="info-line">${t('Für diese Ware gibt es kein Wiki-Bild.')}</p>`; }
function itemMedia(id) {
    const code = itemModelCode(id);
    if (!itemImage(id) && !code)
        return '';
    if (!code)
        return ui `<div class="imedia"><div class="imedia-panel">${itemImagePanel(id)}</div></div>`;
    const tab = (value, label) => ui `<button type="button" role="tab" class="tab${value === 'img' ? ' active' : ''}" id="imedia-${value}" aria-controls="imedia-panel" aria-selected="${value === 'img'}" tabindex="${value === 'img' ? 0 : -1}" data-imedia="${value}">${label}</button>`;
    // Image/3D tabs stay hidden until the optional model manifest confirms a model for this good.
    return ui `<div class="imedia" data-media-item="${esc(id)}"><div class="tabs imedia-tabs" role="tablist" aria-label="${t('Darstellung')}" hidden>${tab('img', t('Bild'))}${tab('3d', t('3D-Modell'))}</div><div class="imedia-panel" id="imedia-panel">${itemImagePanel(id)}</div></div>`;
}
function structureModels() {
    itemModelIndex ??= fetch('/models/structures/index.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : { models: {} }).catch(() => ({ models: {} }));
    return itemModelIndex;
}
async function hydrateItemMedia() {
    const media = $('#modal .imedia[data-media-item]'), tabs = media?.querySelector('.imedia-tabs');
    if (!tabs)
        return;
    const index = await structureModels();
    if (!tabs.isConnected || !index.models?.[itemModelCode(media.dataset.mediaItem)])
        return;
    const panel = media.querySelector('.imedia-panel');
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', 'imedia-img');
    tabs.hidden = false;
}
function showItemMedia(media, value) {
    const panel = media.querySelector('.imedia-panel');
    for (const tab of media.querySelectorAll('[data-imedia]')) {
        const active = tab.dataset.imedia === value;
        tab.classList.toggle('active', active);
        tab.setAttribute('aria-selected', String(active));
        tab.tabIndex = active ? 0 : -1;
        if (active)
            panel.setAttribute('aria-labelledby', tab.id);
    }
    if (value === 'img') {
        panel.innerHTML = itemImagePanel(media.dataset.mediaItem);
        return;
    }
    panel.innerHTML = '<div class="imodel"></div>';
    mountItemModel(media);
}
async function mountItemModel(media, wanted) {
    const id = media.dataset.mediaItem, index = await structureModels(), tiers = index.models?.[itemModelCode(id)], box = media.querySelector('.imodel');
    if (!box?.isConnected)
        return;
    if (!tiers) {
        box.innerHTML = ui `<p class="info-line">${t('Für diese Ware gibt es kein 3D-Modell.')}</p>`;
        return;
    }
    const keys = Object.keys(tiers), key = keys.includes(wanted) ? wanted : keys[0];
    box.innerHTML = ui `<div class="imodel-bar">${keys.length > 1 ? keys.map(k => ui `<button type="button" class="tab${k === key ? ' active' : ''}" data-imodel-tier="${esc(k)}" aria-pressed="${k === key}">${k === 'base' ? t('Grundbau') : esc(k.toUpperCase())}</button>`).join('') : ''}<button type="button" class="link-button" data-imodel-reset>${t('Ansicht zurücksetzen')}</button><small class="imodel-status" role="status"></small></div><div class="imodel-view"></div><small id="item-model-help-${++itemHelpId}">${t('Ziehen dreht, Mausrad oder zwei Finger zoomen, Rechtsklick verschiebt. Tastatur: Pfeiltasten drehen, Umschalt + Pfeiltasten verschieben, + und − zoomen, Pos1 setzt die Ansicht zurück.')}</small>`;
    const status = box.querySelector('.imodel-status'), view = box.querySelector('.imodel-view'), help = view.nextElementSibling.id;
    try {
        status.textContent = t('3D-Modell wird geladen …');
        itemViewer ??= import('/model-viewer.js').then(module => module.createViewer());
        itemViewer.catch(() => { itemViewer = null; });
        const viewer = await itemViewer;
        if (!view.isConnected)
            return;
        viewer.attach(view, t('3D-Modell') + ': ' + (item(id)?.name || id), help);
        // A newer tier selection supersedes this load and updates its own status line.
        if (await viewer.show('/models/structures/' + tiers[key]) && status.isConnected)
            status.textContent = '';
    }
    catch {
        if (status.isConnected)
            status.textContent = t('3D-Modell konnte nicht geladen werden.');
    }
}
document.addEventListener('click', event => {
    const tab = event.target.closest?.('.imedia [data-imedia]');
    if (tab) {
        if (tab.getAttribute('aria-selected') !== 'true')
            showItemMedia(tab.closest('.imedia'), tab.dataset.imedia);
        return;
    }
    const tier = event.target.closest?.('.imedia [data-imodel-tier]');
    if (tier) {
        mountItemModel(tier.closest('.imedia'), tier.dataset.imodelTier);
        return;
    }
    if (event.target.closest?.('.imedia [data-imodel-reset]'))
        itemViewer?.then(viewer => viewer.reset(), () => { });
});
document.addEventListener('keydown', event => {
    const tab = event.target.closest?.('.imedia [role="tab"]');
    if (!tab || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key))
        return;
    event.preventDefault();
    const tabs = [...tab.parentElement.children], i = tabs.indexOf(tab);
    const next = event.key === 'Home' ? tabs[0] : event.key === 'End' ? tabs[tabs.length - 1] : tabs[(i + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
    next.focus();
    next.click();
});
// The order form shows the selected good's icon next to each position.
document.addEventListener('change', event => {
    if (!event.target.matches?.('.line-entry select[name="item"]'))
        return;
    const box = event.target.closest('.line-entry').querySelector('.line-thumb');
    if (box)
        box.innerHTML = itemThumb(event.target.value);
});
function modal(title, body, footer = '', eyebrow = uiText("VERSORGUNGSKONTOR")) { $('#modal-content').innerHTML = ui `<div class="modal-head"><div><div class="eyebrow">${esc(eyebrow)}</div><h2 id="modal-title">${esc(title)}</h2></div><button class="close" data-action="close" aria-label="Schließen">×</button></div>${body}${footer ? ui `<div class="modal-footer">${footer}</div>` : ''}`; if (!$('#modal').open)
    $('#modal').showModal(); }
function itemOptions(selected = 'Trencher Bread') { return [...new Set(localCatalog().map(i => i.category))].map(c => ui `<optgroup label="${esc(t(c))}">${localCatalog().filter(i => i.category === c).map(i => ui `<option value="${esc(i.id)}"${i.id === selected ? ' selected' : ''}>${esc(i.name)} · ${esc(i.id)}</option>`).join('')}</optgroup>`).join(''); }
function lineEntry(selected, quantity = 1) { return ui `<div class="line-entry"><label>Artikel<span class="line-pick"><span class="line-thumb">${itemThumb(selected ?? 'Trencher Bread')}</span><select name="item">${itemOptions(selected)}</select></span></label><label>Menge<input type="number" name="quantity" value="${quantity}" min="1" max="1000000" step="1" required></label><button type="button" data-action="remove-line" aria-label="Position entfernen">×</button></div>`; }
function newOrder(selected) { if (!access.requester) {
    visitorOrder();
    return;
} modal(uiText("Neuen Auftrag aufnehmen"), ui `<form id="order-form"><div class="modal-body"><div class="form-grid">${access.admin ? uiText("<label>Besteller<input name=\"buyer_name\" required maxlength=\"80\" placeholder=\"Spieler- oder Discordname\"></label>") : uiText("<p class=\"info-line\">Deine Anfrage wird unter deinem Discord-Konto gespeichert.</p>")}<label>Clan<select name="clan_id">${state.clans.filter(c => c.active).map(c => ui `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select></label></div><div class="divider"></div><div id="order-lines">${lineEntry(selected)}</div><button type="button" class="link-button" data-action="add-line">＋ Weitere Position</button><div class="divider"></div><div class="form-grid"><label class="full">Übergabe<select name="mode">${Object.entries(state.modes).map(([k, v]) => ui `<option value="${k}">${esc(t(v))}</option>`).join('')}</select></label><label>Markt / Treffpunkt<input name="market" required maxlength="120" placeholder="Name, Region oder Koordinaten"></label><label>Gesamtpreis / Verkaufserlös in Silber<input name="price" type="number" min="0" max="1000000000" step="1" placeholder="Nach Absprache"></label><label class="full">Hinweise<textarea name="notes" maxlength="1000" placeholder="Pagan-Ausrüstung, Qualität, Termin, Route oder Verkaufswünsche"></textarea></label></div><p class="supply-note">Mengen bitte in einzelnen Stücken angeben. Ein Marktverkauf wird erst nach dem tatsächlichen Verkauf im Spiel abgeschlossen.</p><p class="error" id="form-error" role="alert"></p></div><div class="modal-footer"><button type="button" data-action="close">Abbrechen</button><button class="primary" type="submit">Auftrag speichern →</button></div></form>`); }
function clanModal(id) { const c = id ? state.clans.find(c => c.id === id) : { name: '', role_id: '', active: 1 }; modal(id ? uiText("Clan bearbeiten") : uiText("Partnerclan freischalten"), ui `<form id="clan-form" data-id="${id || ''}"><div class="modal-body"><div class="form-grid"><label class="full">Clanname<input name="name" value="${esc(c.name)}" maxlength="60" required></label>${id !== 1 ? ui `<label class="full">Discord-Rollen-ID<input name="role_id" value="${esc(c.role_id)}" required pattern="[0-9]{17,20}" inputmode="numeric"><small>Discord → Servereinstellungen → Rollen → Rechtsklick auf die Partnerrolle → ID kopieren.</small></label>` : ''}<label class="checkbox full"><input name="active" type="checkbox"${c.active ? ' checked' : ''}> Bestellungen freischalten</label></div><p class="supply-note">Bei einer Sperre bleiben bestehende Aufträge erhalten. Neue Bestellungen dieses Clans werden abgelehnt.</p><p class="error" id="form-error" role="alert"></p></div><div class="modal-footer"><button type="button" data-action="close">Abbrechen</button><button type="submit" class="primary">Clan speichern</button></div></form>`); }
async function orderDetail(id) {
    const o = state.orders.find(o => o.id === id);
    if (!o)
        return;
    const next = { open: ['accept', uiText("Auftrag annehmen")], accepted: ['completed', uiText("Als erledigt markieren")], working: ['completed', uiText("Als erledigt markieren")], ready: ['completed', uiText("Als erledigt markieren")], transit: ['completed', uiText("Als erledigt markieren")] };
    const action = access.admin ? next[o.status] : null;
    modal(code(o), ui `<div class="modal-body">${badge(o)}<dl class="detail-grid"><div><dt>Partnerclan</dt><dd>${esc(o.clan_name)}</dd></div><div><dt>Besteller</dt><dd>${esc(o.buyer_name)}</dd></div><div><dt>Übergabe</dt><dd>${esc(t(state.modes[o.mode]))}</dd></div><div><dt>Markt / Treffpunkt</dt><dd>${esc(o.market)}</dd></div><div><dt>Bearbeiter</dt><dd>${esc(o.assignee_name || uiText("Noch offen"))}</dd></div><div><dt>${o.mode === 'market_sale' ? uiText("Gew\u00FCnschter Gesamterl\u00F6s") : uiText("Vereinbarter Gesamtpreis")}</dt><dd>${o.price == null ? uiText("Nach Absprache") : num(o.price) + uiText(" Silber")}</dd></div></dl><div class="detail-lines">${o.lines.map(l => ui `<div class="detail-line"><b>${num(l.quantity)} ×</b>${itemThumb(l.item)}<span>${esc(item(l.item)?.name || l.item)}<small>${esc(l.item)}</small></span></div>`).join('')}</div>${o.notes ? ui `<p class="info-line">Hinweise: ${esc(o.notes).replaceAll('\n', '<br>')}</p>` : ''}${o.discord_url ? ui `<p><a class="export-link" href="${esc(o.discord_url)}" target="_blank" rel="noreferrer">Discord-Ticket öffnen ↗</a></p>` : ''}${o.support?.active ? ui `<p class="info-line support-note"><strong>Hilfe angefordert</strong><br>${esc(o.support.by_name)} · ${esc(o.support.reason || uiText("Bitte im Ticket abstimmen."))}</p>` : ''}${o.discord_error ? ui `<p class="error">${esc(o.discord_error)} Der Auftrag bleibt gespeichert und wird erneut übertragen.</p>` : ''}<div id="material-plan" class="plan"><small>Materialbedarf wird berechnet …</small></div><div class="divider"></div><h3>Auftragsverlauf</h3><div class="timeline">${o.events.map(e => ui `<div>${esc(t(e.action))}<small>${esc(e.actor)} · ${date(e.created_at)}</small></div>`).join('')}</div></div>`, ui `${access.admin && !['completed', 'cancelled'].includes(o.status) ? ui `<button class="danger" data-transition="cancel" data-id="${o.id}">Stornieren</button>` : ''}${access.admin && o.support?.active ? ui `<button data-transition="help_clear" data-id="${o.id}">Hilferuf auflösen</button>` : ''}${access.admin && o.forum_ticket && !o.discord_channel_id && o.discord_error ? ui `<button data-action="retry-ticket" data-id="${o.id}">Ticket-Erstellung erneut freigeben</button>` : ''}<button data-action="close">Schließen</button>${action ? ui `<button class="primary" data-transition="${action[0]}" data-id="${o.id}">${action[1]}</button>` : ''}`, uiText("AUFTRAGSDETAILS"));
    try {
        const plan = await api(ui `/${access.admin ? 'orders' : 'requests'}/${id}/plan`);
        if (!$('#material-plan'))
            return;
        $('#material-plan').innerHTML = ui `<h3>Materialbedarf · vollständige hinterlegte Rezeptkette</h3><ul>${plan.materials.map(m => ui `<li><strong class="good">${itemThumb(m.item)}${num(m.quantity)} × ${esc(item(m.item)?.name || m.item)}</strong> <small>· ${esc(t(m.reason))}</small></li>`).join('')}</ul><details><summary>Produktionsschritte (${plan.steps.length})</summary><ul>${plan.steps.slice().reverse().map(s => ui `<li>${num(s.produced)} × ${esc(item(s.item)?.name || s.item)} · ${num(s.batches)} Durchgänge · ${esc(s.station)}</li>`).join('')}</ul></details><p class="info-line">${esc(t(plan.note))}</p>`;
    }
    catch (e) {
        if ($('#material-plan'))
            $('#material-plan').textContent = t(e.message);
    }
}
function itemDetail(id) { const i = item(id), r = state.recipes.find(r => r.item === id); modal(i.name, ui `<div class="modal-body"><p>${esc(i.id)} · ${esc(t(i.category))}</p>${itemMedia(id)}${r ? ui `<div class="notice"><div><strong>${num(r.output)} ${quantityLabel(r.output, uiText("St\u00FCck"), 'item', 'items')} ${t('pro Durchgang')}</strong><p>Herstellung: ${esc(r.station)} · Quellenstand ${esc(r.checked)}</p></div></div><div class="inline-form"><label for="recipe-quantity">Gewünschte Stückzahl</label><input type="number" id="recipe-quantity" min="1" max="1000000" step="1" value="1" data-recipe="${esc(id)}"></div><div id="recipe-ingredients"></div><p class="info-line">${esc(t(r.note))}</p><a target="_blank" rel="noreferrer" href="${esc(r.source)}">Rezeptquelle im offiziellen Wiki ↗</a>` : ui `<p>${['Horse', 'Donkey'].includes(id) ? uiText("Tiere werden gez\u00E4hmt oder gez\u00FCchtet. Pr\u00FCfe Futter, Aufzucht und Ausr\u00FCstung im Wiki.") : uiText("F\u00FCr diesen Artikel ist noch keine Rezeptvariante hinterlegt. Bestellungen sind trotzdem m\u00F6glich; im Materialplan bleibt er als Beschaffungsbedarf stehen.")}</p><a target="_blank" rel="noreferrer" href="${esc(i.source)}">Artikel im offiziellen Wiki prüfen ↗</a>`}</div>`, ui `<button data-action="close">Schließen</button><button class="primary" data-order-item="${esc(id)}">${t(access.requester ? uiText("Artikel bestellen") : uiText("Anfragen auf der Website"))} →</button>`, uiText("WAREN & REZEPTE")); hydrateItemMedia(); if (r)
    renderRecipe(r, 1); }
function renderRecipe(r, quantity) { const batches = Math.ceil(quantity / r.output); $('#recipe-ingredients').innerHTML = ui `<p class="info-line">${num(batches)} ${quantityLabel(batches, uiText("Durchg\u00E4nge"), 'batch', 'batches')} → ${num(batches * r.output)} ${quantityLabel(batches * r.output, uiText("St\u00FCck"), 'item', 'items')} (${num(batches * r.output - quantity)} ${quantityLabel(batches * r.output - quantity, uiText("St\u00FCck \u00DCberschuss"), 'extra item', 'extra items')})</p><div class="recipe-ingredients">${Object.entries(r.ingredients).map(([id, n]) => ui `<div><span class="good">${itemThumb(id)}${esc(item(id)?.name || id)}<small> · ${esc(id)}</small></span><b>${num(n * batches)} ×</b></div>`).join('')}</div>`; }
document.addEventListener('click', async (e) => {
    const el = e.target.closest('button,[data-order]');
    if (!el)
        return;
    try {
        if (el.dataset.page)
            navigate(el.dataset.page);
        if (el.dataset.filter) {
            filter = el.dataset.filter;
            page = 'orders';
            renderPage();
        }
        if (el.dataset.order)
            await orderDetail(Number(el.dataset.order));
        if (el.dataset.item)
            itemDetail(el.dataset.item);
        if (el.dataset.orderItem)
            newOrder(el.dataset.orderItem);
        if (el.dataset.editClan)
            clanModal(Number(el.dataset.editClan));
        if (el.dataset.transition) {
            if (el.dataset.transition === 'cancel' && !confirm(uiText("Diesen Auftrag wirklich stornieren?")))
                return;
            el.disabled = true;
            try {
                await api(ui `/orders/${el.dataset.id}/action`, 'POST', { action: el.dataset.transition });
                await refresh();
                await orderDetail(Number(el.dataset.id));
                toast(uiText("Auftrag aktualisiert."));
            }
            finally {
                el.disabled = false;
            }
        }
        switch (el.dataset.action) {
            case 'retry-ticket':
                if (!confirm(uiText("Pr\u00FCfe zuerst aktive und archivierte Forum-Posts. Nur fortfahren, wenn dieses Ticket dort nicht existiert. Erneute Erstellung freigeben?")))
                    break;
                el.disabled = true;
                await api(ui `/orders/${el.dataset.id}/retry-ticket`, 'POST', {});
                await refresh();
                await orderDetail(Number(el.dataset.id));
                toast(uiText("Ticket-Erstellung erneut freigegeben."));
                break;
            case 'login':
                await showLogin();
                break;
            case 'new-order':
                newOrder();
                break;
            case 'new-clan':
                clanModal();
                break;
            case 'close':
                $('#modal').close();
                break;
            case 'add-line':
                if ($$('.line-entry').length >= 20)
                    throw Error(uiText("H\u00F6chstens 20 Positionen pro Auftrag."));
                $('#order-lines').insertAdjacentHTML('beforeend', lineEntry());
                break;
            case 'remove-line':
                if ($$('.line-entry').length > 1)
                    el.closest('.line-entry').remove();
                break;
            case 'logout':
                await api('/auth/sign-out', 'POST', {});
                location.assign('/');
                break;
            case 'test-order':
                el.disabled = true;
                await api('/discord/test', 'POST');
                await refresh();
                toast(uiText("Testauftrag gespeichert. Er erscheint gleich im Discord-Testkanal."));
                break;
            case 'disconnect':
                await api('/discord/disconnect', 'POST');
                await refresh();
                toast(uiText("Discord-Bot getrennt."));
                break;
            case 'retry':
                el.disabled = true;
                await api('/discord/retry', 'POST');
                await refresh();
                toast('Übertragung geprüft.');
                break;
        }
    }
    catch (error) {
        toast(error.message, true);
        el.disabled = false;
    }
});
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-order]')) {
    e.preventDefault();
    e.target.click();
} });
document.addEventListener('input', e => { if (e.target.id === 'order-search') {
    search = e.target.value;
    renderOrderResults();
} if (e.target.id === 'catalog-search') {
    catSearch = e.target.value;
    renderCatalogResults();
} if (e.target.id === 'recipe-quantity') {
    const value = Number(e.target.value), r = state.recipes.find(r => r.item === e.target.dataset.recipe);
    if (Number.isSafeInteger(value) && value > 0 && value <= 1000000)
        renderRecipe(r, value);
} });
document.addEventListener('change', e => { if (e.target.id === 'category') {
    category = e.target.value;
    renderCatalogResults();
} });
document.addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target, data = Object.fromEntries(new FormData(form)), submit = form.querySelector('[type=submit]');
    if (!submit)
        return;
    submit.disabled = true;
    const errorBox = form.querySelector('.error');
    if (errorBox)
        errorBox.textContent = '';
    try {
        switch (form.id) {
            case 'login-form':
                await api('/login', 'POST', { password: $('#login-password').value });
                $('#login-password').value = '';
                page = pageNames[location.hash.slice(1)] ? location.hash.slice(1) : 'orders';
                await refresh();
                break;
            case 'order-form':
                data.clan_id = Number(data.clan_id);
                data.price = data.price === '' ? null : Number(data.price);
                data.lines = $$('.line-entry').map(row => ({ item: row.querySelector('[name=item]').value, quantity: Number(row.querySelector('[name=quantity]').value) }));
                await api(access.admin ? '/orders' : '/requests', 'POST', data);
                $('#modal').close();
                page = 'orders';
                filter = 'active';
                search = '';
                await refresh();
                toast(uiText("Auftrag gespeichert."));
                break;
            case 'clan-form':
                data.active = !!form.elements.active.checked;
                data.role_id = data.role_id || null;
                await api(form.dataset.id ? ui `/clans/${form.dataset.id}` : '/clans', form.dataset.id ? 'PUT' : 'POST', data);
                $('#modal').close();
                await refresh();
                toast(uiText("Clanfreigabe gespeichert."));
                break;
            case 'settings-form':
                data.staffRoleIds = [];
                await api('/settings', 'PUT', data);
                await refresh();
                toast(uiText("Einrichtung gespeichert."));
                break;
            case 'bot-prepare-form':
                submit.textContent = uiText("Bot wird gepr\u00FCft \u2026");
                const prepared = await api('/discord/prepare', 'POST', data);
                const invite = $('#package-bot-invite');
                if (prepared.inviteUrl && invite) {
                    invite.href = prepared.inviteUrl;
                    invite.classList.remove('hidden');
                }
                toast(uiText("Bot gepr\u00FCft. \u00D6ffne jetzt den Einladungslink."));
                break;
            case 'password-form':
                await api('/password', 'POST', data);
                showLogin();
                toast('Passwort geändert. Bitte erneut anmelden.');
                break;
        }
    }
    catch (error) {
        if (errorBox)
            errorBox.textContent = t(error.message);
        else
            toast(error.message, true);
        if (form.id === 'bot-prepare-form') {
            submit.textContent = uiText("Bot pr\u00FCfen & Einladung erstellen \u2192");
        }
    }
    finally {
        submit.disabled = false;
    }
});
setInterval(async () => { if (!state || !access.authenticated || document.hidden || !navigator.onLine || polling || refreshing || Date.now() < Math.max(pollNextAt, bootstrapRetryAt))
    return; polling = true; pollNextAt = Date.now() + 60000; try {
    const typing = ['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement?.tagName);
    await refresh(!$('#modal').open && !typing && page !== 'settings' && page !== 'planner' && page !== 'map' && page !== 'prices', true);
}
catch { }
finally {
    polling = false;
} }, 1000);
$('#modal').addEventListener('click', e => { if (e.target === $('#modal'))
    $('#modal').close(); });
const shellTranslations = [];
for (const root of document.querySelectorAll('.sidebar,.topbar,.app-footer,#login,.skip-link')) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode()))
        if (node.nodeValue.trim() && !node.parentElement.closest('[data-language],#side-status,#today,#breadcrumb,#nav-count,#orders-label'))
            shellTranslations.push({ node, text: node.nodeValue });
    for (const element of [root, ...root.querySelectorAll('[aria-label],[title],[placeholder]')])
        for (const attribute of ['aria-label', 'title', 'placeholder'])
            if (element.hasAttribute(attribute))
                shellTranslations.push({ element, attribute, text: element.getAttribute(attribute) });
}
function localizeChrome() {
    if (state)
        updateAccessChrome();
    document.documentElement.lang = language;
    document.title = t('Pagans · Kontor der Heiden');
    for (const entry of shellTranslations) {
        if (entry.node?.isConnected)
            entry.node.nodeValue = uiText(entry.text);
        else if (entry.element?.isConnected)
            entry.element.setAttribute(entry.attribute, uiText(entry.text));
    }
    for (const button of document.querySelectorAll('[data-language]'))
        button.setAttribute('aria-pressed', String(button.dataset.language === language));
    $('#today').textContent = new Date().toLocaleDateString(locale(), { day: 'numeric', month: 'long', year: 'numeric' });
    if (access.admin && state) {
        $('#breadcrumb').textContent = t(pageNames[page]);
        $('#side-status').textContent = state.discord.state === 'verbunden' ? t('Discord verbunden') : state.discord.configured ? t('Discord getrennt') : t('Discord einrichten');
    }
}
document.addEventListener('click', event => {
    const button = event.target.closest('[data-language]');
    if (!button || button.dataset.language === language)
        return;
    const drafts = [...document.querySelectorAll('#settings-form input,#bot-prepare-form input')].map(input => ({ form: input.form.id, name: input.name, value: input.value, checked: input.checked }));
    setLanguage(button.dataset.language);
    if (state)
        renderPage();
    localizeChrome();
    for (const draft of drafts) {
        const input = document.getElementById(draft.form)?.elements.namedItem(draft.name);
        if (input) {
            input.value = draft.value;
            input.checked = draft.checked;
        }
    }
});
localizeChrome();
let startupTimer, startupBusy = false, startupDone = false, startupStopped = false, startupAttempts = 0, startupNext = 0;
function startupMessage(message) { $('#startup-message').textContent = t(message); }
function scheduleStartup() {
    clearTimeout(startupTimer);
    if (startupDone || startupStopped || startupBusy)
        return;
    if (!navigator.onLine) {
        startupMessage(uiText("Du bist offline. Sobald die Verbindung zur\u00FCck ist, geht es automatisch weiter."));
        return;
    }
    if (document.hidden)
        return;
    startupTimer = setTimeout(startKontor, Math.max(0, startupNext - Date.now()));
}
async function startKontor() {
    if (startupDone || startupStopped || startupBusy)
        return;
    if (!navigator.onLine || document.hidden) {
        scheduleStartup();
        return;
    }
    startupBusy = true;
    startupMessage(startupAttempts ? uiText("Die Verbindung wird erneut hergestellt \u2026") : uiText("Verbindung wird hergestellt \u2026"));
    try {
        page = pageNames[location.hash.slice(1)] ? location.hash.slice(1) : 'orders';
        await refresh();
        startupDone = true;
        clearTimeout(startupTimer);
        showAccessDenied();
    }
    catch (error) {
        if (error.status === 401 || error.status === 403) {
            startupStopped = true;
            $('#login-form').dataset.stopped = 'true';
            startupMessage(uiText("Deine Anmeldung ist abgelaufen. Bitte melde dich erneut mit Discord an."));
            $('#startup-signin').classList.remove('hidden');
        }
        else if (error.status && error.status < 500 && ![408, 429].includes(error.status)) {
            startupStopped = true;
            $('#login-form').dataset.stopped = 'true';
            startupMessage(uiText("Das Kontor konnte nicht geladen werden. Bitte informiere die Kontorleitung."));
        }
        else {
            startupAttempts++;
            const delay = Math.min(1000 * 2 ** Math.min(startupAttempts - 1, 5), 30000) + Math.floor(Math.random() * 250);
            startupNext = Date.now() + Math.max(delay, Number.isFinite(error.retryAfter) ? Math.max(0, Math.min(error.retryAfter, 2147480000)) : 0);
            startupMessage(typeof error.code === 'string' && error.code.startsWith('DISCORD_') ? error.message : uiText("Die Verbindung dauert l\u00E4nger. Wir versuchen es automatisch erneut \u2026"));
        }
    }
    finally {
        startupBusy = false;
        if (!startupDone && !startupStopped)
            scheduleStartup();
    }
}
window.addEventListener('online', () => { if (!startupAttempts)
    startupNext = 0; scheduleStartup(); });
window.addEventListener('offline', () => { if (!startupDone && !startupStopped) {
    clearTimeout(startupTimer);
    startupMessage(uiText("Du bist offline. Sobald die Verbindung zur\u00FCck ist, geht es automatisch weiter."));
} });
document.addEventListener('visibilitychange', scheduleStartup);
void startKontor();
window.addEventListener('hashchange', () => navigate(location.hash.slice(1)));

installUpdateNotice(APP_RELEASE);
