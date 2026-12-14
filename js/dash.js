/* Quoin home (what needs you today) and reports. */
(function () {
  'use strict';
  const Q = window.Q, { h, raw, n, inr } = Q, { $, $$, ic } = Q.ui, store = Q.store;
  Q.views = Q.views || {};
  const biz = () => Q.biz(), T = d => Q.docTotals(d, biz()), bal = d => Math.max(0, T(d).t - Q.paidAmt(d, biz()));
  const counted = list => list.filter(d => !d.nc);

  /* ---------- grouped bar chart (SVG, labelled directly, no colour-only meaning) ---------- */
  function barChart(labels, series) {
    const W = 640, H = 230, L = 8, B = 28, Tp = 16, max = Math.max(1, ...series.flatMap(s => s.values)), cw = (W - L * 2) / labels.length, bw = Math.min(26, (cw - 10) / series.length);
    const grid = [0, .5, 1].map(f => { const y = H - B - f * (H - B - Tp); return `<line x1="${L}" x2="${W - L}" y1="${y}" y2="${y}" stroke="var(--line)" stroke-width="1"/>`; }).join('');
    const bars = labels.map((lb, i) => {
      const x0 = L + i * cw + (cw - bw * series.length - (series.length - 1) * 3) / 2;
      return series.map((s, k) => { const v = s.values[i], hh = v / max * (H - B - Tp), x = x0 + k * (bw + 3), y = H - B - hh; return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw}" height="${Math.max(hh, v ? 2 : 0).toFixed(1)}" rx="4" style="fill:${s.color}"><title>${Q.esc(lb)} · ${Q.esc(s.name)}: ${Q.esc(inr(v))}</title></rect>${v && hh > 18 && labels.length <= 8 ? `<text x="${(x + bw / 2).toFixed(1)}" y="${(y - 5).toFixed(1)}" text-anchor="middle">${Q.esc(Q.compact(v).replace('₹', ''))}</text>` : ''}`; }).join('') + `<text x="${L + i * cw + cw / 2}" y="${H - 8}" text-anchor="middle">${Q.esc(lb)}</text>`;
    }).join('');
    return raw(`<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${Q.esc(series.map(s => s.name).join(' and '))} by month">${grid}${bars}</svg>`);
  }
  Q.barChart = barChart;
  const monthsBack = k => { const now = new Date(); return [...Array(k)].map((_, i) => new Date(now.getFullYear(), now.getMonth() - (k - 1) + i, 1)); };
  const ym = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');

  /* ---------- HOME ---------- */
  Q.views.home = () => {
    Q.setTitle('Dashboard'); const D0 = Q.data(), b = biz(), today = Q.today(), u = store.S.user, hr = new Date().getHours(), A = Q.access, vI = A.canView('invoices'), vQ = A.canView('quotes'), vP = A.canView('purchases');
    const D = { ...D0, quotes: vQ ? D0.quotes : [], invoices: vI ? D0.invoices : [], purchases: vP ? D0.purchases : [] };
    const inv = counted(D.invoices), unpaid = inv.filter(d => bal(d) > 0.5);
    const overdue = unpaid.filter(d => d.due && d.due < today), soon = unpaid.filter(d => d.due && d.due >= today && Q.daysBetween(today, d.due) <= 7), later = unpaid.filter(d => !overdue.includes(d) && !soon.includes(d));
    const sum = a => a.reduce((s, d) => s + bal(d), 0), owed = sum(unpaid), pct = x => owed ? (sum(x) / owed * 100) : 0;
    const month = today.slice(0, 7), recvMonth = inv.filter(d => (d.date || '').startsWith(month)).reduce((a, d) => a + Q.paidAmt(d, b), 0);
    const openQ = D.quotes.filter(d => ['draft', 'sent', 'changes'].includes(Q.docStatus('quote', d, b).key)), openQV = openQ.reduce((a, d) => a + T(d).t, 0);
    const buyMonth = D.purchases.filter(p => (p.date || '').startsWith(month)).reduce((a, p) => a + n(p.amt), 0);

    const todo = [];
    overdue.sort((x, y) => x.due.localeCompare(y.due)).slice(0, 3).forEach(d => todo.push({ tone: 'bad', ic: 'clock', t: d.no + ' is ' + Q.daysBetween(d.due, today) + ' days overdue', s: (d.client || 'Client') + ' · ' + inr(bal(d)) + ' to collect', href: '#/invoices/' + d.id, cta: 'Remind' }));
    D.quotes.filter(d => d.status === 'accepted' && !d.invoiced).slice(0, 3).forEach(d => todo.push({ tone: 'ok', ic: 'check', t: (d.client || 'Client') + ' accepted ' + d.no, s: inr(T(d).t) + ' · ready to invoice', href: '#/quotes/' + d.id, cta: Q.can('invoices') ? 'Invoice' : 'Open' }));
    D.quotes.filter(d => d.status === 'changes').slice(0, 2).forEach(d => todo.push({ tone: 'warn', ic: 'edit', t: (d.client || 'Client') + ' wants changes to ' + d.no, s: ((d.share && d.share.response && d.share.response.note) || 'Open to read their note'), href: '#/quotes/' + d.id, cta: 'Review' }));
    D.quotes.filter(d => d.status === 'sent' && d.sentAt && Q.daysBetween(d.sentAt.slice(0, 10), today) >= 3).slice(0, 2).forEach(d => todo.push({ tone: 'info', ic: 'chat', t: 'No reply yet on ' + d.no, s: 'Sent ' + Q.daysBetween(d.sentAt.slice(0, 10), today) + ' days ago to ' + (d.client || 'client'), href: '#/quotes/' + d.id, cta: 'Follow up' }));
    D.purchases.filter(p => p.status === 'declined').slice(0, 2).forEach(p => todo.push({ tone: 'bad', ic: 'cart', t: (p.v || 'Vendor') + ' declined your order', s: (p.cat || 'Purchase') + ' · ' + inr(p.amt), href: '#/purchases/' + p.id, cta: 'Open' }));
    D.purchases.filter(p => p.warranty && p.warranty.expiry && p.warranty.expiry >= today && Q.daysBetween(today, p.warranty.expiry) <= 30).slice(0, 2).forEach(p => todo.push({ tone: 'warn', ic: 'shield', t: (p.cat || 'Item') + ' warranty ends ' + Q.fmtDate(p.warranty.expiry), s: (p.v || 'Vendor'), href: '#/purchases/' + p.id, cta: 'Open' }));

    const steps = [['Add your business details', !!b.biz && !!(b.ph || b.addr), '#/settings/business'], ['Add a client', D.clients.length > 0, '#/contacts/new'], ['Create a quotation', D.quotes.length + D.invoices.length > 0, '#/quotes/new'], ['Send a link to a client', [...D.quotes, ...D.invoices].some(d => d.share), '#/quotes']];
    const left = A.can('settings.edit') ? steps.filter(s => !s[1]).length : 0;
    const act = [...D.quotes.map(d => ['quote', d]), ...D.invoices.map(d => ['invoice', d])].sort((x, y) => String(y[1].updated || y[1].created || y[1].date).localeCompare(String(x[1].updated || x[1].created || x[1].date))).slice(0, 6);
    const ms = monthsBack(6), labels = ms.map(m => m.toLocaleString('en', { month: 'short' }));
    const invM = ms.map(m => inv.filter(d => (d.date || '').startsWith(ym(m))).reduce((a, d) => a + T(d).t, 0)), colM = ms.map(m => inv.filter(d => (d.date || '').startsWith(ym(m))).reduce((a, d) => a + Q.paidAmt(d, b), 0));
    const edit = Q.can();

    $('#view').innerHTML = h`<div class="page-h"><div><h2>${hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening'}, ${(u.name || '').split(' ')[0]}</h2><p>${Q.bizName()} · ${new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</p></div></div>
      <div class="hero"><section class="owed" aria-label="Money to collect">${!vI ? h`<small>Quotations waiting for a decision</small><div class="big num">${inr(openQV)}</div><small>${openQ.length} open. Accepted ones are ready for the owner or accountant to invoice.</small>` : owed > 0.5 ? h`<small>Waiting to be collected</small><div class="big num">${inr(owed)}</div><div class="split" role="img" aria-label="${inr(sum(overdue))} overdue, ${inr(sum(soon))} due this week, ${inr(sum(later))} later"><i style="width:${pct(overdue)}%;background:#FF7A3D"></i><i style="width:${pct(soon)}%;background:#F4C257"></i><i style="width:${pct(later)}%;background:#3CCFBF"></i></div><div class="legend"><span style="--c:#FF7A3D">Overdue <b>${inr(sum(overdue))}</b></span><span style="--c:#F4C257">Due this week <b>${inr(sum(soon))}</b></span><span style="--c:#3CCFBF">Later <b>${inr(sum(later))}</b></span></div><ul>${unpaid.slice().sort((x, y) => (x.due || '9').localeCompare(y.due || '9')).slice(0, 3).map(d => h`<li><a href="#/invoices/${d.id}"><span>${d.client || d.no}<small>${d.no} · ${d.due ? (d.due < today ? Q.daysBetween(d.due, today) + ' days overdue' : 'due ' + Q.fmtDate(d.due)) : 'no due date'}</small></span><b>${inr(bal(d))}</b></a></li>`)}</ul>` : h`<small>Waiting to be collected</small><div class="big num">${inr(0)}</div><small>${inv.length ? 'You are all paid up. Nice work.' : 'Create an invoice and your balance will show here.'}</small>`}</section>
      <section class="card attn" aria-label="Needs your attention"><h3>Needs your attention</h3>${todo.length ? todo.slice(0, 6).map(x => h`<div class="row"><span class="ic-tile ${x.tone}">${ic(x.ic)}</span><div style="min-width:0"><div class="t" style="font-size:15px">${x.t}</div><div class="s">${x.s}</div></div><a class="btn sec sm" href="${x.href}">${x.cta}</a></div>`) : h`<div class="empty" style="padding:24px 0"><span class="ic-tile tl">${ic('check')}</span><p>Nothing needs you right now. Replies from clients and vendors will show up here.</p></div>`}</section></div>
      ${edit ? h`<div class="quick">${Q.can('quotes') ? h`<a href="#/quotes/new"><span class="ic-tile or">${ic('quote')}</span>New quotation<small>Price a job</small></a>` : ''}${Q.can('invoices') ? h`<a href="#/invoices/new"><span class="ic-tile tl">${ic('invoice')}</span>New invoice<small>Bill a client</small></a>` : ''}${Q.can('purchases') ? h`<a href="#/purchases/new"><span class="ic-tile info">${ic('cart')}</span>New purchase<small>Order from a vendor</small></a>` : ''}${Q.can('clients') ? h`<a href="#/contacts/new"><span class="ic-tile warn">${ic('users')}</span>Add a client<small>Save details once</small></a>` : ''}</div>` : ''}
      ${left && edit ? h`<section class="card" style="margin-bottom:20px"><h3>Get set up <span class="badge or plain">${left} to go</span></h3><div class="checklist">${steps.map(s => s[1] ? h`<div class="done"><span class="tick">${ic('check')}</span><span>${s[0]}</span></div>` : h`<a href="${s[2]}"><span class="tick"></span><span>${s[0]}</span></a>`)}</div></section>` : ''}
      <div class="minis">${vQ ? h`<div class="mini"><small>Quotations open</small><b class="num">${inr(openQV)}</b></div>` : ''}${vI ? h`<div class="mini"><small>Collected this month</small><b class="num">${inr(recvMonth)}</b></div>` : ''}${vP ? h`<div class="mini"><small>Bought this month</small><b class="num">${inr(buyMonth)}</b></div>` : ''}</div>
      <div class="two">${vI ? h`<section class="card"><h3>Last 6 months</h3><div class="legend-inline" style="margin:6px 0 10px"><span style="--c:var(--ink2)">Invoiced</span><span style="--c:var(--tl)">Collected</span></div>${barChart(labels, [{ name: 'Invoiced', values: invM, color: 'var(--ink2)' }, { name: 'Collected', values: colM, color: 'var(--tl)' }])}</section>` : ''}
      <section class="card"><h3>Recent</h3>${act.length ? act.map(([k, d]) => { const s = Q.docStatus(k, d, b); return h`<a class="row" style="padding:10px 0;grid-template-columns:auto 1fr auto" href="#/${Q.META[k].path}/${d.id}"><span class="ic-tile ${Q.META[k].tone}">${ic(Q.META[k].icon)}</span><div style="min-width:0"><div class="t" style="font-size:15px">${d.no}</div><div class="s">${d.client || '—'}</div></div><span class="badge ${s.tone}">${s.label}</span></a>`; }) : h`<p class="sub" style="margin-top:8px">Nothing yet. Your latest quotations and invoices will appear here.</p>`}</section></div>`.s;
  };

  /* ---------- REPORTS ---------- */
  const fyStart = (d) => { const y = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1; return y + '-04-01'; };
  const RANGES = () => {
    const now = new Date(), t = Q.today(), fs = fyStart(now), pfs = (parseInt(fs, 10) - 1) + '-04-01';
    return { month: ['This month', t.slice(0, 7) + '-01', '9999-12-31'], fy: ['This financial year', fs, '9999-12-31'], last: ['Last financial year', pfs, Q.addDays(fs, -1)], all: ['All time', '0000-01-01', '9999-12-31'] };
  };
  let rng = 'fy';
  Q.views.reports = () => {
    Q.setTitle('Analytics'); const D = Q.data(), b = biz(), R = RANGES(), [, from, to] = R[rng], inR = d => (d.date || '') >= from && (d.date || '') <= to;
    const inv = counted(D.invoices).filter(inR), pur = D.purchases.filter(inR), today = Q.today();
    const invoiced = inv.reduce((a, d) => a + T(d).t, 0), got = inv.reduce((a, d) => a + Q.paidAmt(d, b), 0), out = inv.reduce((a, d) => a + bal(d), 0), bought = pur.reduce((a, p) => a + n(p.amt), 0);
    const outGst = inv.reduce((a, d) => a + (d.gst ? T(d).tx : 0), 0), inGst = pur.reduce((a, p) => a + n(p.base != null ? p.base : p.amt) * (1 - n(p.discPct) / 100) * n(p.taxPct) / 100, 0);
    const ageing = [['Not yet due', 0], ['1 to 30 days late', 0], ['31 to 60 days late', 0], ['61 to 90 days late', 0], ['Over 90 days late', 0]].map(x => ({ l: x[0], c: 0, v: 0 }));
    counted(D.invoices).filter(d => bal(d) > 0.5).forEach(d => { const late = d.due ? Q.daysBetween(d.due, today) : 0, k = late <= 0 ? 0 : late <= 30 ? 1 : late <= 60 ? 2 : late <= 90 ? 3 : 4; ageing[k].c++; ageing[k].v += bal(d); });
    const byClient = {}; inv.forEach(d => { const k = d.client || 'Unknown'; byClient[k] = (byClient[k] || 0) + T(d).t; }); const top = Object.entries(byClient).sort((a, c) => c[1] - a[1]).slice(0, 5), topMax = Math.max(1, ...top.map(x => x[1]));
    const byCat = {}; pur.forEach(p => { const k = p.cat || 'Others'; byCat[k] = (byCat[k] || 0) + n(p.amt); }); const cats = Object.entries(byCat).sort((a, c) => c[1] - a[1]), catMax = Math.max(1, ...cats.map(x => x[1]));
    const ms = monthsBack(rng === 'month' ? 1 : 12), labels = ms.map(m => m.toLocaleString('en', { month: 'short' })), counted2 = counted(D.invoices);
    const series = [{ name: 'Invoiced', color: 'var(--ink2)', values: ms.map(m => counted2.filter(d => (d.date || '').startsWith(ym(m))).reduce((a, d) => a + T(d).t, 0)) }, { name: 'Bought', color: 'var(--or)', values: ms.map(m => D.purchases.filter(p => (p.date || '').startsWith(ym(m))).reduce((a, p) => a + n(p.amt), 0)) }];
    $('#view').innerHTML = h`<div class="page-h"><div><h2>Analytics</h2><p>${R[rng][0]}. Copies marked “not counted” are left out.</p></div></div>
      <div class="chips" style="margin-bottom:16px" role="group" aria-label="Period">${Object.entries(R).map(([k, v]) => h`<button class="chip" type="button" data-r="${k}" aria-pressed="${k === rng}">${v[0]}</button>`)}</div>
      <div class="cards4"><div class="mini"><small>Invoiced</small><b class="num">${inr(invoiced)}</b></div><div class="mini"><small>Collected</small><b class="num">${inr(got)}</b></div><div class="mini"><small>Still to collect</small><b class="num">${inr(out)}</b></div><div class="mini"><small>Bought from vendors</small><b class="num">${inr(bought)}</b></div></div>
      <div class="two" style="margin-bottom:20px"><section class="card"><h3>Money in and out</h3><div class="legend-inline" style="margin:6px 0 10px"><span style="--c:var(--ink2)">Invoiced</span><span style="--c:var(--or)">Bought</span></div>${barChart(labels, series)}<p class="sub" style="margin-top:8px">Estimated profit for the period: <b class="num">${inr(invoiced - bought)}</b> (invoiced minus purchases).</p></section>
      <section class="card"><h3>GST estimate</h3><div class="stack" style="margin-top:10px"><div style="display:flex;justify-content:space-between"><span class="muted">GST charged on invoices</span><b class="num">${inr(outGst)}</b></div><div style="display:flex;justify-content:space-between"><span class="muted">GST paid on purchases</span><b class="num">${inr(inGst)}</b></div><div style="display:flex;justify-content:space-between;border-top:2px solid var(--ink);padding-top:10px"><b>Estimated GST to pay</b><b class="num">${inr(outGst - inGst)}</b></div><p class="sub">An estimate from the tax rates you entered. Please confirm with your accountant before filing.</p></div></section></div>
      <div class="two" style="margin-bottom:20px"><section class="card"><h3>Who owes you</h3><div class="tblwrap"><table class="tbl" style="margin-top:8px"><thead><tr><th>Age</th><th class="r">Invoices</th><th class="r">Amount</th></tr></thead><tbody>${ageing.map(a => h`<tr><td>${a.l}</td><td class="r">${a.c}</td><td class="r">${inr(a.v)}</td></tr>`)}</tbody></table></div></section>
      <section class="card"><h3>Top clients</h3>${top.length ? top.map(([k, v]) => h`<div class="hbar"><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${k}</span><span class="tr"><i style="width:${v / topMax * 100}%;background:var(--ink2)"></i></span><b class="num">${Q.compact(v)}</b></div>`) : h`<p class="sub" style="margin-top:8px">No invoices in this period.</p>`}<h3 style="margin-top:18px">Purchases by category</h3>${cats.length ? cats.map(([k, v]) => h`<div class="hbar"><span>${k}</span><span class="tr"><i style="width:${v / catMax * 100}%"></i></span><b class="num">${Q.compact(v)}</b></div>`) : h`<p class="sub" style="margin-top:8px">No purchases in this period.</p>`}</section></div>
      <section class="card"><h3>Download your data</h3><p class="sub">Spreadsheet files you can open in Excel or Google Sheets, or send to your accountant.</p><div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:12px"><button class="btn sec" data-csv="invoices" type="button">${ic('download')}Invoices</button><button class="btn sec" data-csv="purchases" type="button">${ic('download')}Purchases</button><button class="btn sec" data-csv="clients" type="button">${ic('download')}Clients</button><button class="btn sec" data-csv="vendors" type="button">${ic('download')}Vendors</button></div></section>`.s;
    $$('[data-r]').forEach(c => c.onclick = () => { rng = c.dataset.r; Q.views.reports(); });
    $$('[data-csv]').forEach(c => c.onclick = () => exportCsv(c.dataset.csv, inR));
  };
  function exportCsv(kind, inR) {
    const D = Q.data(), b = biz(); let rows;
    if (kind === 'invoices') rows = [['Number', 'Date', 'Due', 'Client', 'GSTIN', 'Subtotal', 'Discount', 'GST', 'Total', 'Received', 'Balance', 'Status']].concat(D.invoices.filter(inR).map(d => { const t = T(d); return [d.no, d.date, d.due || '', d.client, d.contactGstin || '', t.s, t.ds, t.tx, t.t, Q.paidAmt(d, b), bal(d), Q.docStatus('invoice', d, b).label + (d.nc ? ' (copy, not counted)' : '')]; }));
    else if (kind === 'purchases') rows = [['Number', 'Date', 'Vendor', 'Category', 'Description', 'Amount before tax', 'Discount %', 'Tax %', 'Total', 'Status']].concat(D.purchases.filter(inR).map(p => [p.no || '', p.date, p.v, p.cat, p.desc || '', p.base != null ? p.base : p.amt, p.discPct || 0, p.taxPct || 0, p.amt, Q.docStatus('purchase', p).label]));
    else rows = [['Name', 'Category', 'Contact person', 'Phone', 'Email', 'GSTIN', 'Address']].concat(D[kind].map(c => [c.name, c.cat, c.cp, c.ph, c.mail, c.gstin, c.addr]));
    Q.ui.download('quoin-' + kind + '-' + Q.today() + '.csv', '﻿' + Q.ui.csv(rows), 'text/csv;charset=utf-8'); Q.ui.toast('Downloaded ' + kind + '.');
  }
})();
