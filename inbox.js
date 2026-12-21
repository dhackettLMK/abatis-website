// The lead inbox. "store" says where leads live: this website's database, or the preview's.
function startInbox(root, store) {
  const el = (tag, props = {}, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) k.startsWith('on') ? n[k] = v : k === 'class' ? n.className = v : v !== false && v != null && n.setAttribute(k, v === true ? '' : v);
    n.append(...kids.flat().filter(x => x != null && x !== false)); // text is added as text, never as HTML
    return n;
  };
  const STAGES = [['new', 'New'], ['contacted', 'Contacted'], ['visit', 'Visit booked'], ['quoted', 'Quoted'], ['won', 'Won'], ['lost', 'Lost']];
  const NEXT = { new: 'Ring them, then mark as contacted.', contacted: 'Agree a day to see the tree.', visit: 'See the tree and give a price.', quoted: 'Check in a few days after the quote.', won: 'Book the work in.', lost: 'Nothing more to do.' };
  const stageName = s => STAGES.find(x => x[0] === s)?.[1] || 'New';
  const euro = n => '€' + Number(n || 0).toLocaleString('en-IE');
  const day = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const nice = s => new Date(s + 'T12:00').toLocaleDateString('en-IE', { weekday: 'short', day: 'numeric', month: 'short' });
  const ago = t => { const m = Math.round((Date.now() - t) / 6e4); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} hr ago` : new Date(t).toLocaleDateString('en-IE', { day: 'numeric', month: 'short' }); };
  const open = l => l.stage !== 'won' && l.stage !== 'lost';
  const due = l => open(l) && l.follow && l.follow <= day();
  const urgent = l => l.stage === 'new' && /dangerous/i.test(l.urgency || '');
  const intl = p => { const d = (p || '').replace(/[^\d+]/g, ''); return d.startsWith('+') ? d.slice(1) : d.startsWith('00') ? d.slice(2) : d.startsWith('0') ? '353' + d.slice(1) : d; };
  const job = l => l.jobs || (l.kind === 'callback' ? 'Call back' : 'Enquiry');
  const message = l => {
    const hi = `Hi ${(l.name || '').split(' ')[0]}, Paddy from Abatis Tree Services here. `;
    return hi + (l.stage === 'quoted' ? 'Just checking you got my quote. Any questions, give me a ring.' : l.stage === 'visit' ? `I’ll see you${l.follow ? ' on ' + nice(l.follow) : ''} to look at the tree.` : 'Thanks for getting in touch. When would suit for me to call out and have a look?');
  };

  let leads = [], stage = 'open', query = '', current = null, loaded = false;
  const stats = el('dl', { class: 'stats' }), tabs = el('p', { class: 'tabs', role: 'group', 'aria-label': 'Show leads' }), list = el('ul', { class: 'leads' }), detail = el('article', { class: 'lead', 'aria-live': 'off' }), status = el('p', { class: 'say', role: 'status' });
  const search = el('input', { type: 'text', id: 'find-lead', placeholder: 'Name, phone or area', 'aria-label': 'Search leads', oninput: e => { query = e.target.value.toLowerCase(); draw(); } });
  const say = t => { status.textContent = t; clearTimeout(say.t); say.t = setTimeout(() => status.textContent = '', 5000); };
  const save = async (l, change, done) => { try { await store.change(l.id, change); Object.assign(l, change.note ? { log: [...(l.log || []), { t: Date.now(), text: change.note }] } : change); say(done || 'Saved'); draw(); } catch (e) { say(e.message || 'That didn’t save. Please try again.'); } };

  function draw() {
    const month = day().slice(0, 7);
    const won = leads.filter(l => l.stage === 'won' && day(new Date(l.created)).startsWith(month));
    stats.replaceChildren(...[['To ring', leads.filter(l => l.stage === 'new').length], ['Follow-ups due', leads.filter(due).length], ['Quotes waiting', euro(leads.filter(l => l.stage === 'quoted').reduce((a, l) => a + +l.value, 0))], ['Won from this month’s leads', euro(won.reduce((a, l) => a + +l.value, 0))]].map(([k, v]) => el('section', {}, el('dt', {}, k), el('dd', {}, String(v)))));
    const groups = [['open', 'Open', leads.filter(open).length], ...STAGES.map(([k, n]) => [k, n, leads.filter(l => l.stage === k).length])];
    tabs.replaceChildren(...groups.map(([k, n, c]) => el('button', { type: 'button', 'aria-pressed': String(stage === k), onclick: () => { stage = k; draw(); } }, `${n} ${c}`)));
    const rank = l => urgent(l) ? 0 : due(l) ? 1 : l.stage === 'new' ? 2 : 3;
    const shown = leads.filter(l => (query ? [l.name, l.phone, l.area, l.jobs, l.message].join(' ').toLowerCase().includes(query) : stage === 'open' ? open(l) : l.stage === stage)).sort((a, b) => rank(a) - rank(b) || b.created - a.created);
    list.replaceChildren(...shown.map(l => el('li', {}, el('button', { type: 'button', 'aria-current': current === l.id ? 'true' : false, onclick: () => choose(l.id) },
      el('b', {}, l.name || 'No name'), el('time', {}, ago(l.created)), el('span', {}, [job(l), l.area].filter(Boolean).join(', ')),
      el('em', { class: urgent(l) ? 'hot' : due(l) ? 'due' : '' }, urgent(l) ? 'Urgent' : due(l) ? 'Follow up' : stageName(l.stage))))));
    if (!shown.length) list.append(el('li', { class: 'none' }, !loaded ? 'Loading…' : query ? 'No leads match that search.' : leads.length ? 'Nothing here.' : 'No leads yet. Enquiries from the website will land here.'));
  }

  function choose(id) { current = id; root.classList.toggle('reading', !!id); draw(); drawLead(); if (id) { detail.querySelector('h2')?.focus(); } }

  function drawLead() {
    const l = leads.find(x => x.id === current);
    if (!l) return detail.replaceChildren(el('p', { class: 'hint' }, 'Pick a lead to see the details.'));
    const move = s => save(l, { stage: s, note: `Moved to ${stageName(s)}` }).then(() => { l.stage = s; draw(); drawLead(); });
    const fact = (k, v) => v && [el('dt', {}, k), el('dd', {}, v)];
    const num = (l.phone || '').replace(/[^\d+]/g, '');
    const note = el('textarea', { id: 'lead-note', rows: 2 });
    detail.replaceChildren(...[
      el('button', { class: 'btn alt backto', type: 'button', onclick: () => choose(null) }, 'Back to list'),
      el('h2', { tabindex: -1 }, l.name || 'No name'),
      urgent(l) && el('p', { class: 'flag' }, 'They say it’s dangerous now. Ring first.'),
      el('p', { class: 'btns' }, num && el('a', { class: 'btn go', href: 'tel:' + num }, `Call ${l.phone}`), num && el('a', { class: 'btn alt', href: `sms:${num}?&body=${encodeURIComponent(message(l))}` }, 'Text'), num && el('a', { class: 'btn alt', href: `https://wa.me/${intl(l.phone)}?text=${encodeURIComponent(message(l))}`, target: '_blank', rel: 'noopener' }, 'WhatsApp'), l.email && el('a', { class: 'btn alt', href: `mailto:${l.email}?subject=${encodeURIComponent('Your tree enquiry')}&body=${encodeURIComponent(message(l))}` }, 'Email')),
      el('p', { class: 'stages', role: 'group', 'aria-label': 'Stage' }, STAGES.map(([k, n]) => el('button', { type: 'button', 'aria-pressed': String(l.stage === k), onclick: () => l.stage === k || move(k) }, n))),
      el('p', { class: 'next' }, el('b', {}, 'Next: '), NEXT[l.stage]),
      el('section', { class: 'pair' },
        el('label', { class: 'fl' }, 'Follow up on', el('input', { type: 'date', id: 'lead-follow', value: l.follow || '', onchange: e => save(l, { follow: e.target.value }, 'Follow-up saved') })),
        el('label', { class: 'fl' }, 'Quote (€)', el('input', { type: 'number', id: 'lead-value', min: 0, step: 10, value: l.value || '', onchange: e => save(l, { value: Math.max(0, +e.target.value || 0) }, 'Quote saved') }))),
      el('dl', { class: 'facts' }, fact('Job', l.jobs), fact('How soon', l.urgency), fact('Area', l.area && el('a', { href: 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(l.area + ', Dublin'), target: '_blank', rel: 'noopener' }, l.area)), fact('Access', l.access), fact('Best time to ring', l.besttime), fact('Message', l.message), fact('Came from', l.source), fact('Received', new Date(l.created).toLocaleString('en-IE', { dateStyle: 'medium', timeStyle: 'short' }))),
      l.photos?.length && store.photo ? el('p', { class: 'shots' }, l.photos.map((p, i) => el('a', { href: store.photo(p), target: '_blank', rel: 'noopener' }, el('img', { src: store.photo(p), alt: `Photo ${i + 1} from ${l.name}` })))) : l.photoCount ? el('p', { class: 'hint' }, `${l.photoCount} photo(s) were attached. The preview doesn’t keep photos; the live site does.`) : null,
      el('label', { class: 'fl' }, 'Add a note', note),
      el('button', { class: 'btn alt', type: 'button', onclick: () => note.value.trim() && save(l, { note: note.value.trim() }, 'Note added').then(drawLead) }, 'Save note'),
      el('ul', { class: 'log' }, [...(l.log || [])].reverse().map(n => el('li', {}, el('time', {}, ago(n.t)), n.text))),
      el('button', { class: 'btn del', type: 'button', onclick: async e => {
        const b = e.target;
        if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Press again to delete for good'; return setTimeout(() => { delete b.dataset.sure; b.textContent = 'Delete lead'; }, 4000); }
        try { await store.remove(l.id); leads = leads.filter(x => x !== l); choose(null); say('Lead deleted'); } catch (x) { say(x.message); }
      } }, 'Delete lead')].filter(Boolean));
  }

  const add = el('form', { class: 'add', hidden: true, onsubmit: async e => {
    e.preventDefault();
    const lead = Object.fromEntries(new FormData(e.target)); if (!lead.name.trim()) return say('Please add a name.');
    try { const id = await store.add(lead); e.target.reset(); e.target.hidden = true; say('Lead added'); stage = 'open'; current = id; } catch (x) { say(x.message); }
  } }, ...[['name', 'Name', 'text'], ['phone', 'Phone', 'tel'], ['area', 'Area', 'text'], ['jobs', 'Job', 'text'], ['message', 'Details', 'text']].map(([n, t, type]) => el('label', { class: 'fl' }, t, el('input', { type, name: n, id: 'add-' + n }))), el('button', { class: 'btn go' }, 'Save lead'));

  const csv = () => {
    const cols = ['created', 'name', 'phone', 'email', 'area', 'jobs', 'urgency', 'stage', 'value', 'follow', 'source', 'message'];
    const cell = v => { let s = String(v ?? ''); if (/^[=+\-@\t]/.test(s)) s = "'" + s; return '"' + s.replaceAll('"', '""') + '"'; }; // stops a spreadsheet running it as a formula
    const rows = leads.map(l => cols.map(c => cell(c === 'created' ? new Date(l.created).toLocaleString('en-IE') : l[c])).join(','));
    el('a', { href: URL.createObjectURL(new Blob(['\ufeff' + [cols.join(','), ...rows].join('\r\n')], { type: 'text/csv' })), download: `abatis-leads-${day()}.csv` }).click();
  };

  root.replaceChildren(
    el('header', { class: 'bar1' }, el('h1', {}, 'Leads'), el('p', { class: 'btns' }, el('button', { class: 'btn go', type: 'button', onclick: () => { add.hidden = !add.hidden; add.hidden || add.querySelector('input').focus(); } }, 'Add a phone lead'), store.canExport && el('button', { class: 'btn alt', type: 'button', onclick: csv }, 'Download spreadsheet'))),
    status, add, stats, el('section', { class: 'tools' }, tabs, search), el('section', { class: 'split' }, list, detail));
  draw(); drawLead();
  store.watch(all => {
    const was = leads.find(l => l.id === current); leads = all; loaded = true; draw();
    const now = leads.find(l => l.id === current), busy = detail.contains(document.activeElement) && /INPUT|TEXTAREA/.test(document.activeElement.tagName);
    if (!busy && (!was || !now || JSON.stringify([was.stage, was.log?.length]) !== JSON.stringify([now.stage, now.log?.length]))) drawLead();
  }, e => { loaded = true; draw(); say(e.message || 'Leads couldn’t load.'); });
}
