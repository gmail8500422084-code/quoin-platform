/* Quoin Saved Data: every saved file in one place, in the order Quotations, Invoices, Purchases, Clients, Vendors. */
(function () {
  'use strict';
  const Q = window.Q, { h, n, inr } = Q, { $, $$, ic } = Q.ui, store = Q.store;
  const TABS = [['quotes', 'Quotations'], ['invoices', 'Invoices'], ['purchases', 'Purchases'], ['clients', 'Clients'], ['vendors', 'Vendors']];
  const st = { tab: 'quotes', q: '' };
  const tabs = () => TABS.filter(t => Q.access.canView(t[0]));
  const data = k => Q.data()[k] || [];

  Q.views.saved = rest => {
    Q.setTitle('Saved Data'); if (rest && tabs().some(t => t[0] === rest[0])) st.tab = rest[0];
    if (!tabs().some(t => t[0] === st.tab)) st.tab = tabs()[0] ? tabs()[0][0] : 'quotes';
    $('#view').innerHTML = h`<div class="page-h"><div><h2>Saved Data</h2><p>Every file you have saved, in one place.</p></div>${Q.access.can('backup.view') ? h`<button class="btn sec" id="sBackup" type="button">${ic('download')}Back up everything</button>` : ''}</div>
      <div class="chips" role="group" aria-label="Type" style="margin-bottom:14px">${tabs().map(t => h`<button class="chip" type="button" data-tab="${t[0]}" aria-pressed="${st.tab === t[0]}">${t[1]} <em>${data(t[0]).length}</em></button>`)}</div>
      <div class="toolbar"><div class="search"><span>${ic('search')}</span><input id="sq" type="search" placeholder="Search saved ${TABS.find(t => t[0] === st.tab)[1].toLowerCase()}" value="${st.q}" aria-label="Search" autocomplete="off"></div><button class="btn sec" id="sCsv" type="button">${ic('download')}Download list (CSV)</button></div><div id="srows"></div>`.s;
    $$('[data-tab]').forEach(b => b.onclick = () => { st.tab = b.dataset.tab; st.q = ''; Q.views.saved([]); });
    $('#sq').oninput = e => { st.q = e.target.value; rows(); };
    const sb = $('#sBackup'); if (sb) sb.onclick = () => { Q.ui.download('quoin-backup-' + Q.today() + '.json', store.exportJson(), 'application/json'); Q.ui.toast('Backup downloaded.'); };
    $('#sCsv').onclick = csv; rows();
  };

  function rows() {
    const k = st.tab, t = st.q.trim().toLowerCase(), biz = Q.biz(), box = $('#srows'); let html;
    if (k === 'quotes' || k === 'invoices') {
      const kind = k === 'quotes' ? 'quote' : 'invoice', M = Q.META[kind];
      const res = data(k).filter(d => !t || [d.no, d.client, String(Q.docTotals(d, biz).t)].join(' ').toLowerCase().includes(t)).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
      html = res.length ? h`<div class="list">${res.map(d => { const s = Q.docStatus(kind, d, biz); return h`<div class="row stack-m"><a class="lead" href="#/${k}/${d.id}"><span class="ic-tile ${M.tone}">${ic(M.icon)}</span><div><div class="t">${d.no || 'No number'} <span class="badge ${s.tone}">${s.label}</span></div><div class="s">${d.client || 'No client'} · ${Q.fmtDate(d.date)}</div></div></a><div class="amt num">${inr(Q.docTotals(d, biz).t)}<div style="margin-top:6px;display:flex;gap:6px;justify-content:flex-end"><a class="btn sec sm" href="#/${k}/${d.id}">Open</a><button class="btn sec sm" type="button" data-pr="${d.id}">Print / PDF</button></div></div></div>`; })}</div>` : empty('No saved ' + M.many.toLowerCase() + ' match.');
    } else if (k === 'purchases') {
      const res = data(k).filter(p => !t || [p.no, p.v, p.desc, p.cat].join(' ').toLowerCase().includes(t)).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
      html = res.length ? h`<div class="list">${res.map(p => { const s = Q.docStatus('purchase', p); return h`<div class="row stack-m"><a class="lead" href="#/purchases/${p.id}"><span class="ic-tile info">${ic('cart')}</span><div><div class="t">${p.no || 'Purchase'} <span class="badge ${s.tone}">${s.label}</span></div><div class="s">${p.v || 'No vendor'} · ${p.cat || ''} · ${Q.fmtDate(p.date)}</div></div></a><div class="amt num">${inr(p.amt)}<div style="margin-top:6px;display:flex;gap:6px;justify-content:flex-end"><a class="btn sec sm" href="#/purchases/${p.id}">Open</a><button class="btn sec sm" type="button" data-pp="${p.id}">Print / PDF</button></div></div></div>`; })}</div>` : empty('No saved purchases match.');
    } else {
      const res = data(k).filter(c => !t || [c.name, c.cp, c.ph, c.mail, c.gstin].join(' ').toLowerCase().includes(t));
      html = res.length ? h`<div class="list">${res.map(c => h`<a class="row" href="#/contacts/${k}"><span class="lead"><span class="ic-tile info">${ic('users')}</span><div><div class="t">${c.name}</div><div class="s">${[c.cp, c.ph, c.gstin].filter(Boolean).join(' · ') || 'No details yet'}</div></div></span></a>`)}</div>` : empty('No saved ' + k + ' match.');
    }
    box.innerHTML = html.s;
    $$('[data-pr]', box).forEach(b => b.onclick = () => { const d = data(st.tab).find(x => x.id === b.dataset.pr); Q.ui.printHtml(Q.paperDoc(st.tab === 'quotes' ? 'quote' : 'invoice', d, biz), (d.no || '') + ' ' + (d.client || '')); });
    $$('[data-pp]', box).forEach(b => b.onclick = () => { const p = data('purchases').find(x => x.id === b.dataset.pp); Q.ui.printHtml(Q.paperPurchase(p, biz), (p.no || 'Purchase') + ' ' + (p.v || '')); });
  }
  const empty = m => h`<div class="list"><div class="empty"><p>${m}</p></div></div>`;

  function csv() {
    const k = st.tab, biz = Q.biz(); let r;
    if (k === 'quotes' || k === 'invoices') r = [['Number', 'Date', 'Client', 'Total', 'Status']].concat(data(k).map(d => [d.no, d.date, d.client, Q.docTotals(d, biz).t, Q.docStatus(k === 'quotes' ? 'quote' : 'invoice', d, biz).label]));
    else if (k === 'purchases') r = [['Number', 'Date', 'Vendor', 'Category', 'Total', 'Status']].concat(data(k).map(p => [p.no || '', p.date, p.v, p.cat, p.amt, Q.docStatus('purchase', p).label]));
    else r = [['Name', 'Contact person', 'Phone', 'Email', 'GSTIN', 'Address']].concat(data(k).map(c => [c.name, c.cp, c.ph, c.mail, c.gstin, c.addr]));
    Q.ui.download('quoin-' + k + '-' + Q.today() + '.csv', '﻿' + Q.ui.csv(r), 'text/csv;charset=utf-8'); Q.ui.toast('Downloaded.');
  }
})();
