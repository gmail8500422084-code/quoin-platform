/* Ask Quoin: guided helper. Answers simple questions and pre-fills a new quotation, invoice or purchase. */
(function () {
  'use strict';
  const Q = window.Q, { h, raw, n, inr } = Q, { $, ic } = Q.ui;
  const CATS = ['Fabrication', 'ACP', 'Cladding', 'Printing', 'Mounting', 'Materials', 'Electricals', 'Others'];
  let log = [], st = { step: 'topic' }, bd = {};

  function open() {
    log = []; st = { step: 'topic' }; bd = {};
    const s = Q.ui.sheet({ title: 'Ask Quoin', body: h`<div class="chat" id="chat" aria-live="polite"></div><div class="chiprow" id="chips"></div><form id="cf" style="display:flex;gap:8px;margin-top:14px"><label class="sr" for="ci">Your message</label><input id="ci" class="input" placeholder="Type your answer" autocomplete="off" style="flex:1;min-height:46px;padding:0 12px;border:1.5px solid var(--line2);border-radius:8px;background:var(--surface);color:var(--ink)"><button class="btn icon" type="button" id="mic" aria-label="Speak">${ic('mic')}</button><button class="btn icon" type="submit" aria-label="Send">${ic('send')}</button></form>` });
    const chat = $('#chat', s.el), chips = $('#chips', s.el), input = $('#ci', s.el);
    const say = (w, t) => { log.push([w, t]); chat.innerHTML = log.map(x => '<div class="bubble ' + x[0] + '">' + Q.esc(x[1]) + '</div>').join(''); chat.scrollTop = chat.scrollHeight; };
    const offer = a => { chips.innerHTML = (a || []).map(x => '<button class="chip" type="button">' + Q.esc(x) + '</button>').join(''); chips.querySelectorAll('button').forEach(b => b.onclick = () => { say('u', b.textContent); flow(b.textContent); }); };
    const ask = (qs, done) => { st = { step: 'ask', qs, i: 0, done }; next(); };
    const next = () => { const q = st.qs[st.i]; say('b', q[1]); offer(q[2]); };
    const topics = () => [Q.can('quotes') && 'New quotation', Q.can('invoices') && 'New invoice', Q.can('purchases') && 'New purchase', Q.access.canView('payments') && 'How much is pending?', Q.access.canView('analytics') && 'Profit so far'].filter(Boolean);
    const greet = () => { say('b', 'Hi, what would you like to do?'); st = { step: 'topic' }; bd = {}; offer(topics()); };
    const details = () => { say('b', 'Now tell me about the job.'); ask([['desc', 'What is the work? (for example ACP sign board)'], ['w', 'Width in feet?'], ['h', 'Height in feet?'], ['r', 'Rate per square foot (₹)?'], ['q', 'Quantity?']], finish); };
    function finish() {
      const kind = bd.kind, b = Q.biz(), M = Q.META[kind], today = Q.today();
      const doc = { items: [{ d: bd.desc, w: n(bd.w) || 1, h: n(bd.h) || 1, r: n(bd.r), q: n(bd.q) || 1, u: 'sqft', custom: {} }], client: bd.client || '' };
      if (bd.contact) Object.assign(doc, { contactType: 'client', contactGstin: bd.contact.gstin || '', contactAddr: bd.contact.addr || '', contactCp: bd.contact.cp || '', contactPh: bd.contact.ph || '', contactEmail: bd.contact.mail || '' });
      else if (bd.ph) Object.assign(doc, { contactPh: bd.ph });
      Q.prefill = { kind, doc }; Q.ui.closeSheet(); Q.nav('#/' + M.path + '/new'); Q.ui.toast('Filled in. Check the details, then save.');
    }
    function stat(l) {
      const D = Q.data(), b = Q.biz(), inv = D.invoices.filter(d => !d.nc), inc = inv.reduce((a, d) => a + Q.docTotals(d, b).t, 0), got = inv.reduce((a, d) => a + Q.paidAmt(d, b), 0), buy = D.purchases.reduce((a, p) => a + n(p.amt), 0);
      if (/profit/.test(l)) return 'Invoiced ' + inr(inc) + ' minus purchases ' + inr(buy) + ' = ' + inr(inc - buy) + '.';
      if (/pending|balance|owe|due/.test(l)) return inr(inc - got) + ' is still to be collected from ' + inv.filter(d => Q.docTotals(d, b).t - Q.paidAmt(d, b) > 0.5).length + ' invoices.';
      if (/revenue|income|sales/.test(l)) return 'Invoiced ' + inr(inc) + ', collected ' + inr(got) + '.';
      if (/client/.test(l)) return 'You have ' + D.clients.length + ' clients.'; if (/vendor/.test(l)) return 'You have ' + D.vendors.length + ' vendors.'; return null;
    }
    function flow(t) {
      const l = t.toLowerCase().trim();
      if (st.step === 'ask') { const q = st.qs[st.i]; bd[q[0]] = t; st.i++; if (st.i < st.qs.length) return next(); const d = st.done; st = { step: 'idle' }; offer([]); return d(); }
      if (st.step === 'client') {
        const D = Q.data(); if (l.includes('new')) { st = { step: 'idle' }; return ask([['client', 'Client name?'], ['ph', 'Phone number? (type - to skip)']], () => { if (bd.ph === '-') bd.ph = ''; details(); }); }
        const c = D.clients.find(x => (x.name || '').toLowerCase() === l); if (!c) return say('b', 'Please tap a client, or choose “New client”.'); bd.client = c.name; bd.contact = c; return details();
      }
      if (/(quot)/.test(l) && /(new|create|make|add|quotation)/.test(l) || l === 'new quotation') bd.kind = 'quote';
      else if (/invoice/.test(l) && /(new|create|make|add)/.test(l)) bd.kind = 'invoice';
      else if (/purchase/.test(l) && /(new|create|make|add)/.test(l)) bd.kind = 'purchase';
      if (bd.kind === 'purchase') { bd = { kind: 'purchase' }; st = { step: 'idle' }; return ask([['cat', 'Which category?', CATS], ['v', 'Vendor name?'], ['a', 'Amount in ₹ (before tax)?'], ['x', 'Tax %? (type 0 if none)']], () => { Q.prefillPurchase = { cat: CATS.includes(bd.cat) ? bd.cat : 'Others', v: bd.v, base: n(bd.a), taxPct: n(bd.x), discPct: 0, status: 'ordered' }; Q.ui.closeSheet(); Q.nav('#/purchases/new'); }); }
      if (bd.kind) { const D = Q.data(); st = { step: 'client' }; say('b', 'Who is it for?'); return offer([...D.clients.slice(0, 7).map(c => c.name), 'New client']); }
      const a = stat(l); if (a) { say('b', a); return offer(topics()); }
      say('b', 'I can start a quotation, invoice or purchase, or tell you what is pending. Pick one:'); offer(topics());
    }
    $('#cf', s.el).onsubmit = e => { e.preventDefault(); const v = input.value.trim(); if (!v) return; input.value = ''; say('u', v); flow(v); };
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition; let rec = null;
    $('#mic', s.el).onclick = () => { if (!SR) return say('b', 'Voice input is not available in this browser. Please type instead.'); if (rec) { rec.stop(); return; } rec = new SR(); rec.lang = 'en-IN'; rec.onresult = e => { input.value = e.results[0][0].transcript; $('#cf', s.el).requestSubmit(); }; rec.onerror = () => say('b', 'I could not use the microphone. Please allow access or type instead.'); rec.onend = () => { rec = null; }; try { rec.start(); } catch (e) { rec = null; } };
    greet(); input.focus();
  }
  Q.assistant = { open };
})();
