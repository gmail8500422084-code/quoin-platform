/* Quoin shared library: escaping, money, dates, totals, numbering, paper documents.
   Used by the app (index.html) and the public client/vendor page (share.html). */
(function () {
  'use strict';
  const Q = (window.Q = window.Q || {});

  /* ---------- safe HTML templating ----------------------------------
     h`<b>${userText}</b>` escapes every interpolation automatically.
     Wrap trusted markup with raw(). Nested h`` results and arrays compose. */
  class Raw { constructor(s) { this.s = String(s == null ? '' : s); } toString() { return this.s; } }
  const MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => MAP[c]);
  const part = v => v instanceof Raw ? v.s : Array.isArray(v) ? v.map(part).join('') : v === false || v == null ? '' : esc(v);
  const raw = s => new Raw(s);
  function h(strings, ...vals) {
    let o = '';
    strings.forEach((s, i) => { o += s; if (i < vals.length) o += part(vals[i]); });
    return new Raw(o);
  }
  Object.assign(Q, { Raw, esc, raw, h });

  /* ---------- URL safety -------------------------------------------- */
  Q.safeImg = u => /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(u || '') ? u : '';
  Q.gmailLink = (to, subject, body) => 'https://mail.google.com/mail/?view=cm&fs=1&to=' + encodeURIComponent(to || '') + '&su=' + encodeURIComponent(subject || '') + '&body=' + encodeURIComponent(body || '');
  Q.safeHref = u => /^(https?:|mailto:|tel:|upi:)/i.test(u || '') ? u : '#';

  /* ---------- numbers & money --------------------------------------- */
  const n = v => { const x = parseFloat(v); return Number.isFinite(x) ? x : 0; };
  Q.n = n;
  Q.round2 = x => Math.round((x + Number.EPSILON) * 100) / 100;
  Q.inr = (v, fixed) => { const x = Q.round2(n(v)); return '₹' + x.toLocaleString('en-IN', fixed || x % 1 ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : { maximumFractionDigits: 0 }); };
  Q.compact = v => {
    const x = n(v), a = Math.abs(x);
    if (a >= 1e7) return '₹' + (x / 1e7).toFixed(2).replace(/\.?0+$/, '') + ' Cr';
    if (a >= 1e5) return '₹' + (x / 1e5).toFixed(2).replace(/\.?0+$/, '') + ' L';
    return Q.inr(x);
  };

  const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  const below100 = x => x < 20 ? ONES[x] : TENS[Math.floor(x / 10)] + (x % 10 ? ' ' + ONES[x % 10] : '');
  const below1000 = x => (x >= 100 ? ONES[Math.floor(x / 100)] + ' Hundred' + (x % 100 ? ' ' : '') : '') + (x % 100 ? below100(x % 100) : '');
  function intWords(x) {
    if (x === 0) return 'Zero';
    const parts = [], cr = Math.floor(x / 1e7), lk = Math.floor(x / 1e5) % 100, th = Math.floor(x / 1e3) % 100, rest = x % 1000;
    if (cr) parts.push(intWords(cr) + ' Crore');
    if (lk) parts.push(below100(lk) + ' Lakh');
    if (th) parts.push(below100(th) + ' Thousand');
    if (rest) parts.push(below1000(rest));
    return parts.join(' ');
  }
  /** 123456.5 → "Rupees One Lakh Twenty Three Thousand Four Hundred Fifty Six and Fifty Paise Only" */
  Q.amountWords = v => {
    const t = Math.round(Math.abs(n(v)) * 100), r = Math.floor(t / 100), p = t % 100;
    if (r > 9999999999) return '';
    return 'Rupees ' + intWords(r) + (p ? ' and ' + below100(p) + ' Paise' : '') + ' Only';
  };

  /* ---------- dates -------------------------------------------------- */
  const pad = x => String(x).padStart(2, '0');
  Q.today = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  Q.addDays = (iso, days) => { const d = new Date((iso || Q.today()) + 'T00:00:00'); d.setDate(d.getDate() + days); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  Q.fmtDate = iso => { if (!iso) return '—'; const d = new Date(iso.length > 10 ? iso : iso + 'T00:00:00'); return isNaN(d) ? iso : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }); };
  Q.daysBetween = (a, b) => Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 86400000);
  Q.ago = iso => {
    const s = (Date.now() - new Date(iso).getTime()) / 1000;
    if (s < 60) return 'just now'; if (s < 3600) return Math.floor(s / 60) + ' min ago';
    if (s < 86400) return Math.floor(s / 3600) + ' h ago'; if (s < 604800) return Math.floor(s / 86400) + ' d ago';
    return Q.fmtDate(String(iso).slice(0, 10));
  };

  /* ---------- ids & misc --------------------------------------------- */
  Q.uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'id-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10));
  Q.debounce = (fn, ms) => { let t; const f = (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; f.flush = () => { clearTimeout(t); fn(); }; return f; };
  Q.clone = x => JSON.parse(JSON.stringify(x));
  Q.digits = s => String(s || '').replace(/\D/g, '');
  Q.validGSTIN = v => /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(String(v || '').trim().toUpperCase());
  Q.validEmail = v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v || '').trim());
  /** wa.me link; assumes India (+91) when a 10-digit number is given */
  Q.waLink = (phone, text) => {
    let d = Q.digits(phone); if (d.length === 10) d = '91' + d;
    return 'https://wa.me/' + d + '?text=' + encodeURIComponent(text || '');
  };

  /* ---------- formula engine (arithmetic only, no eval) -------------- */
  function calcExpression(expression, values) {
    const src = String(expression || '').replace(/[A-Za-z_][A-Za-z0-9_]*/g, k => Object.prototype.hasOwnProperty.call(values, k) ? '(' + String(n(values[k])) + ')' : k);
    if (!/^[0-9+\-*/().\s]+$/.test(src)) return NaN;
    const tokens = src.match(/\d+(?:\.\d+)?|\.\d+|[()+\-*/]/g) || []; let at = 0;
    const factor = () => { const t = tokens[at++]; if (t === '(') { const v = expr(); if (tokens[at++] !== ')') throw Error('paren'); return v; } if (t === '-') return -factor(); if (t === '+') return factor(); const x = Number(t); if (!Number.isFinite(x)) throw Error('num'); return x; };
    const term = () => { let v = factor(); while (tokens[at] === '*' || tokens[at] === '/') { const op = tokens[at++], r = factor(); v = op === '*' ? v * r : (r === 0 ? 0 : v / r); } return v; };
    const expr = () => { let v = term(); while (tokens[at] === '+' || tokens[at] === '-') { const op = tokens[at++], r = term(); v = op === '+' ? v + r : v - r; } return v; };
    try { const r = expr(); return at === tokens.length && Number.isFinite(r) ? r : NaN; } catch (e) { return NaN; }
  }
  Q.calcExpression = calcExpression;

  /* ---------- document maths ----------------------------------------- */
  /** cfg = business profile (amountFormula, customFields). */
  Q.itemAmount = (i, cfg) => {
    const f = (cfg && cfg.amountFormula) || '';
    if (f) { const r = calcExpression(f, { w: i.w, h: i.h, r: i.r, q: i.q, ...(i.custom || {}) }); return Number.isFinite(r) ? r : 0; }
    return i.u === 'sqft' ? n(i.w) * n(i.h) * n(i.r) * n(i.q) : n(i.r) * n(i.q);
  };
  Q.docTotals = (d, cfg) => {
    const s = (d.items || []).reduce((a, i) => a + Q.itemAmount(i, cfg), 0), ds = s * n(d.disc) / 100,
      tx = (s - ds) * (d.gst ? n(d.tax) : 0) / 100, t = s - ds + tx;
    return { s: Q.round2(s), ds: Q.round2(ds), tx: Q.round2(tx), t: Q.round2(t) };
  };
  /* GST state codes (first two digits of a GSTIN). */
  Q.STATES = { '01': 'Jammu & Kashmir', '02': 'Himachal Pradesh', '03': 'Punjab', '04': 'Chandigarh', '05': 'Uttarakhand', '06': 'Haryana', '07': 'Delhi', '08': 'Rajasthan', '09': 'Uttar Pradesh', '10': 'Bihar', '11': 'Sikkim', '12': 'Arunachal Pradesh', '13': 'Nagaland', '14': 'Manipur', '15': 'Mizoram', '16': 'Tripura', '17': 'Meghalaya', '18': 'Assam', '19': 'West Bengal', '20': 'Jharkhand', '21': 'Odisha', '22': 'Chhattisgarh', '23': 'Madhya Pradesh', '24': 'Gujarat', '26': 'Dadra & Nagar Haveli and Daman & Diu', '27': 'Maharashtra', '29': 'Karnataka', '30': 'Goa', '31': 'Lakshadweep', '32': 'Kerala', '33': 'Tamil Nadu', '34': 'Puducherry', '35': 'Andaman & Nicobar', '36': 'Telangana', '37': 'Andhra Pradesh', '38': 'Ladakh', '97': 'Other territory' };
  const stateOf = g => { const c = String(g || '').trim().slice(0, 2); return Q.STATES[c] ? c : ''; };
  /** Place of supply and whether tax is CGST+SGST (same state) or IGST (another state). Unknown states count as same state. */
  Q.gstSplit = (d, cfg) => {
    const T = Q.docTotals(d, cfg), from = stateOf(cfg && cfg.gst), to = (d.pos && Q.STATES[d.pos]) ? d.pos : stateOf(d.contactGstin);
    const inter = !!(from && to && from !== to), half = Q.round2(T.tx / 2);
    return { inter, from, to, place: to ? to + ' - ' + Q.STATES[to] : '', cgst: inter ? 0 : half, sgst: inter ? 0 : Q.round2(T.tx - half), igst: inter ? T.tx : 0, half: n(d.tax) / 2 };
  };
  /* Payment parts are fixed rupee amounts. A part marked `auto` is the balance: whatever is left of the total.
     Older records stored a percentage (`pct`); those still work. */
  Q.payments = (d, cfg) => {
    const t = Q.docTotals(d, cfg).t;
    const list = (d.pay || []).map(p => ({ ...p, amt: p.auto ? null : (p.amt != null ? Q.round2(n(p.amt)) : Q.round2(t * n(p.pct) / 100)) }));
    const used = list.reduce((a, p) => a + (p.amt || 0), 0);
    list.forEach(p => { if (p.amt === null) p.amt = Math.max(0, Q.round2(t - used)); });
    return list;
  };
  /* TDS the client deducts from an invoice. Charged on the taxable value (before GST). */
  Q.TDS_SECTIONS = [['194C', 'Contractor / work contract', 2], ['194J', 'Professional or technical fees', 10], ['194H', 'Commission or brokerage', 2], ['194Q', 'Purchase of goods', 0.1], ['194I', 'Rent', 10], ['194A', 'Interest', 10], ['other', 'Other', 0]];
  Q.tdsOf = (d, cfg) => {
    const t = d && d.tds, rate = t ? n(t.rate) : 0; if (!(rate > 0)) return { rate: 0, base: 0, amt: 0 };
    const T = Q.docTotals(d, cfg), base = Q.round2(T.s - T.ds); return { rate, base, amt: Q.round2(base * rate / 100) };
  };
  Q.paidAmt = (d, cfg) => Q.round2(Q.payments(d, cfg).filter(p => p.paid).reduce((a, p) => a + p.amt, 0));

  /** Status chip for any document. Returns {key,label,tone}. */
  Q.docStatus = (kind, d, cfg) => {
    if (kind === 'quote') {
      const m = { draft: ['Draft', 'muted'], sent: ['Sent', 'info'], accepted: ['Accepted', 'ok'], declined: ['Declined', 'bad'], changes: ['Changes requested', 'warn'] };
      const k = m[d.status] ? d.status : 'draft'; return { key: k, label: m[k][0], tone: m[k][1] };
    }
    if (kind === 'purchase') {
      const m = { ordered: ['Ordered', 'info'], acknowledged: ['Vendor confirmed', 'ok'], declined: ['Vendor declined', 'bad'], received: ['Received', 'ok'], paid: ['Paid', 'ok'] };
      const k = m[d.status] ? d.status : 'received'; return { key: k, label: m[k][0], tone: m[k][1] };
    }
    const t = Q.docTotals(d, cfg).t, p = Q.paidAmt(d, cfg);
    if (t > 0 && p >= t - 0.005) return { key: 'paid', label: 'Paid', tone: 'ok' };
    if (d.due && d.due < Q.today()) return { key: 'overdue', label: 'Overdue', tone: 'bad' };
    if (p > 0) return { key: 'partial', label: 'Part paid', tone: 'warn' };
    return { key: 'unpaid', label: 'Unpaid', tone: 'info' };
  };

  /** Next document number: prefix + highest existing sequence + 1 (never re-uses a number). */
  Q.nextNumber = (prefix, docs) => {
    const re = new RegExp('^' + String(prefix).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(\\d+)$');
    let max = 0; (docs || []).forEach(d => { const m = re.exec(d.no || ''); if (m) max = Math.max(max, parseInt(m[1], 10)); });
    return prefix + String(max + 1).padStart(3, '0');
  };

  /* ---------- paper documents (preview, print, public page) ---------- */
  const lines = arr => arr.filter(Boolean);
  const brand = biz => {
    const logo = Q.safeImg(biz.logo);
    return h`<div class="p-brand">${logo ? h`<img src="${logo}" alt="">` : h`<span class="p-mark">${(biz.biz || 'Q')[0].toUpperCase()}</span>`}<div><h2>${biz.biz || 'Your business'}</h2><p>${biz.addr}</p><p>${lines([biz.gst && 'GSTIN ' + biz.gst, biz.ph, biz.em]).join('  ·  ')}</p></div></div>`;
  };

  /** kind: 'quote' | 'invoice'. opts.contact overrides party details. */
  Q.paperDoc = (kind, d, biz) => {
    biz = biz || {};
    const isQ = kind === 'quote', T = Q.docTotals(d, biz), pays = Q.payments(d, biz), paid = Q.paidAmt(d, biz);
    const cfs = Array.isArray(biz.customFields) ? biz.customFields : [];
    const hasHsn = (d.items || []).some(i => i.hsn), G = Q.gstSplit(d, biz);
    const party = lines([d.contactAddr, d.contactGstin && 'GSTIN ' + d.contactGstin, d.contactCp && 'Attn: ' + d.contactCp, d.contactPh, d.contactEmail]);
    const rows = (d.items || []).map((it, idx) => {
      const extra = cfs.map(f => (it.custom && it.custom[f.key] !== undefined && it.custom[f.key] !== '') ? f.label + ': ' + it.custom[f.key] : '').filter(Boolean).join('  ·  ');
      const size = biz.amountFormula ? '' : it.u === 'sqft' ? h`${n(it.w)} × ${n(it.h)} ft<br><small>${Q.round2(n(it.w) * n(it.h))} sqft</small>` : 'piece';
      const sizeTxt = !biz.amountFormula && it.u === 'sqft' ? n(it.w) + ' × ' + n(it.h) + ' ft · ' + Q.round2(n(it.w) * n(it.h)) + ' sqft' : '';
      return h`<tr><td class="c">${idx + 1}</td><td>${it.d || '—'}${sizeTxt ? h`<small class="sm-only">${sizeTxt}</small>` : ''}${extra ? h`<br><small>${extra}</small>` : ''}</td>${hasHsn ? h`<td>${it.hsn || ''}</td>` : ''}<td class="sz">${size}</td><td class="r">${n(it.q)}</td><td class="r">${Q.inr(it.r, 1)}</td><td class="r">${Q.inr(Q.itemAmount(it, biz), 1)}</td></tr>`;
    });
    const bank = lines([biz.bankName && 'Bank: ' + biz.bankName, biz.bankAcc && 'A/c: ' + biz.bankAcc, biz.bankIfsc && 'IFSC: ' + biz.bankIfsc, biz.upi && 'UPI: ' + biz.upi]);
    return h`<article class="paper" data-kind="${kind}">
      <i class="qc tl"></i><i class="qc br"></i>
      <header class="p-head">${brand(biz)}<div class="p-type"><span>${isQ ? 'Quotation' : d.gst ? 'Tax invoice' : 'Invoice'}</span><b>${d.no || ''}</b><small>${d.rev ? 'Revision ' + d.rev : ''}</small></div></header>
      <section class="p-parties">
        <div><small>${isQ ? 'Prepared for' : 'Billed to'}</small><h3>${d.client || '—'}</h3>${party.length ? h`<p>${party.map(x => h`${x}<br>`)}</p>` : ''}</div>
        <div class="p-meta"><div><span>Date</span><b>${Q.fmtDate(d.date)}</b></div>${d.due ? h`<div><span>${isQ ? 'Valid until' : 'Due date'}</span><b>${Q.fmtDate(d.due)}</b></div>` : ''}${biz.fyLabel ? h`<div><span>Financial year</span><b>${biz.fyLabel}</b></div>` : ''}${d.gst && G.place ? h`<div><span>Place of supply</span><b>${G.place}</b></div>` : ''}</div>
      </section>
      <div class="p-tablewrap"><table class="p-table"><thead><tr><th class="c">#</th><th>Description</th>${hasHsn ? h`<th>HSN/SAC</th>` : ''}<th class="sz">${biz.colSize || 'Size'}</th><th class="r">${biz.colQty || 'Qty'}</th><th class="r">Rate</th><th class="r">Amount</th></tr></thead><tbody>${rows.length ? rows : h`<tr><td colspan="${hasHsn ? 7 : 6}" class="c">No items</td></tr>`}</tbody></table></div>
      <section class="p-foot">
        <div class="p-notes">
          <p class="p-words"><small>Amount in words</small>${Q.amountWords(T.t)}</p>
          ${!isQ && pays.length ? h`<div class="p-pay"><small>Payment schedule</small>${pays.map(p => h`<div><span>${p.n}</span><b>${Q.inr(p.amt, 1)} ${p.paid ? '✓ paid' : ''}</b></div>`)}</div>` : ''}
          ${!isQ && bank.length ? h`<div class="p-bank"><small>Pay to</small>${bank.map(x => h`<div>${x}</div>`)}</div>` : ''}
        </div>
        <div class="p-totals">
          <div><span>Subtotal</span><b>${Q.inr(T.s, 1)}</b></div>
          ${T.ds ? h`<div><span>Discount (${n(d.disc)}%)</span><b>− ${Q.inr(T.ds, 1)}</b></div>` : ''}
          ${d.gst ? (G.inter ? h`<div><span>IGST (${n(d.tax)}%)</span><b>${Q.inr(G.igst, 1)}</b></div>` : h`<div><span>CGST (${G.half}%)</span><b>${Q.inr(G.cgst, 1)}</b></div><div><span>SGST (${G.half}%)</span><b>${Q.inr(G.sgst, 1)}</b></div>`) : ''}
          <div class="grand"><span>Total</span><b>${Q.inr(T.t, 1)}</b></div>
          ${!isQ && Q.tdsOf(d, biz).amt ? h`<div><span>Less: TDS ${d.tds.sec && d.tds.sec !== 'other' ? 'u/s ' + d.tds.sec + ' ' : ''}@ ${n(d.tds.rate)}%</span><b>− ${Q.inr(Q.tdsOf(d, biz).amt, 1)}</b></div><div><span>Net amount payable</span><b>${Q.inr(T.t - Q.tdsOf(d, biz).amt, 1)}</b></div>` : ''}
          ${!isQ && paid ? h`<div><span>Received</span><b>${Q.inr(paid, 1)}</b></div><div class="due"><span>Balance due</span><b>${Q.inr(Math.max(0, T.t - paid), 1)}</b></div>` : ''}
        </div>
      </section>
      ${d.terms ? h`<section class="p-terms"><small>Terms &amp; conditions</small><p>${d.terms}</p></section>` : ''}
      <footer class="p-end"><span>Thank you for your business.</span><span class="sign">Authorised signatory<br><b>${biz.biz || ''}</b></span></footer>
    </article>`;
  };

  Q.paperPurchase = (p, biz) => {
    biz = biz || {}; const w = p.warranty || {};
    const base = n(p.base != null ? p.base : p.amt), ds = base * n(p.discPct) / 100, tx = (base - ds) * n(p.taxPct) / 100;
    return h`<article class="paper" data-kind="purchase"><i class="qc tl"></i><i class="qc br"></i>
      <header class="p-head">${brand(biz)}<div class="p-type"><span>Purchase order</span><b>${p.no || ''}</b></div></header>
      <section class="p-parties"><div><small>Vendor</small><h3>${p.v || '—'}</h3></div><div class="p-meta"><div><span>Date</span><b>${Q.fmtDate(p.date)}</b></div>${p.expected ? h`<div><span>Needed by</span><b>${Q.fmtDate(p.expected)}</b></div>` : ''}<div><span>Category</span><b>${p.cat || '—'}</b></div></div></section>
      <div class="p-tablewrap"><table class="p-table"><thead><tr><th>Details</th><th class="r">Amount</th></tr></thead><tbody><tr><td>${p.desc || p.cat || 'Purchase'}${w.months ? h`<br><small>Warranty: ${w.months} months${w.terms ? ' · ' + w.terms : ''}</small>` : ''}</td><td class="r">${Q.inr(base, 1)}</td></tr></tbody></table></div>
      <section class="p-foot"><div class="p-notes">${p.notes ? h`<p class="p-words"><small>Notes</small>${p.notes}</p>` : ''}</div><div class="p-totals">${ds ? h`<div><span>Discount (${n(p.discPct)}%)</span><b>− ${Q.inr(ds, 1)}</b></div>` : ''}${tx ? h`<div><span>Tax (${n(p.taxPct)}%)</span><b>${Q.inr(tx, 1)}</b></div>` : ''}<div class="grand"><span>Total</span><b>${Q.inr(p.amt != null ? p.amt : base - ds + tx, 1)}</b></div></div></section>
      <footer class="p-end"><span>Please confirm this order.</span><span class="sign">Authorised signatory<br><b>${biz.biz || ''}</b></span></footer></article>`;
  };

  /** Everything the public page needs, frozen at share time. */
  Q.shareSnapshot = (kind, d, biz) => {
    const b = Q.clone(biz || {}); delete b.pw; const doc = Q.clone(d); delete doc.share;
    return { kind, doc, biz: b, total: kind === 'purchase' ? n(d.amt) : Q.docTotals(d, biz).t };
  };
})();
