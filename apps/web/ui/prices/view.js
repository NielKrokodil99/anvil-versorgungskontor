// PRICE_DATA is prepended by prepare-source.mjs. Prices remain independent of orders.
const priceCategories = [...new Set(PRICE_DATA.items.map(item => item.category))];
const priceCategoryEnglish = ['Hand gathering','Forestry','Mining','Farming','Livestock & hunting','Processing','Smithing intermediates','Tools','Weapons & ammunition','Clothing & armour','Food & consumables','Transport & packaging','Special goods','Legacy / special wiki entries'];
const priceEscape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const priceNormalize = value => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
const priceFilters = {query:'', category:'', sort:'original', favorites:false};
const priceStorage = 'anvil-prices-favorites-v1';
function priceFavorites() {
  try { const saved = JSON.parse(localStorage.getItem(priceStorage)); return new Set((Array.isArray(saved) ? saved : []).filter(id => PRICE_DATA.items.some(item => item.id === id))); }
  catch { return new Set(); }
}

export function showPrices(root, language = 'de') {
  const tr = (de, en) => language === 'en' ? en : de;
  const esc = priceEscape;
  const format = value => new Intl.NumberFormat(language === 'en' ? 'en-GB' : 'de-DE').format(value);
  const categoryName = category => language === 'en' ? priceCategoryEnglish[priceCategories.indexOf(category)] : category.replace(/^\d+ /, '');
  const favorites = priceFavorites();
  let currentItem;
  root.innerHTML = `<section class="price-page" aria-labelledby="prices-title">
    <div class="price-heading"><div><p class="eyebrow">${tr('WAREN & SILBER','GOODS & SILVER')}</p><h1 id="prices-title">${tr('Preiskontor','Price book')}</h1><p>${tr('Items finden, Preise vergleichen und Mengen berechnen.','Find items, compare prices and calculate quantities.')}</p></div><a class="price-download" href="/prices.xlsx" download="Anvil_Empires_Preise_mit_Icons.xlsx">${tr('Excel herunterladen','Download Excel')} ↓</a></div>
    <div class="price-notice"><b>SIMULATION</b><span>${tr('Richtwerte aus deiner Preisliste. Keine verifizierten Marktpreise.','Estimates from your price list. Not verified market prices.')}</span><button type="button" data-price-model>${tr('Grundlagen ansehen','View assumptions')}</button></div>
    <div class="price-filters"><label class="price-search">${tr('Item suchen','Find an item')}<input type="search" data-price-search placeholder="${tr('Eisen, Brot oder Long Bow …','Iron, Bread or Long Bow …')}" value="${esc(priceFilters.query)}"></label>
    <label>${tr('Kategorie','Category')}<select data-price-category><option value="">${tr('Alle Kategorien','All categories')}</option>${priceCategories.map(c => `<option value="${esc(c)}"${priceFilters.category === c ? ' selected' : ''}>${esc(categoryName(c))}</option>`).join('')}</select></label>
    <label>${tr('Sortierung','Sort by')}<select data-price-sort>${[['original',tr('Wie in der Preisliste','Original order')],['price-asc',tr('Preis aufsteigend','Price: low to high')],['price-desc',tr('Preis absteigend','Price: high to low')],['name',tr('Name A–Z','Name A–Z')]].map(([value,label]) => `<option value="${value}"${priceFilters.sort === value ? ' selected' : ''}>${label}</option>`).join('')}</select></label></div>
    <div class="price-tools"><button type="button" data-price-favorites aria-pressed="${priceFilters.favorites}">★ ${tr('Favoriten','Favorites')}</button><button type="button" data-price-reset>${tr('Filter zurücksetzen','Reset filters')}</button><span data-price-count role="status" aria-live="polite"></span></div>
    <div data-price-results></div><p class="price-credits">${tr('Bildquellen','Image sources')}: <a href="https://anvilempires.wiki.gg/" target="_blank" rel="noreferrer">Anvil Empires Wiki</a> · ${tr('Spielgrafiken','Game artwork')}: Siege Camp · ${tr('Favoriten werden in diesem Browser gespeichert.','Favorites are saved in this browser.')}</p>
    <dialog id="price-detail" aria-labelledby="price-detail-title"><button class="price-close" type="button" data-price-close aria-label="${tr('Schließen','Close')}">×</button><div data-price-dialog></div></dialog>
  </section>`;
  const page = root.querySelector('.price-page');
  const $ = selector => page.querySelector(selector);
  const dialog = $('#price-detail');
  const pictures = item => item.images.map((image, n) => `<img src="${esc(image.src)}" alt="${esc(item.name)}${item.images.length === 3 ? ' – '+['Ancients','Pagans','Remnants'][n] : ''}" width="76" height="76" loading="lazy">`).join('');
  const amount = item => item.price === null ? tr('Kein Handelspreis','No trading price') : `${format(item.price)} ${tr('Silber','silver')}`;
  function render() {
    const query = priceNormalize(priceFilters.query.trim());
    const items = PRICE_DATA.items.filter(item => (!priceFilters.category || item.category === priceFilters.category) && (!priceFilters.favorites || favorites.has(item.id)) && (!query || priceNormalize([item.name,item.de,item.category,categoryName(item.category)].join(' ')).includes(query)));
    if (priceFilters.sort === 'name') items.sort((a,b) => a.name.localeCompare(b.name));
    if (priceFilters.sort.startsWith('price-')) items.sort((a,b) => a.price === null ? (b.price === null ? 0 : 1) : b.price === null ? -1 : (a.price-b.price)*(priceFilters.sort === 'price-asc' ? 1 : -1));
    $('[data-price-count]').textContent = `${items.length} / ${PRICE_DATA.items.length} Items`;
    $('[data-price-favorites]').setAttribute('aria-pressed', String(priceFilters.favorites));
    const card = item => `<article class="price-card"><button type="button" class="price-star" data-price-star="${item.id}" aria-label="${esc(item.name)}: ${tr('Favorit','Favorite')}" aria-pressed="${favorites.has(item.id)}">${favorites.has(item.id) ? '★' : '☆'}</button><button type="button" class="price-item" data-price-item="${item.id}"><span class="price-pictures">${pictures(item)}</span><span class="price-name">${esc(item.name)}</span>${language === 'de' && item.de && item.de !== item.name ? `<small>${esc(item.de)}</small>` : ''}${item.quality ? `<small>${esc(item.quality)}</small>` : ''}<strong>${amount(item)}</strong></button></article>`;
    $('[data-price-results]').innerHTML = !items.length ? `<p class="price-empty">${tr('Keine passenden Items. Ändere die Suche oder setze die Filter zurück.','No matching items. Change your search or reset the filters.')}</p>` : priceFilters.sort === 'original' ? priceCategories.map(category => {
      const group = items.filter(item => item.category === category);
      return group.length ? `<section class="price-group"><h2>${esc(categoryName(category))} <small>${group.length}</small></h2><div class="price-grid">${group.map(card).join('')}</div></section>` : '';
    }).join('') : `<div class="price-grid">${items.map(card).join('')}</div>`;
  }
  function total() {
    const input = $('[data-price-quantity]'), quantity = Number(input.value);
    const valid = input.value !== '' && Number.isInteger(quantity) && quantity >= 1 && quantity <= 1000000;
    input.setAttribute('aria-invalid', String(!valid));
    $('[data-price-total]').textContent = valid ? `${format(currentItem.price*quantity)} ${tr('Silber','silver')}` : '—';
    $('[data-price-error]').textContent = valid ? '' : tr('Bitte eine ganze Menge zwischen 1 und 1.000.000 eingeben.','Enter a whole quantity between 1 and 1,000,000.');
  }
  function detail(item) {
    currentItem = item;
    $('[data-price-dialog]').innerHTML = `<div class="price-pictures">${pictures(item)}</div>${item.images.length === 3 ? '<p>Ancients · Pagans · Remnants</p>' : ''}<h2 id="price-detail-title">${esc(item.name)}</h2>${language === 'de' && item.de ? `<p>${esc(item.de)}</p>` : ''}<p>${esc(categoryName(item.category))}</p><strong class="price-detail-amount">${amount(item)}</strong><h3>${tr('Grundlage aus der Preisliste','Original price-list note')}</h3><p>${esc(item.note)}</p>${item.price !== null ? `<div class="price-calculator"><label>${tr('Menge','Quantity')}<input data-price-quantity type="number" min="1" max="1000000" step="1" value="1" inputmode="numeric"></label><div><small>${tr('Simulierter Gesamtpreis','Simulated total')}</small><output data-price-total aria-live="polite"></output></div></div><p data-price-error role="status"></p>` : ''}${item.images.length ? `<p><a href="${esc(item.images[0].source)}" target="_blank" rel="noreferrer">${tr('Item im Wiki','Item on the wiki')} ↗</a> · <a href="${esc(item.images[0].filePage)}" target="_blank" rel="noreferrer">${tr('Bildquelle','Image source')} ↗</a></p>` : ''}`;
    if (item.price !== null) total();
    dialog.showModal();
  }
  page.addEventListener('input', event => {
    if (event.target.matches('[data-price-search]')) { priceFilters.query = event.target.value; render(); }
    if (event.target.matches('[data-price-quantity]')) total();
  });
  page.addEventListener('change', event => {
    if (event.target.matches('[data-price-category]')) { priceFilters.category = event.target.value; render(); }
    if (event.target.matches('[data-price-sort]')) { priceFilters.sort = event.target.value; render(); }
  });
  page.addEventListener('click', event => {
    const button = event.target.closest('button'); if (!button) return;
    if (button.hasAttribute('data-price-item')) detail(PRICE_DATA.items.find(item => item.id === button.dataset.priceItem));
    if (button.hasAttribute('data-price-star')) {
      const id = button.dataset.priceStar; favorites.has(id) ? favorites.delete(id) : favorites.add(id);
      try { localStorage.setItem(priceStorage, JSON.stringify([...favorites])); } catch {}
      render(); $(`[data-price-star="${id}"]`)?.focus({preventScroll:true});
    }
    if (button.hasAttribute('data-price-favorites')) { priceFilters.favorites = !priceFilters.favorites; render(); }
    if (button.hasAttribute('data-price-reset')) { Object.assign(priceFilters,{query:'',category:'',sort:'original',favorites:false}); $('[data-price-search]').value=''; $('[data-price-category]').value=''; $('[data-price-sort]').value='original'; render(); }
    if (button.hasAttribute('data-price-close')) dialog.close();
    if (button.hasAttribute('data-price-model')) {
      $('[data-price-dialog]').innerHTML = `<h2 id="price-detail-title">${tr('Preismodell & Hinweise','Price model & notes')}</h2><p>${tr('Unveränderte Grundlagen der ursprünglichen Simulation:','Unchanged assumptions from the original simulation (German):')}</p><dl>${PRICE_DATA.model.map(([rule,value]) => `<dt>${esc(rule)}</dt><dd>${esc(value)}</dd>`).join('')}</dl>`; dialog.showModal();
    }
  });
  render();
}
