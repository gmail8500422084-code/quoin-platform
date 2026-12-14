/* Quoin cloud layer: the ONLY file that talks to Supabase.
   Every method either returns plain data or throws an Error whose message is safe to show. */
(function () {
  'use strict';
  const cfg = window.QUOIN_CONFIG || {};
  const configured = !!(cfg.supabaseUrl && cfg.supabaseKey && !/YOUR_|example/i.test(cfg.supabaseUrl));
  const REMEMBER_KEY = 'quoin:remember';
  let client = null;

  /* Session lives in localStorage ("keep me signed in") or sessionStorage (shared computer). */
  const wantsPersist = () => { try { return localStorage.getItem(REMEMBER_KEY) !== '0'; } catch (e) { return true; } };
  const storage = {
    getItem: k => { try { return localStorage.getItem(k) ?? sessionStorage.getItem(k); } catch (e) { return null; } },
    setItem: (k, v) => { try { const p = wantsPersist(); (p ? localStorage : sessionStorage).setItem(k, v); (p ? sessionStorage : localStorage).removeItem(k); } catch (e) { /* storage blocked */ } },
    removeItem: k => { try { localStorage.removeItem(k); sessionStorage.removeItem(k); } catch (e) { /* ignore */ } }
  };

  function friendly(err) {
    const m = String((err && (err.message || err.error_description)) || err || '');
    if (/failed to fetch|networkerror|load failed|network request/i.test(m)) return 'No internet connection. Your work is saved on this device and will sync when you are back online.';
    if (/invalid login credentials/i.test(m)) return 'Email or password is not correct.';
    if (/email not confirmed/i.test(m)) return 'Please confirm your email first. Check your inbox for the link we sent.';
    if (/already registered|already been registered/i.test(m)) return 'This email already has an account. Choose “Sign in” instead.';
    if (/rate limit|too many/i.test(m)) return 'Too many attempts. Please wait a minute and try again.';
    if (/password should be/i.test(m)) return 'Choose a password with at least 6 characters.';
    if (/provider is not enabled|unsupported provider/i.test(m)) return 'Google sign-in is not switched on for this project yet. Use an email link instead.';
    if (/row-level security|permission denied/i.test(m)) return 'You do not have permission to do that in this business.';
    return m || 'Something went wrong. Please try again.';
  }
  const wrap = e => { const x = new Error(friendly(e)); x.raw = e; x.offline = /failed to fetch|networkerror|load failed/i.test(String(e && e.message)); return x; };
  async function run(p) { try { const r = await p; if (r && r.error) throw r.error; return r; } catch (e) { throw wrap(e); } }

  function init(opts) {
    opts = opts || {};
    if (client || !configured || !window.supabase) return !!client;
    client = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey, {
      auth: { storage: opts.persist === false ? undefined : storage, persistSession: opts.persist !== false, autoRefreshToken: opts.persist !== false, detectSessionInUrl: opts.persist !== false }
    });
    return true;
  }
  const need = () => { if (!client) throw new Error('Cloud is not configured. Check js/config.js.'); return client; };
  const toUser = u => u ? ({ id: u.id, email: (u.email || '').toLowerCase(), name: (u.user_metadata && (u.user_metadata.full_name || u.user_metadata.name)) || (u.email || '').split('@')[0] || 'User', avatar: (u.user_metadata && u.user_metadata.avatar_url) || '' }) : null;
  const redirect = to => (to || cfg.redirectTo || (location.origin + '/index.html'));

  const Cloud = {
    configured, friendly, init,
    get ready() { return !!client; },

    /* ----- auth ----- */
    setRemember(v) { try { localStorage.setItem(REMEMBER_KEY, v ? '1' : '0'); } catch (e) { /* ignore */ } },
    getRemember: wantsPersist,
    async session() { const r = await run(need().auth.getSession()); return r.data.session ? { user: toUser(r.data.session.user) } : null; },
    onAuth(cb) { return need().auth.onAuthStateChange((ev, s) => cb(ev, s ? toUser(s.user) : null)).data.subscription; },
    async signInGoogle(to) { await run(need().auth.signInWithOAuth({ provider: 'google', options: { redirectTo: redirect(to) } })); },
    async sendLink(email, to) { await run(need().auth.signInWithOtp({ email, options: { emailRedirectTo: redirect(to), shouldCreateUser: true } })); },
    async verifyCode(email, token) { await run(need().auth.verifyOtp({ email, token, type: 'email' })); },
    async signInPassword(email, password) { await run(need().auth.signInWithPassword({ email, password })); },
    async signUp(email, password, name) {
      const r = await run(need().auth.signUp({ email, password, options: { data: { full_name: name || '' }, emailRedirectTo: redirect() } }));
      return { needsConfirm: !r.data.session };
    },
    async resetPassword(email) { await run(need().auth.resetPasswordForEmail(email, { redirectTo: redirect() })); },
    async setPassword(password) { await run(need().auth.updateUser({ password })); },
    async signOut() { try { await need().auth.signOut(); } catch (e) { /* offline sign-out still clears local session */ } },
    async claimInvites() { try { const r = await need().rpc('quoin_claim_invites'); return r.data || 0; } catch (e) { return 0; } },

    /* ----- workspaces (one per business) ----- */
    async listWorkspaces() {
      const r = await run(need().from('quoin_workspaces').select('id,owner_id,name,profile,data,rev,updated_at').order('created_at'));
      const ids = (r.data || []).map(w => w.id);
      let roles = {};
      if (ids.length) {
        const me = (await need().auth.getUser()).data.user, m = await run(need().from('quoin_members').select('workspace_id,role').eq('user_id', me.id));
        (m.data || []).forEach(x => roles[x.workspace_id] = x.role);
      }
      return (r.data || []).map(w => ({ ...w, role: roles[w.id] || 'viewer' }));
    },
    async createWorkspace(w) {
      const r = await run(need().from('quoin_workspaces').insert({ id: w.id, name: w.name, profile: w.profile, data: w.data }).select('rev').single());
      return { rev: r.data.rev };
    },
    /** Optimistic concurrency: succeeds only if nobody else saved since `rev`. */
    async pushWorkspace(w) {
      /* One door for saving: the database applies the role rules and writes the activity history. */
      const c = need();
      const r = await run(c.rpc('quoin_push_workspace', { p_id: w.id, p_rev: w.rev, p_name: w.name, p_profile: w.profile, p_data: w.data })), x = r.data || {};
      if (x.ok) return { ok: true, rev: x.rev };
      if (x.conflict) { const cur = await run(c.from('quoin_workspaces').select('id,name,profile,data,rev').eq('id', w.id).maybeSingle()); return cur.data ? { conflict: true, remote: cur.data } : { gone: true }; }
      return { gone: true };
    },
    async suspensionOf(id) { try { const r = await need().rpc('quoin_suspension_of', { p_ws: id }); return r.error ? null : (r.data || null); } catch (e) { return null; } },
    /* ----- activity history (owner only) ----- */
    async listActivity(ws, before, limit) {
      let q = need().from('quoin_activity').select('id,actor,action,entity,entity_id,label,detail,at').eq('workspace_id', ws).order('at', { ascending: false }).order('id', { ascending: false }).limit(limit || 50);
      if (before) q = q.lt('at', before);
      const r = await run(q); return r.data || [];
    },
    async workspaceRev(id) { const r = await run(need().from('quoin_workspaces').select('rev').eq('id', id).maybeSingle()); return r.data ? r.data.rev : null; },
    async fetchWorkspace(id) { const r = await run(need().from('quoin_workspaces').select('id,name,profile,data,rev').eq('id', id).maybeSingle()); return r.data; },
    async deleteAccount() { await run(need().rpc('quoin_delete_my_account')); try { await need().auth.signOut(); } catch (e) { /* account is gone anyway */ } },
    async deleteWorkspace(id) { await run(need().from('quoin_workspaces').delete().eq('id', id)); },

    /* ----- team ----- */
    async listMembers(ws) { const r = await run(need().from('quoin_members').select('id,email,role,user_id,created_at').eq('workspace_id', ws).order('created_at')); return r.data || []; },
    async addMember(ws, email, role) { await run(need().from('quoin_members').insert({ workspace_id: ws, email: email.trim().toLowerCase(), role })); },
    async setMemberRole(id, role) { await run(need().from('quoin_members').update({ role }).eq('id', id)); },
    async removeMember(id) { await run(need().from('quoin_members').delete().eq('id', id)); },

    /* ----- share links ----- */
    async saveShare({ workspace_id, kind, doc_id, snapshot, recipient_email }) {
      const row = { workspace_id, kind, doc_id, snapshot, revoked: false };
      if (recipient_email !== undefined) row.recipient_email = recipient_email ? String(recipient_email).trim().toLowerCase() : null;
      const r = await run(need().from('quoin_shares').upsert(row, { onConflict: 'workspace_id,kind,doc_id' }).select('token,status').single());
      return r.data;
    },
    async setShareRecipient(token, email) { await run(need().from('quoin_shares').update({ recipient_email: email ? String(email).trim().toLowerCase() : null }).eq('token', token)); },
    async listShares(ws) { const r = await run(need().from('quoin_shares').select('token,kind,doc_id,status,response,responded_at,viewed_at,view_count,revoked').eq('workspace_id', ws)); return r.data || []; },
    async revokeShare(token) { await run(need().from('quoin_shares').update({ revoked: true }).eq('token', token)); },

    /* ----- client / vendor portal (signed in with their own e-mail) ----- */
    async myDocuments() { const r = await run(need().rpc('quoin_my_documents')); return r.data || []; },

    /* ----- Quoin Admin (platform staff only; the database refuses everyone else) ----- */
    async isAdmin() { try { const r = await need().rpc('quoin_is_admin'); return !r.error && r.data === true; } catch (e) { return false; } },
    async adminOverview() { const r = await run(need().rpc('quoin_admin_overview')); return r.data; },
    async adminBusinesses(search, limit, offset) { const r = await run(need().rpc('quoin_admin_businesses', { p_search: search || '', p_limit: limit || 50, p_offset: offset || 0 })); return r.data || []; },
    async adminSuspend(ws, suspend, reason) { await run(need().rpc('quoin_admin_set_suspended', { p_ws: ws, p_suspend: !!suspend, p_reason: reason || '' })); },
    async adminLog(limit) { const r = await run(need().rpc('quoin_admin_log_list', { p_limit: limit || 50 })); return r.data || []; },

    /* ----- public share page (no login) ----- */
    async getShare(token) { const r = await run(need().rpc('quoin_get_share', { p_token: token })); return r.data; },
    async respondShare(token, action, note, name, extra) { const r = await run(need().rpc('quoin_respond_share', { p_token: token, p_action: action, p_note: note || null, p_name: name || null, p_extra: extra || {} })); return r.data; }
  };
  window.Cloud = Cloud;
})();
