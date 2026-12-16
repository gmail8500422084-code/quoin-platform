/* Quoin Stock: how many of each catalog item you have left.
   On hand = opening stock + stock you added − quantity on your invoices (Qty column, matched by item description).
   Only the opening stock, the low-stock level and your own additions are saved. The "sold" figure is always worked out from invoices. */
(function () {
  'use strict';
  const Q = window.Q, { h, n } = Q, { $, $$, ic } = Q.ui, store = Q.store;
  const st = { q: '', f: 'all' };
  const key = s => String(s || '').trim().toLowerCase();
  const cat = () => Q.data().catalog;
  const fmt = x => { const v = Math.round(x * 100) / 100; return String(v); };

  /** Quantity sold per item description, from invoices that count. */
  function soldMap() {
    const m = {}; Q.data().invoices.filter(d => !d.nc).forEach(d => (d.items || []).forEach(i => { const k = key(i.d); if (k) m[k] = (m[k] || 0) + n(i.q); })); return m;
  }
  Q.stockOf = (c, sold) => {
    const s = (sold || soldMap())[key(c.d)] || 0, added = (c.adj || []).reduce((a, x) => a + n(x.qty), 0), onHand = n(c.open) + added - s;
    const min = c.min == null || c.min === '' ? null : n(c.min), tracked = c.open != null && c.open !== '' || (c.adj || []).length > 0;
    const state = !tracked ? 'untracked' : onHand <= 0 ? 'out' : min != null && onHand <= min ? 'low' : 'ok';
    return { onHand, sold: s, added, min, tracked, state };
  };
  const BADGE = { ok: ['ok', 'In stock'], low: ['warn', 'Running low'], out: ['bad', 'Out of stock'], untracked: ['muted', 'Not tracked'] };

  Q.views.stock = () => {
    Q.setTitle('Stock'); const edit = Q.access.canEdit('stock'), sold = soldMap(), t = st.q.trim().toLowerCase();
    const all = cat().map(c => ({ c, s: Q.stockOf(c, sold) })), count = k => all.filter(x => x.s.state === k).length;
    const rows = all.filter(x => (!t || key(x.c.d).includes(t)) && (st.f === 'all' || x.s.state === st.f)).sort((a, b) => ['out', 'low', 'ok', 'untracked'].indexOf(a.s.state) - ['out', 'low', 'ok', 'untracked'].indexOf(b.s.state) || key(a.c.d).localeCompare(key(b.c.d)));
    const chips = [['all', 'All', all.length], ['low', 'Running low', count('low')], ['out', 'Out of stock', count('out')], ['ok', 'In stock', count('ok')]];
    $('#view').innerHTML = h`<div class="page-h"><div><h2>Stock</h2><p>What is left of each item in your catalog. It goes down automatically when you invoice.</p></div>${edit ? h`<button class="btn" id="stNew" type="button">${ic('plus')}Add item</button>` : ''}</div>
      ${all.length ? h`<div class="chips" role="group" aria-label="Filter" style="margin-bottom:14px">${chips.map(c => h`<button class="chip" type="button" data-f="${c[0]}" aria-pressed="${st.f === c[0]}">${c[1]} <em>${c[2]}</em></button>`)}</div>
        <div class="toolbar"><div class="search"><span>${ic('search')}</span><input id="stq" type="search" placeholder="Search items" value="${st.q}" aria-label="Search items" autocomplete="off"></div><button class="btn sec" id="stCsv" type="button">${ic('download')}Download list (CSV)</button></div>
        ${rows.length ? h`<div class="list">${rows.map(x => { const b = BADGE[x.s.state]; return h`<div class="row stack-m"><span class="lead"><span class="ic-tile ${b[0] === 'muted' ? 'info' : b[0]}">${ic('cart')}</span><div><div class="t">${x.c.d} <span class="badge ${b[0]}">${b[1]}</span></div><div class="s">${x.s.tracked ? 'On hand ' + fmt(x.s.onHand) + ' ' + (x.c.u || '') + ' · sold ' + fmt(x.s.sold) + (x.s.min != null ? ' · warn at ' + fmt(x.s.min) : '') : 'Set an opening stock to start tracking this item.'}</div></div></span>${edit ? h`<div style="display:flex;gap:6px"><button class="btn sec sm" type="button" data-add="${x.c.id}">${ic('plus')}Add stock</button><button class="btn ghost sm icon" type="button" data-edit="${x.c.id}" aria-label="Edit ${x.c.d}">${ic('edit')}</button></div>` : ''}</div>`; })}</div>` : h`<div class="list"><div class="empty"><p>No item matches.</p></div></div>`}`
        : h`<div class="list"><div class="empty"><span class="ic-tile info">${ic('cart')}</span><h3>No items yet</h3><p>Items you save to the catalog from a quotation or invoice appear here.${edit ? ' You can also add one now.' : ''}</p></div></div>`}
      <div class="alert info" style="margin-top:14px">${ic('alert')}<span>Stock is counted from the <b>Qty</b> column of your invoices, matched by the item description. Quotations and purchases do not change it. Use <b>Add stock</b> when new goods arrive.</span></div>`.s;
    $$('[data-f]').forEach(b => b.onclick = () => { st.f = b.dataset.f; Q.views.stock(); });
    const q = $('#stq'); if (q) q.oninput = e => { st.q = e.target.value; const pos = e.target.selectionStart; Q.views.stock(); const nq = $('#stq'); if (nq) { nq.focus(); nq.setSelectionRange(pos, pos); } };
    const csv = $('#stCsv'); if (csv) csv.onclick = () => { const r = [['Item', 'Unit', 'On hand', 'Sold', 'Added', 'Warn at', 'Status']].concat(all.map(x => [x.c.d, x.c.u || '', x.s.tracked ? x.s.onHand : '', x.s.sold, x.s.added, x.s.min == null ? '' : x.s.min, BADGE[x.s.state][1]])); Q.ui.download('quoin-stock-' + Q.today() + '.csv', '﻿' + Q.ui.csv(r), 'text/csv;charset=utf-8'); Q.ui.toast('Downloaded.'); };
    const nw = $('#stNew'); if (nw) nw.onclick = () => editSheet(null);
    $$('[data-edit]').forEach(b => b.onclick = () => editSheet(cat().find(c => c.id === b.dataset.edit)));
    $$('[data-add]').forEach(b => b.onclick = () => addSheet(cat().find(c => c.id === b.dataset.add)));
  };

  function editSheet(c) {
    if (!Q.guardWrite('stock')) return; const isNew = !c, r = c || {};
    const s = Q.ui.sheet({
      title: isNew ? 'Add item' : 'Edit ' + r.d,
      body: h`<form id="sf" class="stack" novalidate autocomplete="off">${isNew ? h`<label class="field"><span>Item description</span><input name="d" required placeholder="Same words you type on invoices"></label>` : ''}
        <div class="grid2"><label class="field"><span>Unit</span><input name="u" value="${r.u || ''}" placeholder="pcs, sqft, kg"></label><label class="field"><span>Selling rate (₹)</span><input name="r" type="number" inputmode="decimal" min="0" step="any" value="${r.r != null ? r.r : ''}"></label></div>
        <div class="grid2"><label class="field"><span>Opening stock</span><input name="open" type="number" inputmode="decimal" step="any" value="${r.open != null ? r.open : ''}" placeholder="How many you have now"></label><label class="field"><span>Warn me at or below</span><input name="min" type="number" inputmode="decimal" min="0" step="any" value="${r.min != null ? r.min : ''}" placeholder="Optional"></label></div>
        <small class="sub">Change the opening stock only to correct a count. To record new goods, use Add stock.</small><div class="alert bad" id="sErr" role="alert" hidden></div></form>`,
      footer: h`${!isNew ? h`<button class="btn danger" type="button" id="sDel" style="margin-right:auto">${ic('trash')}Delete item</button>` : ''}<button class="btn sec" type="button" data-close>Cancel</button><button class="btn" type="button" id="sSave">${ic('check')}Save</button>`
    });
    const f = $('#sf', s.el), err = m => { const e = $('#sErr', s.el); e.textContent = m; e.hidden = !m; };
    $('#sSave', s.el).onclick = () => {
      const e = f.elements; err(''); const d = isNew ? e.d.value.trim() : r.d; if (!d) return err('Type the item description.');
      if (isNew && cat().some(x => key(x.d) === key(d))) return err('This item is already in your catalog.');
      const num = v => v.trim() === '' ? null : Number(v); if ([e.open.value, e.min.value, e.r.value].some(v => v.trim() !== '' && !Number.isFinite(Number(v)))) return err('Use numbers only for stock and rate.');
      const rec = { ...r, id: r.id || Q.uid(), d, u: e.u.value.trim() || r.u || 'pcs', r: e.r.value.trim() === '' ? n(r.r) : Number(e.r.value), w: r.w != null ? r.w : 1, h: r.h != null ? r.h : 1 };
      const o = num(e.open.value), m = num(e.min.value); if (o == null) delete rec.open; else rec.open = o; if (m == null) delete rec.min; else rec.min = m;
      if (isNew) cat().push(rec); else Object.assign(r, rec);
      store.touch(); Q.ui.closeSheet(); Q.ui.toast('Item saved.'); Q.views.stock();
    };
    const del = $('#sDel', s.el); if (del) del.onclick = () => { const a = cat(), i = a.indexOf(r), gone = a[i]; if (i < 0) return; a.splice(i, 1); store.touch(); Q.ui.closeSheet(); Q.views.stock(); Q.ui.toast(gone.d + ' removed.', { action: { label: 'Undo', fn: () => { a.splice(Math.min(i, a.length), 0, gone); store.touch(); Q.refresh(); } } }); };
  }

  function addSheet(c) {
    if (!c || !Q.guardWrite('stock')) return;
    const s = Q.ui.sheet({
      title: 'Add stock: ' + c.d,
      body: h`<form id="af" class="stack" novalidate autocomplete="off"><div class="grid2"><label class="field"><span>Quantity received</span><input name="qty" type="number" inputmode="decimal" step="any" required></label><label class="field"><span>Note (optional)</span><input name="note" placeholder="Vendor or bill number"></label></div><div class="alert bad" id="aErr" role="alert" hidden></div></form>`,
      footer: h`<button class="btn sec" type="button" data-close>Cancel</button><button class="btn" type="button" id="aSave">${ic('check')}Add</button>`
    });
    $('#aSave', s.el).onclick = () => {
      const e = $('#af', s.el).elements, q = Number(e.qty.value), er = $('#aErr', s.el); if (!e.qty.value.trim() || !Number.isFinite(q) || q === 0) { er.textContent = 'Enter how many you received.'; er.hidden = false; return; }
      (c.adj = c.adj || []).push({ date: Q.today(), qty: q, note: e.note.value.trim() }); if (c.adj.length > 200) c.adj.splice(0, c.adj.length - 200);
      store.touch(); Q.ui.closeSheet(); Q.ui.toast('Stock updated.'); Q.views.stock();
    };
  }
})();
