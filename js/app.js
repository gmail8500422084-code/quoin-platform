/* Quoin app shell: boot, auth screens, router, navigation chrome. */
(function () {
  'use strict';
  const Q = window.Q, Cloud = window.Cloud, { h, raw } = Q, { $, $$, ic } = Q.ui, store = Q.store, S = store.S;
  Q.views = Q.views || {};
  const state = Q.state = { editing: false, guard: null };

  /* ---------- theme ---------- */
  const THEME_KEY = 'quoin:theme';
  const theme = () => { try { return localStorage.getItem(THEME_KEY) || 'system'; } catch (e) { return 'system'; } };
  function applyTheme(t) { try { localStorage.setItem(THEME_KEY, t); } catch (e) { /* ignore */ } if (t === 'system') document.documentElement.removeAttribute('data-theme'); else document.documentElement.dataset.theme = t; }
  Q.theme = { get: theme, set: applyTheme };

  /* ---------- helpers other views use ---------- */
  Q.biz = () => { const w = store.ws(); return w ? w.profile : {}; };
  Q.data = () => { const w = store.ws(); return w ? w.data : { quotes: [], invoices: [], clients: [], vendors: [], purchases: [], catalog: [] }; };
  /* Q.can('invoices') → may this person change invoices?  Q.can() → may they change anything at all? */
  Q.can = area => (area ? Q.access.canEdit(area) : Q.access.anyEdit());
  Q.guardWrite = area => {
    if (Q.can(area)) return true; const w = store.ws();
    Q.ui.toast(w && w.suspended ? 'This business is suspended. You can look and download, but not change anything.' : Q.access.role() === 'viewer' || !area ? 'You have view-only access to this business.' : 'Your role (' + Q.access.ROLES[Q.access.role()].label + ') cannot change this.', { tone: 'bad' }); return false;
  };
  Q.setTitle = (t, doc) => { $('#ttl').textContent = t; document.title = (doc || t) + ' · Quoin'; };
  Q.nav = hash => { if (location.hash === hash) route(); else location.hash = hash; };
  Q.refresh = () => { if (!state.editing) route(); };
  Q.refreshKeepSheet = () => { if (!state.editing) route(true); };
  Q.bizName = () => { const w = store.ws(); return (w && (w.profile.biz || w.name)) || 'My business'; };

  /* ---------- auth screens ---------- */
  const authEl = () => $('#auth');
  function showAuth(mode, ctx) {
    $('#boot').hidden = true; $('#app').hidden = true; authEl().hidden = false; document.body.classList.remove('editing');
    ctx = ctx || {}; const keep = Cloud.getRemember();
    const brand = h`<aside class="auth-brand"><div class="lockup"><img src="logo.jpg" alt="">Quoin</div><div><h1>Quotes and invoices your clients can say yes to.</h1><p>Prepare it, send one link, and see the answer here. Your vendors get the same easy link for purchase orders.</p><ul><li>${ic('share')}<span>Clients and vendors open a link. No account, no app.</span></li><li>${ic('shield')}<span>Your records are stored securely in your cloud account.</span></li><li>${ic('users')}<span>Add your team with the right access: sales, accountant, editor or viewer.</span></li></ul></div><small style="color:#7d8da4">GST-ready for Indian businesses</small></aside>`;
    let form;
    if (mode === 'sent') {
      form = h`<div class="auth-card"><div class="mlogo"><img src="logo.jpg" alt="">Quoin</div>
        <div><h2>Check your inbox</h2><p class="muted" style="margin-top:8px">We sent a link to <b>${ctx.email}</b>. Open it on this device to sign in.</p></div>
        <div class="alert ok" role="status">${ic('mail')}<span>The email can take a minute. Look in spam if you do not see it.</span></div>
        <form id="codeForm" class="stack"><label class="field"><span>Opened it on another device? Type the code from the email</span><input name="code" inputmode="numeric" autocomplete="one-time-code" placeholder="6-digit code" maxlength="8"><small>Only shown if your email contains a code.</small></label><div class="alert bad" id="aerr" role="alert" hidden></div><button class="btn block" type="submit">Verify code</button></form>
        <button class="linkbtn" id="resend" type="button">Send the link again</button><button class="linkbtn" id="back" type="button">Use a different email</button></div>`;
    } else {
      const pw = mode === 'password' || mode === 'signup';
      form = h`<div class="auth-card"><div class="mlogo"><img src="logo.jpg" alt="">Quoin</div>
        <div><h2>${mode === 'signup' ? 'Create your account' : 'Welcome to Quoin'}</h2><p class="muted" style="margin-top:6px">${mode === 'signup' ? 'It takes less than a minute.' : 'Sign in or create an account. No password needed.'}</p></div>
        ${ctx.error ? h`<div class="alert bad" role="alert">${ic('alert')}<span>${ctx.error}</span></div>` : ''}
        ${!Cloud.configured ? h`<div class="alert warn" role="alert">${ic('alert')}<span>Cloud sign-in is not configured. Add your Supabase details in js/config.js.</span></div>` : ''}
        <button class="btn sec lg block gbtn" id="google" type="button">${Q.ui.GOOGLE}Continue with Google</button>
        <div class="divider">or use your email</div>
        <form id="authForm" class="stack" novalidate>
          ${mode === 'signup' ? h`<label class="field"><span>Your name</span><input name="name" autocomplete="name" placeholder="Ravi Kumar"></label>` : ''}
          <label class="field"><span>Email</span><input name="email" type="email" autocomplete="email" inputmode="email" placeholder="you@company.com" value="${ctx.email || ''}" required></label>
          ${pw ? h`<label class="field"><span>Password</span><input name="password" type="password" autocomplete="${mode === 'signup' ? 'new-password' : 'current-password'}" placeholder="At least 6 characters" required></label>` : ''}
          <label class="check"><input type="checkbox" name="keep" ${keep ? 'checked' : ''}><span>Keep me signed in on this device<br><small class="muted" style="font-weight:400">Untick this on a shared computer.</small></span></label>
          <div class="alert bad" id="aerr" role="alert" hidden></div>
          <button class="btn lg block" type="submit">${mode === 'signup' ? 'Create account' : pw ? 'Sign in' : 'Email me a sign-in link'}</button>
        </form>
        <div style="display:grid;gap:4px;justify-items:start">
          ${mode === 'main' ? h`<button class="linkbtn" id="topw" type="button">Use a password instead</button>` : ''}
          ${mode === 'password' ? h`<button class="linkbtn" id="tolink" type="button">Email me a link instead</button><button class="linkbtn" id="forgot" type="button">Forgot password?</button><button class="linkbtn" id="tosignup" type="button">Create an account with a password</button>` : ''}
          ${mode === 'signup' ? h`<button class="linkbtn" id="tolink" type="button">I already have an account</button>` : ''}
        </div>
        ${mode !== 'sent' ? h`<div style="display:grid;gap:8px;border-top:1px solid var(--line);padding-top:14px"><button class="btn sec block" id="guest" type="button">${ic('eye')}Try as a guest</button><p class="sub" style="margin:0">Guest data stays on this device only, kept apart from every account. No share links or team access.</p></div>` : ''}
        <p class="sub" style="text-align:center"><a href="privacy.html">Privacy</a> &nbsp;|&nbsp; <a href="terms.html">Terms</a> &nbsp;|&nbsp; <a href="support.html">Support</a><br><small class="muted">Quoin v${(window.QUOIN_CONFIG || {}).version || ''}</small></p>
        <p class="sub" style="border-top:1px solid var(--line);padding-top:14px">Got a link from a supplier or client? Just open it. You do not need an account to view or respond. Want all your documents in one place? <a href="portal.html">Open the client and vendor portal</a>.</p></div>`;
    }
    authEl().innerHTML = h`${brand}<div class="auth-main">${form}</div>`.s;
    const err = m => { const e = $('#aerr'); if (!e) return; e.textContent = m; e.hidden = !m; };
    const busy = (b, on, txt) => { if (!b) return; b.disabled = on; if (!b.dataset.t) b.dataset.t = b.textContent; b.textContent = on ? (txt || 'Please wait…') : (b.dataset.t || b.textContent); };
    const on = (id, fn) => { const e = $(id); if (e) e.onclick = fn; };
    on('#google', async () => { Cloud.setRemember($('#authForm [name=keep]') ? $('#authForm [name=keep]').checked : true); try { await Cloud.signInGoogle(); } catch (e) { showAuth(mode, { ...ctx, error: e.message }); } });
    on('#guest', () => startGuest()); on('#topw', () => showAuth('password', ctx)); on('#tolink', () => showAuth('main', ctx)); on('#tosignup', () => showAuth('signup', ctx)); on('#back', () => showAuth('main', {}));
    on('#forgot', async () => {
      const email = $('#authForm [name=email]').value.trim(); if (!Q.validEmail(email)) return err('Type your email above first, then choose “Forgot password?”.');
      try { await Cloud.resetPassword(email); err(''); Q.ui.toast('Password reset link sent. Check your inbox.'); } catch (e) { err(e.message); }
    });
    on('#resend', async () => { try { await Cloud.sendLink(ctx.email); Q.ui.toast('Link sent again.'); } catch (e) { err(e.message); } });
    const f = $('#authForm');
    if (f) f.onsubmit = async ev => {
      ev.preventDefault(); err(''); const v = Object.fromEntries(new FormData(f)), email = (v.email || '').trim().toLowerCase(), btn = f.querySelector('button[type=submit]');
      if (!Q.validEmail(email)) return err('Enter a valid email address, like name@company.com.');
      Cloud.setRemember(!!v.keep);
      try {
        busy(btn, true);
        if (mode === 'main') { await Cloud.sendLink(email); showAuth('sent', { email }); }
        else if (mode === 'password') { if (!v.password) { busy(btn, false); return err('Enter your password.'); } await Cloud.signInPassword(email, v.password); }
        else { if ((v.password || '').length < 6) { busy(btn, false); return err('Choose a password with at least 6 characters.'); } const r = await Cloud.signUp(email, v.password, v.name); if (r.needsConfirm) showAuth('sent', { email }); }
      } catch (e) { busy(btn, false); err(e.message); }
    };
    const cf = $('#codeForm');
    if (cf) cf.onsubmit = async ev => { ev.preventDefault(); const code = cf.elements.code.value.trim(); if (!code) return err('Type the code from the email.'); try { await Cloud.verifyCode(ctx.email, code); } catch (e) { err(e.message); } };
  }

  /* ---------- shell ---------- */
  const NAV = [['home', 'Dashboard', 'home', '#/home'], ['quotes', 'Quotations', 'quote', '#/quotes'], ['invoices', 'Invoices', 'invoice', '#/invoices'], ['purchases', 'Purchases', 'cart', '#/purchases'], ['clients', 'Clients', 'users', '#/contacts/clients'], ['vendors', 'Vendors', 'building', '#/contacts/vendors'], ['notifications', 'Notifications', 'bell', '#/notifications'], ['saved', 'Saved Data', 'file', '#/saved'], ['reports', 'Analytics', 'chart', '#/reports'], ['payments', 'Payments', 'wallet', '#/payments'], ['followups', 'Follow-ups', 'clock', '#/followups'], ['stock', 'Stock', 'cart', '#/stock'], ['settings', 'Settings', 'settings', '#/settings'], ['admin', 'Quoin Admin', 'shield', '#/admin']];
  /* which permission a page needs in order to appear */
  const NAVPERM = { quotes: 'quotes.view', invoices: 'invoices.view', purchases: 'purchases.view', clients: 'clients.view', vendors: 'vendors.view', reports: 'analytics.view', payments: 'payments.view', followups: 'followups.view', stock: 'stock.view', admin: '__admin' };
  const allowed = k => { const p = NAVPERM[k]; return !p ? true : p === '__admin' ? !!S.isAdmin : Q.access.can(p); };
  /* the area whose editing rights decide whether Add / Edit buttons show on the current page */
  const pageArea = () => { const hp = location.hash.replace(/^#\/?/, '').split('/'); const seg = hp[0] || 'home'; return { quotes: 'quotes', invoices: 'invoices', purchases: 'purchases', payments: 'payments', stock: 'stock', settings: 'settings', contacts: hp[1] === 'vendors' ? 'vendors' : 'clients' }[seg] || null; };
  const TABS = [['home', 'Home', 'home', '#/home'], ['quotes', 'Quotes', 'quote', '#/quotes'], ['invoices', 'Invoices', 'invoice', '#/invoices'], ['payments', 'Payments', 'wallet', '#/payments']];
  function buildShell() {
    $('#side').innerHTML = h`<div class="brand"><img src="logo.jpg" alt="">Quoin</div>
      <button class="ws-btn" id="wsBtn" type="button" aria-label="Switch business"><span class="lg" id="wsLogo"></span><span><b id="wsName"></b><small id="wsRole"></small></span>${ic('swap')}</button>
      <nav class="nav" aria-label="Main">${NAV.map(n => h`<a href="${n[3]}" data-nav="${n[0]}">${ic(n[2])}${n[1]}</a>`)}</nav>
      <div class="side-foot"><div class="sync" id="syncSide" role="status"><i></i><span></span></div><div class="me"><span><b id="meName"></b><small id="meMail"></small></span><button class="btn ghost icon sm" id="signOut" type="button" aria-label="Sign out" title="Sign out">${ic('logout')}</button></div></div>`.s;
    $('#tabbar').innerHTML = h`${TABS.map(n => h`<a href="${n[3]}" data-nav="${n[0]}">${ic(n[2])}<span>${n[1]}</span></a>`)}<button type="button" id="moreBtn">${ic('more')}<span>More</span></button>`.s;
    $('#fab').innerHTML = ic('plus').s;
    $('#wsBtn').onclick = workspaceSheet; $('#signOut').onclick = signOut; $('#moreBtn').onclick = moreSheet; $('#fab').onclick = newMenu; $('#newBtn').onclick = newMenu; $('#bellBtn').onclick = () => Q.nav('#/notifications'); $('#searchBtn').onclick = searchSheet; $('#askBtn').onclick = () => Q.assistant && Q.assistant.open();
  }
  function chrome() {
    const w = store.ws(), u = S.user; if (!u) return;
    const nm = Q.bizName(); $('#wsName').textContent = nm; $('#wsRole').textContent = w ? ((Q.access.ROLES[Q.access.role()] || {}).label || '') + (Q.access.previewing() ? ' (preview)' : '') : '';
    const lg = $('#wsLogo'); const logo = w && Q.safeImg(w.profile.logo); lg.innerHTML = logo ? '<img alt="" src="' + logo + '">' : Q.esc(Q.ui.initials(nm)[0]);
    $('#meName').textContent = u.name; $('#meMail').textContent = u.email; 
    const un = store.notes().filter(n => !n.read).length, b = $('#bellDot'); b.hidden = !un; b.textContent = un > 9 ? '9+' : un;
    const msg = { saved: 'Saved to cloud', saving: 'Saving…', offline: 'Offline. Saved on this device', error: 'Could not save', conflict: 'Needs your attention', local: 'Saved on this device' }[S.status] || '';
    const sy = $('#syncSide'); sy.className = 'sync ' + S.status; sy.querySelector('span').textContent = msg;
    const hp = location.hash.replace(/^#\/?/, '').split('/'); let seg = hp[0] || 'home'; if (seg === 'contacts') seg = hp[1] === 'vendors' ? 'vendors' : 'clients';
    $$('[data-nav]').forEach(a => { if (a.dataset.nav === seg || (seg === 'notifications' && false)) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    $$('[data-nav]').forEach(a => { a.hidden = !allowed(a.dataset.nav); });
    const tb = $('#tabbar'); if (tb) tb.style.gridTemplateColumns = 'repeat(' + (1 + $$('#tabbar a[data-nav]').filter(a => !a.hidden).length) + ', 1fr)';
    const cr = !!Q.access.creatable().length; ['#newBtn', '#fab'].forEach(id => { const e = $(id); if (e) e.hidden = !cr; });
    banners();
  }
  function banners() {
    const w = store.ws(), box = $('#banner'), out = [];
    if (w && w.conflict) out.push(h`<div class="alert warn" role="alert">${ic('alert')}<div style="flex:1"><b>This business was changed on another device.</b><br>Load the latest version, or keep what you have here and replace the other.<div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap"><button class="btn sm" data-res="theirs" type="button">Load latest</button><button class="btn sm sec" data-res="mine" type="button">Keep my version</button></div></div></div>`);
    if (S.status === 'offline') out.push(h`<div class="alert info" role="status">${ic('refresh')}<span>You are offline. Everything you do is saved on this device and will sync automatically.</span></div>`);
    if (S.status === 'error' && S.statusMsg) out.push(h`<div class="alert bad" role="alert">${ic('alert')}<span>${S.statusMsg}</span></div>`);
    if (S.user && S.user.guest) out.push(h`<div class="alert info" role="status">${ic('eye')}<span>Guest mode. Your work is saved on this device only. <a href="#" id="gSeed" style="font-weight:600">Load sample data</a> to try every feature, or <a href="#" id="gLeave" style="font-weight:600">create an account</a> to back up your work and send real links.</span></div>`);
    const pv = Q.access.previewing();
    if (pv) out.push(h`<div class="alert warn" role="status">${ic('eye')}<span>Previewing the <b>${Q.access.ROLES[pv].label}</b> role. This only changes what you see on this screen. <a href="#" id="pvStop" style="font-weight:600">Stop previewing</a></span></div>`);
    if (w && w.suspended) out.push(h`<div class="alert bad" role="alert">${ic('alert')}<span><b>This business is suspended by Quoin support.</b> ${w.suspended.reason || ''} You can look at everything and download a backup, but nothing can be changed. Contact support to have it restored.</span></div>`);
    else if (w && !pv && w.role === 'viewer') out.push(h`<div class="alert info" role="status">${ic('eye')}<span>You have view-only access to this business.</span></div>`);
    const area = pageArea(); document.body.classList.toggle('ro', !!w && (area ? !Q.can(area) : !Q.can()));
    box.innerHTML = out.map(String).join('');
    const ps = $('#pvStop', box); if (ps) ps.onclick = ev => { ev.preventDefault(); Q.access.setPreview(''); location.hash = '#/home'; route(); };
    const gs = $('#gSeed', box); if (gs) gs.onclick = ev => { ev.preventDefault(); Q.demo.seed(); Q.ui.toast('Sample data added. Try sharing a quotation.'); Q.refresh(); };
    const gl = $('#gLeave', box); if (gl) gl.onclick = ev => { ev.preventDefault(); signOut(); };
    $$('[data-res]', box).forEach(b => b.onclick = () => { store.resolve(w.id, b.dataset.res); Q.refresh(); });
  }

  /* ---------- menus & sheets ---------- */
  function newMenu() {
    if (!Q.guardWrite()) return;
    const go = href => () => { Q.ui.closeSheet(); Q.nav(href); };
    const items = [['quote', 'New quotation', 'Price a job for a client', '#/quotes/new', 'or', Q.can('quotes')], ['invoice', 'New invoice', 'Bill a client', '#/invoices/new', 'tl', Q.can('invoices')], ['cart', 'New purchase', 'Record or send an order to a vendor', '#/purchases/new', 'info', Q.can('purchases')], ['users', 'Add client or vendor', 'Save contact details once', '#/contacts/new', 'warn', Q.can('clients') || Q.can('vendors')]].filter(i => i[5]);
    const s = Q.ui.sheet({ title: 'Create', body: h`<div class="menu">${items.map((i, n) => h`<button type="button" data-i="${n}"><span class="ic-tile ${i[4]}">${ic(i[0])}</span><span>${i[1]}<small>${i[2]}</small></span></button>`)}</div>` });
    $$('[data-i]', s.el).forEach(b => b.onclick = go(items[+b.dataset.i][3]));
  }
  function moreSheet() {
    const t = theme();
    const s = Q.ui.sheet({
      title: 'More', body: h`<div class="menu">
      ${[['purchases', 'cart', 'Purchases', '#/purchases'], ['clients', 'users', 'Clients', '#/contacts/clients'], ['vendors', 'building', 'Vendors', '#/contacts/vendors'], ['saved', 'file', 'Saved Data', '#/saved'], ['reports', 'chart', 'Analytics', '#/reports'], ['payments', 'wallet', 'Payments', '#/payments'], ['followups', 'clock', 'Follow-ups', '#/followups'], ['stock', 'cart', 'Stock', '#/stock'], ['notifications', 'bell', 'Notifications', '#/notifications'], ['settings', 'settings', 'Settings', '#/settings'], ['admin', 'shield', 'Quoin Admin', '#/admin']].filter(x => allowed(x[0])).map(x => h`<a href="${x[3]}" data-go>${ic(x[1])}<span>${x[2]}</span></a>`)}
      <button type="button" id="mWs">${ic('swap')}<span>Switch business<small>${Q.bizName()}</small></span></button><button type="button" id="mAsk">${ic('sparkle')}<span>Ask Quoin<small>Create things by answering questions</small></span></button>
      <div class="sep"></div><button type="button" id="mTheme">${ic(t === 'dark' ? 'moon' : 'sun')}<span>Appearance<small>${{ system: 'Match my device', light: 'Light', dark: 'Dark' }[t]}</small></span></button>
      ${Q.installPrompt ? h`<button type="button" id="mInstall">${ic('download')}<span>Install Quoin on this device<small>Opens like an app, with its own icon</small></span></button>` : ''}<button type="button" id="mOut">${ic('logout')}<span>Sign out</span></button></div>`
    });
    $$('[data-go]', s.el).forEach(a => a.addEventListener('click', () => Q.ui.closeSheet()));
    $('#mWs', s.el).onclick = workspaceSheet; { const mi = $('#mInstall', s.el); if (mi) mi.onclick = async () => { const p = Q.installPrompt; Q.installPrompt = null; Q.ui.closeSheet(); if (p) { p.prompt(); try { await p.userChoice; } catch (e) { /* ignore */ } } }; }
    $('#mOut', s.el).onclick = signOut; $('#mAsk', s.el).onclick = () => { Q.ui.closeSheet(); Q.assistant && Q.assistant.open(); };
    $('#mTheme', s.el).onclick = () => { applyTheme({ system: 'light', light: 'dark', dark: 'system' }[theme()]); Q.ui.closeSheet(); moreSheet(); };
  }
  function workspaceSheet() {
    const s = Q.ui.sheet({
      title: 'Your businesses', body: h`<div class="menu">${S.workspaces.map(w => h`<button type="button" data-ws="${w.id}" role="menuitemradio" aria-checked="${w.id === S.activeId}"><span class="ic-tile">${ic('building')}</span><span>${w.profile.biz || (w.role && w.role !== 'owner' ? 'Shared business' : 'Business not set up yet')}<small>${w.role === 'owner' ? 'Your business' : 'Shared with you as ' + (((Q.access.ROLES[w.role] || {}).label || '').toLowerCase())}${w.suspended ? ' · suspended' : ''}${w.id === S.activeId ? ' · open now' : ''}</small></span></button>`)}<div class="sep"></div><button type="button" id="addBiz">${ic('plus')}<span>Add another business<small>Separate quotes, invoices and contacts</small></span></button></div>`
    });
    $$('[data-ws]', s.el).forEach(b => b.onclick = () => { Q.ui.closeSheet(); store.switchTo(b.dataset.ws); location.hash = '#/home'; route(); });
    $('#addBiz', s.el).onclick = async () => {
      Q.ui.closeSheet(); const name = await Q.ui.prompt({ title: 'Add a business', label: 'Business name', ok: 'Add business' }); if (!name) return;
      store.addWorkspace(name, { biz: name }); location.hash = '#/home'; route(); Q.ui.toast(name + ' is ready. Add its details in Settings.');
    };
  }
  function searchSheet() {
    const D = Q.data();
    const s = Q.ui.sheet({ title: 'Search', body: h`<div class="search" style="margin-bottom:14px"><span>${ic('search')}</span><input id="gq" type="search" placeholder="Number, client, vendor, phone…" autocomplete="off" aria-label="Search"></div><div id="gres" class="list"></div>` });
    const q = $('#gq', s.el), box = $('#gres', s.el); q.focus();
    const hay = (...a) => a.filter(Boolean).join(' ').toLowerCase();
    const run = () => {
      const t = q.value.trim().toLowerCase(); if (!t) { box.innerHTML = '<div class="empty"><p>Type to search quotations, invoices, purchases and contacts.</p></div>'; return; }
      const R = [];
      const V = Q.access.canView;
      V('quotes') && D.quotes.forEach(x => hay(x.no, x.client).includes(t) && R.push(['quote', x.no, x.client, '#/quotes/' + x.id]));
      V('invoices') && D.invoices.forEach(x => hay(x.no, x.client).includes(t) && R.push(['invoice', x.no, x.client, '#/invoices/' + x.id]));
      V('purchases') && D.purchases.forEach(x => hay(x.no, x.v, x.cat, x.desc).includes(t) && R.push(['cart', x.no || x.cat, x.v, '#/purchases/' + x.id]));
      V('clients') && D.clients.forEach(x => hay(x.name, x.ph, x.mail, x.gstin).includes(t) && R.push(['users', x.name, 'Client · ' + (x.ph || x.mail || ''), '#/contacts/clients']));
      V('vendors') && D.vendors.forEach(x => hay(x.name, x.ph, x.gstin, x.cat).includes(t) && R.push(['users', x.name, 'Vendor · ' + (x.ph || x.cat || ''), '#/contacts/vendors']));
      box.innerHTML = R.length ? R.slice(0, 30).map(r => h`<a class="row" href="${r[3]}"><span class="lead"><span class="ic-tile">${ic(r[0])}</span><div><div class="t">${r[1] || '—'}</div><div class="s">${r[2] || ''}</div></div></span></a>`).map(String).join('') : '<div class="empty"><p>Nothing found for “' + Q.esc(q.value) + '”.</p></div>';
      $$('a', box).forEach(a => a.addEventListener('click', () => Q.ui.closeSheet()));
    };
    q.oninput = run; run();
  }
  async function signOut() {
    Q.ui.closeSheet();
    if (S.user && S.user.guest) {
      const ok = await Q.ui.confirm({ title: 'Leave guest mode?', body: 'Your guest data stays on this device until you delete it. Choose "Try as a guest" on the sign-in page to come back to it.', ok: 'Leave guest mode' });
      if (!ok) return;
      const wipe = await Q.ui.confirm({ title: 'Delete the guest data too?', body: 'This removes every guest quotation, invoice and contact from this device. It cannot be undone.', ok: 'Delete guest data', cancel: 'Keep it', danger: true });
      store.unload(); try { localStorage.removeItem('quoin:guest-active'); if (wipe) localStorage.removeItem('quoin:v2:guest'); } catch (e) { /* ignore */ }
      started = null; location.hash = ''; showAuth('main'); return;
    }
    const pending = S.workspaces.some(w => w.dirty);
    const ok = await Q.ui.confirm({ title: 'Sign out?', body: pending ? 'Some changes are not synced yet. Stay signed in until you are online, or sign out and keep them on this device.' : 'You can sign back in any time.', ok: 'Sign out' });
    if (!ok) return;
    if (Cloud.ready) await store.flush();
    const wipe = !Cloud.getRemember(); const id = S.user && S.user.id;
    await Cloud.signOut(); store.unload(); if (wipe && id) { try { localStorage.removeItem('quoin:v2:' + id); } catch (e) { /* ignore */ } }
    started = null; location.hash = ''; showAuth('main');
  }
  Q.signOut = signOut;

  /* Enter moves to the next field; on the last field it submits */
  document.addEventListener('keydown', e => {
    if (e.key !== 'Enter' || e.shiftKey || e.isComposing) return; const t = e.target;
    if (!t || t.tagName !== 'INPUT' || /^(button|submit|checkbox|radio|file|reset)$/.test(t.type) || t.closest('.search,[role=search]') || t.dataset.noEnter != null) return;
    const root = t.closest('form') || t.closest('.sheet') || t.closest('#view'); if (!root) return;
    const f = [...root.querySelectorAll('input,select,textarea')].filter(x => !x.disabled && x.type !== 'hidden' && x.offsetParent !== null && !/^(button|submit|file|reset)$/.test(x.type));
    const i = f.indexOf(t); if (i < 0) return;
    if (i < f.length - 1) { e.preventDefault(); f[i + 1].focus(); if (f[i + 1].select && /text|number|tel|email|search/.test(f[i + 1].type || '')) f[i + 1].select(); }
  });

  /* ---------- notifications ---------- */
  Q.views.notifications = () => {
    Q.setTitle('Notifications'); const list = store.notes();
    $('#view').innerHTML = h`<div class="page-h"><div><h2>Notifications</h2><p>Replies from clients and vendors, and warranty reminders.</p></div>${list.length ? h`<button class="btn sec" id="nRead" type="button">Mark all as read</button>` : ''}</div>
      <div class="card">${list.length ? list.map(n => h`<div class="notif ${n.read ? '' : 'unread'}" data-nid="${n.id}" ${n.link ? raw('role="link" tabindex="0" style="cursor:pointer"') : ''}><span class="ic-tile ${{ quote: 'or', invoice: 'tl', purchase: 'info', warranty: 'warn' }[n.type] || ''}">${ic({ quote: 'quote', invoice: 'invoice', purchase: 'cart', warranty: 'clock' }[n.type] || 'bell')}</span><div><b>${n.title}</b><div class="sub">${n.detail}${n.detail ? ' · ' : ''}${Q.ago(n.date)}</div></div></div>`) : h`<div class="empty"><span class="ic-tile">${ic('bell')}</span><h3>You are all caught up</h3><p>When a client accepts a quotation or a vendor confirms an order, you will see it here.</p></div>`}</div>`.s;
    const go = el => { const n = list.find(x => x.id === el.dataset.nid); if (!n) return; n.read = true; store.persist(); chrome(); if (n.link) location.hash = n.link; else Q.views.notifications(); };
    $$('.notif[data-nid]').forEach(el => { el.onclick = () => go(el); el.onkeydown = e => { if (e.key === 'Enter') go(el); }; });
    const r = $('#nRead'); if (r) r.onclick = () => { list.forEach(n => n.read = true); store.persist(); chrome(); Q.views.notifications(); };
  };

  /* page headings that repeat the top-bar title are hidden */
  new MutationObserver(() => { const t = $('#ttl').textContent.trim(), e = document.querySelector('#view .page-h h2'); if (e) e.classList.toggle('same', e.textContent.trim() === t); }).observe(document.getElementById('view'), { childList: true });

  /* ---------- router ---------- */
  function route(keepSheet) {
    if (!S.user) return;
    if (keepSheet !== true) Q.ui.closeSheet();
    const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
    const seg = parts[0] || 'home', rest = parts.slice(1), v = $('#view');
    state.editing = false; document.body.classList.remove('editing');
    const needs = { quotes: 'quotes.view', invoices: 'invoices.view', purchases: 'purchases.view', reports: 'analytics.view', analytics: 'analytics.view', payments: 'payments.view', stock: 'stock.view', followups: 'followups.view' }[seg] || (seg === 'contacts' ? (rest[0] === 'vendors' ? 'vendors.view' : 'clients.view') : seg === 'admin' ? '__admin' : '');
    if (needs && (needs === '__admin' ? !S.isAdmin : !Q.access.can(needs))) {
      v.innerHTML = h`<div class="empty"><span class="ic-tile warn">${ic('shield')}</span><h3>${needs === '__admin' ? 'This page is for Quoin staff' : 'This is not part of your role'}</h3><p>${needs === '__admin' ? 'Your account does not have admin access.' : 'You are signed in as ' + (Q.access.ROLES[Q.access.role()] || {}).label + '. Ask the owner if you need access to this.'}</p><a class="btn" href="#/home">Go to Dashboard</a></div>`.s; Q.setTitle('No access'); chrome(); return;
    }
    const map = { admin: () => Q.views.admin && Q.views.admin(), home: Q.views.home, quotes: () => Q.views.docs('quote', rest), invoices: () => Q.views.docs('invoice', rest), purchases: () => Q.views.purchases(rest), contacts: () => Q.views.contacts(rest), reports: Q.views.reports, analytics: Q.views.reports, payments: () => Q.views.payments(rest), followups: () => Q.views.followups(rest), stock: () => Q.views.stock(), saved: () => Q.views.saved(rest), settings: () => Q.views.settings(rest), notifications: Q.views.notifications };
    const fn = map[seg] || map.home;
    try { fn && fn(); } catch (e) { console.error(e); v.innerHTML = h`<div class="empty"><span class="ic-tile bad">${ic('alert')}</span><h3>This page could not open</h3><p>${e.message}</p><a class="btn" href="#/home">Go to Home</a></div>`.s; }
    chrome(); window.scrollTo(0, 0);
  }
  let lastHash = '';
  window.addEventListener('hashchange', async () => {
    if (!S.user) return;
    if (state.guard && !state.guard.bypass) {
      const target = location.hash; location.hash = lastHash;     // stay put while we ask
      const ok = await Q.ui.confirm({ title: 'Leave without saving?', body: 'You have changes that are not saved yet.', ok: 'Leave', cancel: 'Keep editing', danger: true });
      if (ok) { state.guard = null; lastHash = target; location.hash = target; }
      return;
    }
    lastHash = location.hash; route();
  });
  window.addEventListener('beforeunload', e => { if (state.guard) { e.preventDefault(); e.returnValue = ''; } });
  Q.guard = { set: on => { state.guard = on ? { bypass: false } : null; }, release: () => { state.guard = null; } };

  /* ---------- session lifecycle ---------- */
  let started = null, listening = false;
  const GUEST = { id: 'guest', guest: true, name: 'Guest', email: 'Guest mode · this device only' };
  function startGuest() { try { localStorage.setItem('quoin:guest-active', '1'); } catch (e) { /* ignore */ } return startSession({ ...GUEST }, false); }
  async function startSession(user, offline) {
    if (started === user.id) return; started = user.id;
    if (!user.guest) { try { localStorage.removeItem('quoin:guest-active'); } catch (e) { /* ignore */ } }
    S.isAdmin = false; store.load(user); buildShell();
    $('#boot').hidden = true; authEl().hidden = true; $('#app').hidden = false;
    if (!location.hash || location.hash === '#') location.hash = '#/home';
    lastHash = location.hash; route();
    if (offline) { store.setStatus('offline'); chrome(); }
    else {
      await store.pullAll();
      if (Cloud.ready && !user.guest) Cloud.isAdmin().then(v => { if (v !== S.isAdmin) { S.isAdmin = v; if (S.user) chrome(); } });
      if (!S.workspaces.length) {
        const legacy = store.legacyFound();
        if (!legacy) { store.addWorkspace('My business', { biz: '' }); }
      }
      await offerLegacy(); Q.scanWarranty && Q.scanWarranty(); chrome(); route(); firstRun();
      const ch = await store.refreshShares(); if (ch.length) { Q.ui.toast(ch.length === 1 ? store.notes()[0].title : ch.length + ' new replies from clients and vendors'); route(); }
    }
    if (!listening) { listening = true;
    store.on('change', () => { if (S.user) chrome(); }); store.on('status', () => { if (S.user) chrome(); }); store.on('notes', () => { if (S.user) chrome(); });
    store.on('remote-update', () => { const a = document.activeElement, busy = (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) || document.querySelector('.sheet,dialog[open]'); if (busy) { Q.ui.toast('Newer changes are available. They will show when you leave this page.'); return; } Q.ui.toast('Updated with the latest changes.'); Q.refresh(); });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && S.user) store.refreshShares().then(c => { if (c.length) { Q.ui.toast(store.notes()[0].title); Q.refresh(); } }); }); }
  }
  async function offerLegacy() {
    if (S.user.guest) return;
    const legacy = store.legacyFound(), key = 'quoin:legacy-done:' + S.user.id; let done = false; try { done = localStorage.getItem(key) === '1'; } catch (e) { /* ignore */ }
    if (!legacy || done) return;
    const c = k => legacy.reduce((a, b) => a + b.data[k].length, 0);
    const r = await Q.ui.dialog({ title: 'Move your earlier data into the cloud?', body: h`<p>We found data from the earlier version of Quoin on this device: <b>${legacy.length} business${legacy.length === 1 ? '' : 'es'}</b>, ${c('quotes')} quotations, ${c('invoices')} invoices, ${c('purchases')} purchases and ${c('clients') + c('vendors')} contacts.</p><p>Importing saves it securely to your account so you can open it on any device.</p>`, buttons: [{ key: 'later', label: 'Not now', cls: 'sec' }, { key: 'skip', label: 'Do not ask again', cls: 'ghost' }, { key: 'ok', label: 'Import my data' }] });
    if (r.key === 'ok') {
      store.importLegacy(legacy); await store.flush(); try { localStorage.setItem(key, '1'); } catch (e) { /* ignore */ }
      Q.ui.toast('Imported ' + legacy.length + ' business' + (legacy.length === 1 ? '' : 'es') + '.');
      const rm = await Q.ui.confirm({ title: 'Remove the old copy from this device?', body: 'The earlier version kept account passwords in plain text on this device. Now that your data is safe in the cloud, we recommend removing that copy.', ok: 'Remove old copy', cancel: 'Keep it for now' });
      if (rm) store.retireLegacy();
    } else if (r.key === 'skip') { try { localStorage.setItem(key, '1'); } catch (e) { /* ignore */ } }
  }
  function firstRun() {
    const w = store.ws(); if (!w || !Q.access.can('settings.edit') || w.profile.biz || w.data.quotes.length || w.data.invoices.length) return;
    Q.views.onboarding && Q.views.onboarding();
  }

  /* ---------- boot ---------- */
  async function boot() {
    applyTheme(theme());
    $('#boot').hidden = false;
    const m = /error_description=([^&]+)/.exec(location.hash + '&'); const authError = m ? decodeURIComponent(m[1].replace(/\+/g, ' ')) : '';
    let wantGuest = false; try { wantGuest = localStorage.getItem('quoin:guest-active') === '1'; } catch (e) { /* ignore */ }
    if (!Cloud.configured || !Cloud.init()) { if (wantGuest) startGuest(); else showAuth('main', { error: authError }); return; }
    Cloud.onAuth((ev, user) => {
      if ((ev === 'SIGNED_IN' || ev === 'INITIAL_SESSION') && user) startSession(user);
      else if (ev === 'SIGNED_OUT' && started) { started = null; store.unload(); showAuth('main'); }
      else if (ev === 'PASSWORD_RECOVERY') setTimeout(async () => { const p = await Q.ui.prompt({ title: 'Choose a new password', label: 'New password', type: 'password', ok: 'Save password', hint: 'At least 6 characters.' }); if (p) { try { await Cloud.setPassword(p); Q.ui.toast('Password updated.'); } catch (e) { Q.ui.toast(e.message, { tone: 'bad' }); } } }, 300);
    });
    try {
      const sess = await Cloud.session();
      if (sess && sess.user) startSession(sess.user); else if (!started) { if (wantGuest) startGuest(); else showAuth('main', { error: authError }); }
    } catch (e) {
      let last = null; try { last = JSON.parse(localStorage.getItem('quoin:last') || 'null'); } catch (e2) { /* ignore */ }
      if (wantGuest) startGuest(); else if (e.offline && last && Cloud.getRemember()) startSession(last, true); else showAuth('main', { error: e.message });
    }
  }
  document.addEventListener('DOMContentLoaded', boot);
  Q.shell = { chrome, route, showAuth };
})();
