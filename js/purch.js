/* Quoin purchases (orders to vendors, with warranty tracking). */
(function () {
  'use strict';
  const Q = window.Q, { h, raw, n, inr } = Q, { $, $$, ic } = Q.ui, store = Q.store;
  const CATS = ['Fabrication', 'ACP', 'Cladding', 'Printing', 'Mounting', 'Materials', 'Electricals', 'Others'];
  const P = () => Q.data().purchases;
  const F = { q: '', chip: 'all', n: 20 };
  const total = p => Q.round2(n(p.base != null ? p.base : p.amt) * (1 - n(p.discPct) / 100) * (1 + n(p.taxPct) / 100));

  Q.scanWarranty = () => {
    const today = Q.today(); let changed = false;
    P().forEach(p => {
      const w = p.warranty; if (!w || !w.expiry) return; const left = Q.daysBetween(today, w.expiry);
      if (left >= 0 && left <= 30 && w.lastAlertDate !== today) { store.notify('Warranty ending soon', (p.cat || 'Purchase') + ' from ' + (p.v || 'vendor') + ' ends on ' + Q.fmtDate(w.expiry) + ' (' + left + ' days left)', 'warranty', '#/purchases/' + p.id); w.lastAlertDate = today; changed = true; }
    });
    if (changed) store.touch();
  };

  function list() {
    Q.setTitle('Purchases'); const all = P().slice().reverse(), today = Q.today();
    const warr = p => p.warranty && p.warranty.expiry, soon = p => warr(p) && p.warranty.expiry >= today && Q.daysBetween(today, p.warranty.expiry) <= 30;
    const st = p => Q.docStatus('purchase', p).key;
    const month = today.slice(0, 7), mTot = all.filter(p => (p.date || '').startsWith(month)).reduce((a, p) => a + n(p.amt), 0);
    const chips = [['all', 'All'], ['ordered', 'Ordered'], ['acknowledged', 'Vendor confirmed'], ['received', 'Received'], ['paid', 'Paid'], ['warranty', 'Warranty ending']];
    const cnt = c => c === 'all' ? all.length : c === 'warranty' ? all.filter(soon).length : all.filter(p => st(p) === c).length;
    $('#view').innerHTML = h`<div class="page-h"><div><h2>Purchases</h2><p>${all.length ? inr(mTot) + ' bought this month' : 'Orders and bills from your vendors'}</p></div><button class="btn" data-edit id="pNew" type="button">${ic('plus')}New purchase</button></div>
      ${all.length ? h`<div class="toolbar"><div class="search"><span>${ic('search')}</span><input id="pq" type="search" placeholder="Search vendor, category or number" value="${F.q}" aria-label="Search purchases" autocomplete="off"></div></div><div class="chips" style="margin-bottom:14px" role="group" aria-label="Filter">${chips.map(c => h`<button class="chip" type="button" data-chip="${c[0]}" aria-pressed="${F.chip === c[0]}">${c[1]} <em>${cnt(c[0])}</em></button>`)}</div><div id="rows"></div>` : h`<div class="list"><div class="empty"><span class="ic-tile info">${ic('cart')}</span><h3>Record your first purchase</h3><p>Keep track of what you buy, send a purchase order to a vendor with one link, and get reminded before a warranty ends.</p><button class="btn" data-edit id="pNew2" type="button">${ic('plus')}New purchase</button></div></div>`}`.s;
    const open = () => sheet(null); $('#pNew').onclick = open; const b2 = $('#pNew2'); if (b2) b2.onclick = open;
    if (!all.length) return;
    const rows = () => {
      const t = F.q.trim().toLowerCase(), res = all.filter(p => (F.chip === 'all' || (F.chip === 'warranty' ? soon(p) : st(p) === F.chip)) && (!t || [p.no, p.v, p.cat, p.desc].join(' ').toLowerCase().includes(t))), shown = res.slice(0, F.n);
      $('#rows').innerHTML = res.length ? h`<div class="list">${shown.map(p => { const s = Q.docStatus('purchase', p), ex = warr(p) ? p.warranty.expiry : ''; return h`<a class="row" href="#/purchases/${p.id}"><span class="lead"><span class="ic-tile info">${ic('cart')}</span><div><div class="t">${p.cat || 'Purchase'} ${p.no ? h`<small class="muted" style="font-weight:500">${p.no}</small>` : ''} <span class="badge ${s.tone}">${s.label}</span>${soon(p) ? h`<span class="badge warn">Warranty ends ${Q.fmtDate(ex)}</span>` : ''}</div><div class="s">${p.v || 'No vendor'} · ${Q.fmtDate(p.date)}</div></div></span><div class="amt num">${inr(p.amt)}</div></a>`; })}</div>${res.length > shown.length ? h`<div class="pager"><span>Showing ${shown.length} of ${res.length}</span><button class="btn sec" id="more" type="button">Show more</button></div>` : ''}`.s : '<div class="list"><div class="empty"><p>No purchases match.</p></div></div>';
      const m = $('#more'); if (m) m.onclick = () => { F.n += 20; rows(); };
    };
    rows(); $('#pq').oninput = e => { F.q = e.target.value; F.n = 20; rows(); }; $$('[data-chip]').forEach(b => b.onclick = () => { F.chip = b.dataset.chip; F.n = 20; list(); });
  }

  function detail(p) {
    Q.setTitle('Purchases', p.no || p.cat || 'Purchase'); const biz = Q.biz(), s = Q.docStatus('purchase', p), edit = Q.can('purchases'), sh = p.share && !p.share.revoked ? p.share : null, resp = sh && sh.response;
    $('#view').innerHTML = h`<a class="backlink" href="#/purchases">${ic('back')}Purchases</a><div class="page-h"><div><h2>${p.cat || 'Purchase'} <span class="badge ${s.tone}">${s.label}</span></h2><p>${p.v || 'No vendor'} · ${inr(p.amt)}</p></div></div>
      <div class="actions"><button class="btn ok" id="aShare" type="button" data-edit>${ic('share')}Send to vendor</button><button class="btn sec" id="aPrint" type="button">${ic('print')}Print / PDF</button>${edit ? h`<button class="btn sec" id="aEdit" type="button">${ic('edit')}Edit</button><button class="btn sec icon" id="aDel" type="button" aria-label="Delete">${ic('trash')}</button>` : ''}</div>
      <div class="docpage"><div>${Q.paperPurchase(p, biz)}</div><div class="aside"><div class="card"><h3>Order status</h3><label class="field" style="margin-top:10px"><span class="sr">Status</span><select id="stSel" ${edit ? '' : 'disabled'}>${[['ordered', 'Ordered'], ['acknowledged', 'Vendor confirmed'], ['received', 'Received'], ['paid', 'Paid']].map(o => h`<option value="${o[0]}" ${s.key === o[0] ? 'selected' : ''}>${o[1]}</option>`)}</select></label></div>
      <div class="card"><h3>Vendor link</h3>${sh ? h`<p class="sub">Link is live${sh.views ? ' · opened ' + sh.views + (sh.views === 1 ? ' time' : ' times') : ' · not opened yet'}.</p>${resp ? h`<div class="alert ${resp.action === 'acknowledged' ? 'ok' : 'warn'}" style="margin-top:10px"><span><b>${resp.action === 'acknowledged' ? 'Vendor confirmed' : 'Vendor declined'}</b>${resp.note ? '<br>“' + resp.note + '”' : ''}</span></div>` : ''}` : h`<p class="sub">Send the vendor one link to view the order and confirm it. They do not need an account.</p>`}</div>
      ${p.warranty && p.warranty.expiry ? h`<div class="card"><h3>Warranty</h3><p class="sub">${p.warranty.months} months · ends ${Q.fmtDate(p.warranty.expiry)}</p>${p.warranty.terms ? h`<p style="margin-top:6px">${p.warranty.terms}</p>` : ''}</div>` : ''}</div></div>`.s;
    $('#aPrint').onclick = () => Q.ui.printHtml(Q.paperPurchase(p, biz), (p.no || 'Purchase') + ' ' + (p.v || ''));
    $('#aShare').onclick = () => { if (!p.no) p.no = Q.nextNumber(biz.poPrefix || 'PO-', P()); if (!p.status || p.status === 'received') p.status = 'ordered'; store.touch(); Q.shareSheet('purchase', p); };
    const sel = $('#stSel'); if (sel) sel.onchange = () => { p.status = sel.value; store.touch(); Q.ui.toast('Status updated.'); detail(p); };
    const e = $('#aEdit'); if (e) e.onclick = () => sheet(p);
    const d = $('#aDel'); if (d) d.onclick = () => remove(p);
  }
  function remove(p) {
    const arr = P(), i = arr.findIndex(x => x.id === p.id); if (i < 0) return; arr.splice(i, 1); store.touch(); Q.nav('#/purchases');
    Q.ui.toast('Purchase deleted.', { action: { label: 'Undo', fn: () => { arr.splice(Math.min(i, arr.length), 0, p); store.touch(); Q.refresh(); } } });
  }

  function sheet(p) {
    if (!Q.guardWrite('purchases')) return; const D = Q.data(), isNew = !p, biz = Q.biz(), today = Q.today(), w = (p && p.warranty) || {};
    const v = p ? { ...p } : { date: today, cat: 'Materials', status: 'received', taxPct: 18, discPct: 0 };
    if (!p && Q.prefillPurchase) { Object.assign(v, Q.prefillPurchase); Q.prefillPurchase = null; }
    const base = p ? (p.base != null ? p.base : p.amt) : (v.base || '');
    const s = Q.ui.sheet({
      title: isNew ? 'New purchase' : 'Edit purchase',
      body: h`<form id="pf" class="stack" novalidate autocomplete="off">
        <label class="field"><span>Vendor</span><input name="v" list="vl" value="${v.v || ''}" placeholder="Choose a saved vendor or type a name"><datalist id="vl">${D.vendors.map(x => h`<option value="${x.name}">`)}</datalist></label>
        <div class="grid2 keep"><label class="field"><span>Category</span><select name="cat">${[...new Set([...CATS, v.cat].filter(Boolean))].map(c => h`<option ${c === v.cat ? 'selected' : ''}>${c}</option>`)}</select></label><label class="field"><span>Date</span><input name="date" type="date" value="${v.date}"></label></div>
        <label class="field"><span>What are you buying?</span><input name="desc" value="${v.desc || ''}" placeholder="e.g. 20 sheets 4mm ACP, silver"></label>
        <div class="grid3"><label class="field"><span>Amount (₹)</span><input name="base" inputmode="decimal" value="${base}" placeholder="Before tax"></label><label class="field"><span>Discount %</span><input name="discPct" inputmode="decimal" value="${v.discPct || 0}"></label><label class="field"><span>Tax %</span><input name="taxPct" inputmode="decimal" value="${v.taxPct ?? 0}"></label></div>
        <div class="grid2"><label class="field"><span>TDS you deduct (optional)</span><select name="tdsSec"><option value="">No TDS</option>${Q.TDS_SECTIONS.map(x => h`<option value="${x[0]}" ${v.tds && v.tds.sec === x[0] ? 'selected' : ''}>${x[0] === 'other' ? 'Other' : x[0] + ' · ' + x[1]}</option>`)}</select></label><label class="field"><span>TDS rate %</span><input name="tdsRate" inputmode="decimal" value="${v.tds ? v.tds.rate : ''}" placeholder="e.g. 2"></label></div>
        <div class="totals"><div class="grand"><span>Total</span><b class="num" id="pt">${inr(0)}</b></div></div>
        <div class="grid2 keep"><label class="field"><span>Status</span><select name="status">${[['ordered', 'Ordered'], ['acknowledged', 'Vendor confirmed'], ['received', 'Received'], ['paid', 'Paid']].map(o => h`<option value="${o[0]}" ${(v.status || 'received') === o[0] ? 'selected' : ''}>${o[1]}</option>`)}</select></label><label class="field"><span>Needed by</span><input name="expected" type="date" value="${v.expected || ''}"></label></div>
        <fieldset style="border:1.5px solid var(--line);border-radius:12px;padding:14px;display:grid;gap:12px;margin:0"><legend style="padding:0 6px;font-weight:600;color:var(--ink2)">Warranty (optional)</legend><div class="grid2 keep"><label class="field"><span>Months</span><input name="wm" inputmode="numeric" value="${w.months || ''}" placeholder="e.g. 12"></label><label class="field"><span>Starts on</span><input name="ws" type="date" value="${w.start || v.date}"></label></div><label class="field"><span>Warranty terms</span><input name="wt" value="${w.terms || ''}"></label></fieldset>
        <label class="field"><span>Notes for the vendor</span><textarea name="notes" rows="2">${v.notes || ''}</textarea></label><div class="alert bad" id="perr" role="alert" hidden></div></form>`,
      footer: h`<button class="btn sec" type="button" data-close>Cancel</button><button class="btn" type="button" id="pSave">${ic('check')}Save purchase</button>`
    });
    const f = $('#pf', s.el), calc = () => { const t = total({ base: n(f.elements.base.value), discPct: f.elements.discPct.value, taxPct: f.elements.taxPct.value }); $('#pt', s.el).textContent = inr(t); return t; }; calc(); f.addEventListener('input', calc); f.elements.tdsSec.onchange = () => { const x = Q.TDS_SECTIONS.find(y => y[0] === f.elements.tdsSec.value); f.elements.tdsRate.value = x && x[2] ? x[2] : ''; };
    $('#pSave', s.el).onclick = () => {
      const e = f.elements, err = m => { const x = $('#perr', s.el); x.textContent = m; x.hidden = !m; return false; };
      if (!n(e.base.value)) return err('Enter the amount.'); if (!e.v.value.trim()) return err('Enter the vendor name.');
      const months = Math.max(0, Math.round(n(e.wm.value))), start = e.ws.value || e.date.value; let warranty = null;
      if (months) { const x = new Date(start + 'T00:00:00'); x.setMonth(x.getMonth() + months); warranty = { months, start, expiry: x.toISOString().slice(0, 10), terms: e.wt.value.trim() }; if (w.lastAlertDate) warranty.lastAlertDate = w.lastAlertDate; }
      const rec = { ...(p || {}), id: p ? p.id : Q.uid(), no: p && p.no ? p.no : Q.nextNumber(biz.poPrefix || 'PO-', P()), date: e.date.value, cat: e.cat.value, v: e.v.value.trim(), desc: e.desc.value.trim(), base: n(e.base.value), discPct: n(e.discPct.value), taxPct: n(e.taxPct.value), amt: calc(), status: e.status.value, expected: e.expected.value, notes: e.notes.value.trim(), warranty, created: p ? p.created : new Date().toISOString() };
      if (n(e.tdsRate.value) > 0) rec.tds = { sec: e.tdsSec.value || 'other', rate: n(e.tdsRate.value), done: !!(p && p.tds && p.tds.done) }; else delete rec.tds;
      const arr = P(); if (p) arr[arr.findIndex(x => x.id === p.id)] = rec; else arr.push(rec);
      let added = ''; if (!D.vendors.some(x => (x.name || '').toLowerCase() === rec.v.toLowerCase())) { D.vendors.push({ id: Q.uid(), name: rec.v, gstin: '', addr: '', cat: rec.cat, cp: '', ph: '', mail: '' }); added = ' ' + rec.v + ' was added to your vendors.'; }
      store.touch(); Q.ui.closeSheet(); Q.ui.toast('Purchase saved.' + added); Q.nav('#/purchases/' + rec.id); Q.refresh();
    };
  }

  Q.views.purchases = rest => {
    const [a] = rest; if (!a) return list();
    if (a === 'new') { list(); return sheet(null); }
    const p = P().find(x => x.id === a); if (!p) { list(); return Q.ui.toast('We could not find that purchase.', { tone: 'bad' }); }
    detail(p);
  };
})();
