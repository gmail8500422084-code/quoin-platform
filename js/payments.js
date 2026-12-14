/* Quoin payments: Billing (money in), GST (monthly, with filed marker) and TDS. Figures are estimates to help prepare returns. */
(function () {
  'use strict';
  const Q = window.Q, { h, n, inr } = Q, { $, $$, ic } = Q.ui, store = Q.store;
  const st = { tab: 'billing', fy: null };
  const D = () => Q.data(), biz = () => Q.biz(), T = d => Q.docTotals(d, biz());
  const counted = a => a.filter(d => !d.nc), pad = x => String(x).padStart(2, '0');
  const fyOf = iso => { const x = new Date(iso + 'T00:00:00'); return x.getMonth() >= 3 ? x.getFullYear() : x.getFullYear() - 1; };
  const inFy = (iso, y) => !!iso && iso >= y + '-04-01' && iso <= (y + 1) + '-03-31';
  const fyLabel = y => 'FY ' + y + '-' + String(y + 1).slice(2);
  const TABS = [['billing', 'Billing'], ['gst', 'GST'], ['tds', 'TDS']];
  const monthName = key => new Date(key + '-01T00:00:00').toLocaleString('en-IN', { month: 'long', year: 'numeric' });
  const quarter = iso => { const m = new Date(iso + 'T00:00:00').getMonth(); return 'Q' + (m >= 3 && m <= 5 ? 1 : m >= 6 && m <= 8 ? 2 : m >= 9 ? 3 : 4); };
  const kpi = (l, v, tone) => h`<div class="mini"><small>${l}</small><b class="num" ${tone ? h`style="color:var(--${tone})"` : ''}>${v}</b></div>`;
  const note = t => h`<div class="alert info" style="margin-top:14px">${ic('alert')}<span>${t}</span></div>`;

  Q.views.payments = rest => {
    Q.setTitle('Payments'); if (rest && TABS.some(t => t[0] === rest[0])) st.tab = rest[0]; if (st.fy == null) st.fy = fyOf(Q.today());
    const body = st.tab === 'gst' ? gst() : st.tab === 'tds' ? tds() : billing(), cy = fyOf(Q.today());
    $('#view').innerHTML = h`<div class="page-h"><div><h2>Payments</h2><p>Money in, GST and TDS in one place.</p></div></div>
      <div class="chips" role="group" aria-label="Section" style="margin-bottom:14px">${TABS.map(t => h`<button class="chip" type="button" data-tab="${t[0]}" aria-pressed="${st.tab === t[0]}">${t[1]}</button>`)}</div>
      ${st.tab !== 'billing' ? h`<div class="chips" role="group" aria-label="Financial year" style="margin-bottom:16px">${[cy, cy - 1, cy - 2].map(y => h`<button class="chip" type="button" data-fy="${y}" aria-pressed="${st.fy === y}">${fyLabel(y)}</button>`)}</div>` : ''}
      ${body.html}`.s;
    $$('[data-tab]').forEach(b => b.onclick = () => { st.tab = b.dataset.tab; Q.views.payments([]); });
    $$('[data-fy]').forEach(b => b.onclick = () => { st.fy = +b.dataset.fy; Q.views.payments([]); });
    body.bind();
  };

  /* ---------- Billing ---------- */
  function billing() {
    const inv = counted(D().invoices), today = Q.today(), b = biz(), pend = [], got = [];
    inv.forEach(d => Q.payments(d, b).forEach((p, i) => { const r = { d, p, i }; if (p.paid) got.push(r); else if (p.amt > 0.5) pend.push(r); }));
    pend.sort((a, c) => (a.d.due || '9999').localeCompare(c.d.due || '9999')); got.sort((a, c) => (c.p.paidOn || '').localeCompare(a.p.paidOn || ''));
    const total = inv.reduce((a, d) => a + T(d).t, 0), recv = inv.reduce((a, d) => a + Q.paidAmt(d, b), 0), toCollect = Math.max(0, total - recv);
    const late = pend.filter(r => r.d.due && r.d.due < today), lateAmt = late.reduce((a, r) => a + r.p.amt, 0);
    const phone = d => { const c = D().clients.find(x => (x.name || '').toLowerCase() === (d.client || '').toLowerCase()); return c && c.ph; };
    const row = (r, isPend) => { const { d, p } = r, od = isPend && d.due && d.due < today;
      return h`<div class="row stack-m"><span class="lead"><span class="ic-tile ${isPend ? (od ? 'bad' : 'warn') : 'ok'}">${ic(isPend ? 'clock' : 'check')}</span><div><div class="t"><span><a href="#/invoices/${d.id}">${d.no}</a> · ${p.n}</span>${od ? h` <span class="badge bad">Overdue</span>` : ''}</div><div class="s">${d.client || 'No client'} · ${isPend ? (d.due ? 'Due ' + Q.fmtDate(d.due) : 'No due date') : 'Received ' + (p.paidOn ? Q.fmtDate(p.paidOn) : '')}</div></div></span>
        <div class="amt num">${inr(p.amt)}${isPend ? h`<div style="margin-top:6px;display:flex;gap:6px;justify-content:flex-end"><a class="btn sec sm" target="_blank" rel="noopener" href="${Q.waLink(phone(d) || '', 'Hello ' + (d.client || '') + ', a gentle reminder: ' + p.n + ' of ' + inr(p.amt) + ' for invoice ' + d.no + ' is pending. Thank you.')}">Remind</a><button class="btn sm" type="button" data-edit data-mp="${d.id}:${r.i}">Mark paid</button></div>` : ''}</div></div>`; };
    return { html: h`<div class="minis two">${kpi('Invoiced', inr(total))}${kpi('Received', inr(recv), 'ok')}${kpi('Still to collect', inr(toCollect))}${kpi('Overdue', inr(lateAmt), lateAmt > 0.5 ? 'bad' : '')}</div>
      <h3 style="margin:18px 0 8px">Waiting to be paid</h3>${pend.length ? h`<div class="list">${pend.map(r => row(r, true))}</div>` : h`<div class="list"><div class="empty"><p>Nothing is waiting. Every invoice part is paid.</p></div></div>`}
      <h3 style="margin:22px 0 8px">Received</h3>${got.length ? h`<div class="list">${got.slice(0, 15).map(r => row(r, false))}</div>` : h`<div class="list"><div class="empty"><p>No payments received yet.</p></div></div>`}
      ${note('Split an invoice into parts (advance, balance) in the invoice editor. Amounts are in rupees.')}`,
      bind() { $$('[data-mp]').forEach(btn => btn.onclick = () => { if (!Q.guardWrite('payments')) return; const [id, i] = btn.dataset.mp.split(':'), d = D().invoices.find(x => x.id === id); if (!d) return; const p = d.pay[+i]; p.paid = true; p.paidOn = Q.today(); store.touch(); Q.ui.toast(d.no + ' · ' + p.n + ' marked paid.'); Q.views.payments([]); }); } };
  }

  /* ---------- GST ---------- */
  function months(y) { return Array.from({ length: 12 }, (_, i) => { const m = (3 + i) % 12, yr = y + (3 + i >= 12 ? 1 : 0); return yr + '-' + pad(m + 1); }); }
  const inputGst = p => n(p.base != null ? p.base : p.amt) * (1 - n(p.discPct) / 100) * n(p.taxPct) / 100;
  function gst() {
    const w = store.ws(), filed = (w && w.data.gstFiled) || {}, today = Q.today(), y = st.fy, list = months(y);
    const rows = list.map(key => {
      const inv = counted(D().invoices).filter(d => (d.date || '').startsWith(key)), pur = D().purchases.filter(p => (p.date || '').startsWith(key));
      const taxable = inv.reduce((a, d) => a + (T(d).s - T(d).ds), 0), out = inv.reduce((a, d) => a + (d.gst ? T(d).tx : 0), 0), inn = pur.reduce((a, p) => a + inputGst(p), 0);
      const [yy, mm] = key.split('-').map(Number), nx = mm === 12 ? (yy + 1) + '-01' : yy + '-' + pad(mm + 1), g1 = nx + '-11', g3 = nx + '-20', f = filed[key];
      return { key, inv, pur, taxable, out, inn, net: out - inn, f, g1, g3, active: inv.length || pur.length };
    });
    const tOut = rows.reduce((a, r) => a + r.out, 0), tIn = rows.reduce((a, r) => a + r.inn, 0), pending = rows.filter(r => r.inv.length && !r.f).length;
    const card = r => { const badge = r.f ? h`<span class="badge ok">Filed ${Q.fmtDate(r.f.at)}</span>` : !r.active ? h`<span class="badge muted plain">No activity</span>` : today > r.g3 ? h`<span class="badge bad">Not filed, past 20th</span>` : h`<span class="badge info">Not filed</span>`;
      return h`<details class="card" style="margin-bottom:10px"><summary style="cursor:pointer;display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center"><b>${monthName(r.key)}</b><span style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">${badge}<span class="num">${inr(r.out)} collected</span></span></summary>
        <div style="margin-top:12px;display:grid;gap:8px"><div class="sub">${r.inv.length} invoice${r.inv.length === 1 ? '' : 's'} · taxable ${inr(r.taxable)} · GST on sales ${inr(r.out)} · GST on purchases (estimate) ${inr(r.inn)} · <b>${r.net >= 0 ? 'Estimated to pay ' + inr(r.net) : 'Estimated credit ' + inr(-r.net)}</b></div>
        <div class="sub">Usual due dates: GSTR-1 on ${Q.fmtDate(r.g1)}, GSTR-3B on ${Q.fmtDate(r.g3)}. Check the GST portal, as dates can change.</div>
        ${r.inv.length ? h`<div class="list">${r.inv.map(d => h`<a class="row" href="#/invoices/${d.id}"><span class="lead"><span class="ic-tile ${r.f ? 'ok' : 'info'}">${ic('invoice')}</span><div><div class="t">${d.no} <span class="badge ${r.f ? 'ok' : 'info'}">${r.f ? 'GST filed' : 'Not filed'}</span></div><div class="s">${d.client || 'No client'} · GST ${inr(d.gst ? T(d).tx : 0)}</div></div></span><div class="amt num">${inr(T(d).t)}</div></a>`)}</div>` : ''}
        <div>${r.f ? h`<button class="btn sec" type="button" data-edit data-unfile="${r.key}">Undo filed mark</button>` : r.inv.length || r.pur.length ? h`<button class="btn" type="button" data-edit data-file="${r.key}">${ic('check')}Mark ${monthName(r.key)} as filed</button>` : ''}</div></div></details>`; };
    return { html: h`<div class="minis">${kpi('GST on sales', inr(tOut))}${kpi('GST on purchases', inr(tIn))}${kpi(tOut - tIn >= 0 ? 'Estimated to pay' : 'Estimated credit', inr(Math.abs(tOut - tIn)))}</div>
      ${pending ? h`<div class="alert warn" style="margin-bottom:14px">${ic('alert')}<span>${pending} month${pending === 1 ? ' has' : 's have'} invoices not yet marked as filed.</span></div>` : ''}
      ${rows.filter(r => r.active || r.f).map(card)}${rows.some(r => r.active || r.f) ? '' : h`<div class="list"><div class="empty"><p>No invoices or purchases in ${fyLabel(y)} yet.</p></div></div>`}
      <div class="actions" style="margin-top:14px"><button class="btn sec" type="button" id="gCsv">${ic('download')}Download for your CA (CSV)</button></div>
      ${note('These figures are estimates worked out from your records, to help you prepare returns. Quoin does not file with the GST portal. Purchase credit assumes every purchase is eligible. Please confirm with your CA.')}`,
      bind() {
        $$('[data-file]').forEach(b => b.onclick = async () => { if (!Q.guardWrite('payments')) return; const key = b.dataset.file; if (!await Q.ui.confirm({ title: 'Mark ' + monthName(key) + ' as filed?', body: 'Use this after you have filed your GST returns for the month. Its invoices will show "GST filed".', ok: 'Mark as filed' })) return; const w2 = store.ws(); w2.data.gstFiled = w2.data.gstFiled || {}; w2.data.gstFiled[key] = { at: Q.today() }; store.touch(); Q.views.payments([]); });
        $$('[data-unfile]').forEach(b => b.onclick = () => { if (!Q.guardWrite('payments')) return; const w2 = store.ws(); delete w2.data.gstFiled[b.dataset.unfile]; store.touch(); Q.views.payments([]); });
        $('#gCsv').onclick = () => { const out = [['Month', 'Invoice', 'Date', 'Client', 'GSTIN', 'Taxable value', 'GST', 'Total', 'GST filed']]; rows.forEach(r => r.inv.forEach(d => { const t = T(d); out.push([r.key, d.no, d.date, d.client, d.contactGstin || '', Q.round2(t.s - t.ds), d.gst ? t.tx : 0, t.t, r.f ? 'Yes, ' + r.f.at : 'No']); })); Q.ui.download('quoin-gst-' + y + '-' + (y + 1) + '.csv', '﻿' + Q.ui.csv(out), 'text/csv;charset=utf-8'); Q.ui.toast('Downloaded.'); };
      } };
  }

  /* ---------- TDS ---------- */
  function tds() {
    const y = st.fy, today = Q.today(), b = biz();
    const inv = counted(D().invoices).filter(d => inFy(d.date, y) && Q.tdsOf(d, b).amt > 0), pur = D().purchases.filter(p => inFy(p.date, y) && p.tds && n(p.tds.rate) > 0);
    const pBase = p => Q.round2(n(p.base != null ? p.base : p.amt) * (1 - n(p.discPct) / 100)), pAmt = p => Q.round2(pBase(p) * n(p.tds.rate) / 100);
    const dueDep = iso => { const x = new Date(iso + 'T00:00:00'), m = x.getMonth(), yr = x.getFullYear(); return m === 2 ? yr + '-04-30' : (m === 11 ? (yr + 1) + '-01' : yr + '-' + pad(m + 2)) + '-07'; };
    const cut = inv.reduce((a, d) => a + Q.tdsOf(d, b).amt, 0), certPending = inv.filter(d => !d.tds.cert).reduce((a, d) => a + Q.tdsOf(d, b).amt, 0), owe = pur.reduce((a, p) => a + pAmt(p), 0), notDep = pur.filter(p => !p.tds.done).reduce((a, p) => a + pAmt(p), 0);
    return { html: h`<div class="minis two">${kpi('Deducted by clients', inr(cut))}${kpi('Certificates pending', inr(certPending), certPending > 0.5 ? 'warn' : '')}${kpi('You deducted from vendors', inr(owe))}${kpi('Still to deposit', inr(notDep), notDep > 0.5 ? 'bad' : '')}</div>
      <h3 style="margin:18px 0 4px">Deducted by your clients</h3><p class="sub" style="margin-bottom:8px">Credit you can claim. Tick when you have the TDS certificate or see it in Form 26AS.</p>
      ${inv.length ? h`<div class="list">${inv.map(d => { const x = Q.tdsOf(d, b); return h`<div class="row stack-m"><span class="lead"><span class="ic-tile info">${ic('invoice')}</span><div><div class="t"><span><a href="#/invoices/${d.id}">${d.no}</a> · ${d.tds.sec && d.tds.sec !== 'other' ? d.tds.sec : 'TDS'} @ ${x.rate}%</span></div><div class="s">${d.client || 'No client'} · ${quarter(d.date)} · on ${inr(x.base)}</div></div></span><div class="amt num">${inr(x.amt)}<label class="check" style="justify-content:flex-end;margin-top:4px"><input type="checkbox" data-edit data-cert="${d.id}" ${d.tds.cert ? 'checked' : ''}><span>Certificate received</span></label></div></div>`; })}</div>` : h`<div class="list"><div class="empty"><p>No invoice has TDS in ${fyLabel(y)}. Add it in the invoice editor under TDS.</p></div></div>`}
      <h3 style="margin:22px 0 4px">TDS you deduct from vendors</h3><p class="sub" style="margin-bottom:8px">Deposit by the 7th of the next month (30 April for March). Tick when deposited.</p>
      ${pur.length ? h`<div class="list">${pur.map(p => { const late = !p.tds.done && today > dueDep(p.date); return h`<div class="row stack-m"><span class="lead"><span class="ic-tile ${p.tds.done ? 'ok' : late ? 'bad' : 'warn'}">${ic('cart')}</span><div><div class="t"><span><a href="#/purchases/${p.id}">${p.no || 'Purchase'}</a> · ${p.tds.sec && p.tds.sec !== 'other' ? p.tds.sec : 'TDS'} @ ${p.tds.rate}%</span>${late ? h` <span class="badge bad">Deposit overdue</span>` : ''}</div><div class="s">${p.v || 'Vendor'} · ${quarter(p.date)} · deposit by ${Q.fmtDate(dueDep(p.date))}</div></div></span><div class="amt num">${inr(pAmt(p))}<label class="check" style="justify-content:flex-end;margin-top:4px"><input type="checkbox" data-edit data-dep="${p.id}" ${p.tds.done ? 'checked' : ''}><span>Deposited</span></label></div></div>`; })}</div>` : h`<div class="list"><div class="empty"><p>No purchase has TDS in ${fyLabel(y)}. Add it when you create a purchase.</p></div></div>`}
      ${note('TDS rates and thresholds change. The rates offered here are common starting points you can edit. Please confirm with your CA. Quoin does not file TDS returns.')}`,
      bind() {
        $$('[data-cert]').forEach(c => c.onchange = () => { if (!Q.guardWrite('payments')) { c.checked = !c.checked; return; } const d = D().invoices.find(x => x.id === c.dataset.cert); if (d) { d.tds.cert = c.checked; store.touch(); Q.views.payments([]); } });
        $$('[data-dep]').forEach(c => c.onchange = () => { if (!Q.guardWrite('payments')) { c.checked = !c.checked; return; } const p = D().purchases.find(x => x.id === c.dataset.dep); if (p) { p.tds.done = c.checked; store.touch(); Q.views.payments([]); } });
      } };
  }
})();
