// Each interactive part of a page carries data-ui="name". The matching function below runs it.
// The words and links are all in the page itself, so search engines can read everything.
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Remembers what someone was looking at, so the quote form starts with it filled in.
const remember = h => { try { sessionStorage.setItem('abatis', JSON.stringify(h)); } catch {} };
const hints = () => { try { return JSON.parse(sessionStorage.getItem('abatis')) || {}; } catch { return {}; } };
const pageName = el => $('h1', el.closest('main') || document)?.textContent || 'Website';
addEventListener('click', e => {
  const a = e.target.closest('a[data-quote]');
  if (a) remember({ job: a.dataset.job, note: a.dataset.note, urgency: a.dataset.urgency, source: pageName(a) });
}, true);

// Sends a lead to leads/submit.php. The preview swaps this for its own store.
const HERE = document.currentScript.src;
let send = async (lead, photos = []) => {
  const body = new FormData();
  Object.entries(lead).forEach(([k, v]) => body.append(k, v ?? ''));
  photos.forEach((p, i) => body.append('photos[]', p, `photo-${i + 1}.jpg`));
  try { const r = await fetch(new URL('leads/submit.php', HERE), { method: 'POST', body }); return { ...await r.json(), fixable: r.status === 422 }; }
  catch { return { ok: false, error: 'That didn’t go through.' }; }
};
// Makes a photo small enough to send quickly from a phone.
const shrink = async file => {
  const img = await createImageBitmap(file, { imageOrientation: 'from-image' }), k = Math.min(1, 1600 / Math.max(img.width, img.height));
  const c = document.createElement('canvas'); c.width = img.width * k; c.height = img.height * k; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return new Promise((yes, no) => c.toBlob(b => b ? yes(b) : no(), 'image/jpeg', .82));
};
const thanks = (form, name, r = {}) => {
  const box = document.createElement('section'), h = document.createElement('h2'), p = document.createElement('p'), q = document.createElement('p');
  box.className = 'done'; h.tabIndex = -1; h.textContent = `Thanks, ${name.trim().split(' ')[0]}. Paddy has your details.`;
  p.textContent = 'He’ll ring you to talk about the tree and arrange a time to see it.' + (r.skipped ? ' Some photos couldn’t be added, so have them handy.' : '');
  const a = document.createElement('a'); a.href = 'tel:+353872519969'; a.textContent = '087 251 9969'; q.append('Can’t wait? Ring him on ', a, '.');
  box.append(h, p, q); form.replaceWith(box); h.focus({ preventScroll: true }); box.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' });
};

// The tree and the tree rings are drawn here, in the browser, so the pages stay small.
const rand = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const loop = (pts, k = 0) => { const m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], r = n => n.toFixed(k); let e = m(pts.at(-1), pts[0]), d = `M${r(e[0])} ${r(e[1])}`; pts.forEach((p, i) => { e = m(p, pts[(i + 1) % pts.length]); d += `Q${r(p[0])} ${r(p[1])} ${r(e[0])} ${r(e[1])}`; }); return d + 'Z'; };
const SVG = 'http://www.w3.org/2000/svg', mk = (tag, at) => { const n = document.createElementNS(SVG, tag); for (const k in at) n.setAttribute(k, at[k]); return n; };
const draw = {
  // Letters on each part say which cut removes it: t thinning, r reduction, f lifting.
  tree(g) {
    const R = rand(21), u = (a, b) => a + R() * (b - a), cx = 300, cy = 235, rx = 235, ry = 205, wood = [], leaves = [];
    const inside = (x, y, k = 1) => ((x - cx) / (rx * k)) ** 2 + ((y - cy) / (ry * k)) ** 2 <= 1;
    const blob = (x, y, s) => loop(Array.from({ length: 9 }, (_, k) => [x + s * u(.72, 1.12) * Math.cos(k * Math.PI * 2 / 9), y + s * u(.66, 1) * Math.sin(k * Math.PI * 2 / 9)]));
    const grow = (x, y, a, l, w, dep, fl) => {
      const x2 = x + l * Math.cos(a), y2 = y + l * Math.sin(a);
      if (!inside(x2, y2)) return;
      const f = new Set(fl);
      if ((dep === 1 || dep === 2) && R() < (fl.length ? .25 : .3)) f.add('t');
      const b = u(-9, 9);
      wood.push(mk('path', { class: [...f].join(' '), d: `M${x | 0} ${y | 0}Q${(x + x2) / 2 + b | 0} ${(y + y2) / 2 + b | 0} ${x2 | 0} ${y2 | 0}`, 'stroke-width': w.toFixed(1) }));
      if (dep <= 2) for (let n = dep ? 2 : 3; n--;) {
        const px = x2 + u(-15, 15), py = y2 + u(-13, 13), lit = (cy - py) / ry * .6 + (cx - px) / rx * .4 + u(-.3, .3), ff = new Set(f);
        if (!inside(px, py, .82) && R() < .35) ff.add('r');
        leaves.push([lit, mk('path', { class: ['l', ...ff].join(' '), d: blob(px, py, u(13, 21)), fill: lit > .45 ? '#7fae4b' : lit > .1 ? '#5c9440' : lit > -.3 ? '#417a36' : '#2c5f2d', style: `--d:${u(0, .45).toFixed(2)}s` })]);
      }
      if (dep) for (const t of dep % 2 ? [-.5, .42] : [-.42, .05, .5]) grow(x2, y2, a + t + u(-.16, .16), l * u(.72, .86), w * .66, dep - 1, [...f]);
    };
    [[-1.62, 330, 92, []], [-2.25, 350, 96, []], [-.95, 345, 96, []], [-2.85, 392, 92, ['f']], [-.28, 398, 92, ['f']], [-2.6, 372, 60, ['f']], [-.5, 376, 60, ['f']]].forEach(([a, y, l, fl]) => grow(300, y, a, l, fl.length ? 11 : 17, 4, fl));
    const w = mk('g', { fill: 'none', stroke: '#5a4735', 'stroke-linecap': 'round' }), lv = mk('g', {});
    w.append(...wood); lv.append(...leaves.sort((a, b) => a[0] - b[0]).map(x => x[1])); g.append(w, lv);
  },
  // One ring for every year from 1939 to 2026.
  rings(g) {
    const R = rand(39), ph = [R() * 6.28, R() * 6.28, R() * 6.28], N = 88, K = 20, svg = g.ownerSVGElement;
    const rad = (i, a) => (12 + i * 2.95) * (1 + .05 * Math.sin(a + ph[0]) + .03 * Math.sin(2 * a + ph[1]) + .014 * Math.sin(5 * a + ph[2]) * i / N);
    const ring = i => loop(Array.from({ length: K }, (_, k) => { const a = k * Math.PI * 2 / K; return [300 + rad(i, a) * Math.cos(a), 300 + rad(i, a) * Math.sin(a)]; }), 1);
    for (let i = 0; i < N; i++) { const y = 1939 + i, mark = [1939, 1948, 2022].includes(y); g.append(mk('path', { 'data-y': y, d: ring(i), fill: 'none', stroke: mark ? '#e2560a' : '#9a6c3c', 'stroke-width': mark ? 4 : [.8, 1, 1.5][R() * 3 | 0] })); }
    $('.bark', svg).setAttribute('d', ring(87)); $('.disc', svg).setAttribute('d', ring(87));
  },
};
$$('[data-draw]').forEach(g => { try { draw[g.dataset.draw](g); } catch (e) { console.error(e); } });

const ui = {
  menu(header) {
    const button = $('.menu', header), nav = $('nav', header);
    const set = open => { nav.classList.toggle('open', open); button.setAttribute('aria-expanded', open); $('span', button).textContent = open ? 'Close' : 'Menu'; };
    button.onclick = () => set(!nav.classList.contains('open'));
    nav.onclick = e => e.target.closest('a') && set(false);
    header.onkeydown = e => e.key === 'Escape' && set(false);
  },

  picker(el) {
    const tabs = $$('[role=tab]', el), panels = $$('[role=tabpanel]', el);
    const show = (n, focus) => {
      tabs.forEach((t, i) => { t.setAttribute('aria-selected', i === n); t.tabIndex = i === n ? 0 : -1; panels[i].hidden = i !== n; });
      if (focus) tabs[n].focus();
    };
    tabs.forEach((t, i) => {
      t.onclick = () => show(i);
      t.onkeydown = e => {
        const to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
        if (to !== undefined) { e.preventDefault(); show((to + tabs.length) % tabs.length, true); }
      };
    });
    show(0);
  },

  crown(el) {
    const tree = $('svg', el), out = $('output', el);
    el.onchange = e => { tree.dataset.cut = e.target.value; out.innerHTML = $(`template[data-for=${e.target.value}]`, el).innerHTML; };
  },

  rings(el) {
    const slider = $('input', el), out = $('output', el), button = $('button', el), disc = $('.disc', el), bark = $('.bark', el);
    const rings = $$('path[data-y]', el), events = Object.fromEntries($$('template', el).map(t => [t.dataset.year, t.innerHTML]));
    let timer;
    const show = year => {
      slider.value = year;
      rings.forEach(r => { r.style.opacity = +r.dataset.y <= year ? '' : 0; if (+r.dataset.y === +year) { disc.setAttribute('d', r.getAttribute('d')); bark.setAttribute('d', r.getAttribute('d')); } });
      const past = Math.max(...Object.keys(events).map(Number).filter(y => y <= year));
      out.innerHTML = `<b>${+year}</b>${events[past]}`;
    };
    const stop = () => { clearInterval(timer); timer = 0; $('span', button).textContent = 'Play from 1939'; };
    button.onclick = () => {
      if (timer) return stop();
      if (calm) return show(2026);
      let year = 1939; show(year); $('span', button).textContent = 'Pause';
      timer = setInterval(() => { show(++year); if (year >= 2026) stop(); }, 110);
    };
    slider.oninput = () => { stop(); show(slider.value); };
    show(2026);
  },

  months(el) {
    const month = new Date().getMonth(), item = $$('.months li', el)[month], name = new Date().toLocaleDateString('en-IE', { month: 'long' });
    item.setAttribute('aria-current', 'date');
    $('.now', el).textContent = item.classList.contains('shut')
      ? `It’s ${name}, so hedge cutting is restricted. Ring Paddy now to plan for September.`
      : `It’s ${name}, so hedges can be cut. The season closes at the end of February.`;
  },

  photos(el) {
    const links = $$('a', el), box = $('dialog'), img = $('img', box), text = $('p', box);
    let at = 0;
    const show = n => { at = (n + links.length) % links.length; const i = $('img', links[at]); img.src = i.src; img.alt = i.alt; text.textContent = links[at].closest('figure').querySelector('figcaption').textContent; };
    links.forEach((a, i) => a.onclick = e => { e.preventDefault(); show(i); box.showModal(); });
    box.onclick = e => { const act = e.target.closest('button')?.value; if (act) act === 'close' ? box.close() : show(at + +act); else if (e.target === box) box.close(); };
    box.onkeydown = e => { if (e.key === 'ArrowRight') show(at + 1); if (e.key === 'ArrowLeft') show(at - 1); };
  },

  // Leaves blow across the opening photo. Moving the pointer stirs them.
  leaves(canvas) {
    if (calm) return canvas.remove();
    const ctx = canvas.getContext('2d'), colours = ['#7fae4b', '#5c9440', '#c98a2b', '#e0a93d', '#a9602a'];
    const leaf = new Path2D('M0 -10C6 -7 7 1 0 10C-7 1 -6 -7 0 -10Z');
    let w, h, wind = 0, last = 0, frame = 0;
    const make = any => ({ x: Math.random() * w * 1.2 - w * .2, y: any ? Math.random() * h : -20, s: .6 + Math.random() * .9, a: Math.random() * 6, spin: (Math.random() - .5) * 1.6, p: Math.random() * 6, c: colours[Math.random() * colours.length | 0] });
    const size = () => { w = canvas.clientWidth; h = canvas.clientHeight; const d = Math.min(devicePixelRatio, 2); canvas.width = w * d; canvas.height = h * d; ctx.setTransform(d, 0, 0, d, 0, 0); };
    size(); addEventListener('resize', size);
    const all = Array.from({ length: w < 700 ? 9 : 20 }, () => make(true));
    const draw = now => {
      const t = Math.min((now - last) / 1000, .05); last = now; wind *= .97;
      ctx.clearRect(0, 0, w, h);
      for (const l of all) {
        l.p += t * 1.7; l.y += (24 + 26 * l.s) * t; l.x += (16 + Math.sin(l.p) * 34 + wind * l.s) * t; l.a += (l.spin + wind * .012) * t;
        if (l.y > h + 20 || l.x > w + 60 || l.x < -w * .3) Object.assign(l, make(false));
        ctx.save(); ctx.translate(l.x, l.y); ctx.rotate(l.a); ctx.scale(l.s * (.35 + .65 * Math.abs(Math.cos(l.p))), l.s); ctx.fillStyle = l.c; ctx.fill(leaf); ctx.restore();
      }
      frame = requestAnimationFrame(draw);
    };
    canvas.parentElement.addEventListener('pointermove', e => wind = Math.max(-340, Math.min(340, wind + e.movementX * 4)));
    new IntersectionObserver(([e]) => { cancelAnimationFrame(frame); if (e.isIntersecting) { last = performance.now(); frame = requestAnimationFrame(draw); } }).observe(canvas);
  },

  // Warning signs in, plain advice out. The answers can go straight into the quote form.
  // Short, personal advice: the most serious sign ticked leads, with a line on how Paddy helps.
  check(el) {
    const out = $('.verdict', el), link = $('a[data-send]', el);
    el.onchange = () => {
      const picked = $$('input:checked', el), of = l => picked.filter(i => i.dataset.level === l);
      const now = of('now'), soon = of('soon'), near = of('context').length > 0;
      const lead = picked.find(i => i.value.includes('wires')) || now[0] || soon[0] || picked[0];
      const n = picked.length;
      out.dataset.level = now.length ? 'now' : n ? 'soon' : '';
      $('h3', out).textContent = !n ? 'Nothing ticked yet' : now.length && near ? 'Get this looked at soon' : now.length ? 'Worth a look soon' : soon.length ? 'Not urgent, but worth checking' : 'Nothing worrying yet';
      $('p', out).textContent = !n ? 'Tick anything you’ve noticed. If nothing fits, check again after the next storm.'
        : `${lead.dataset.do} ${lead.dataset.paddy}` + (n > 1 ? ` Tell him about ${n === 2 ? 'both things' : `all ${n} things`} you ticked.` : '');
      link.parentElement.hidden = !n;
      link.dataset.note = n ? 'From the tree check: ' + picked.map(i => i.value).join('; ') + '.' : '';
      link.dataset.urgency = now.length ? 'Dangerous now' : soon.length ? 'Next few weeks' : 'Just planning';
    };
  },

  callback(form) {
    const err = $('.err', form), button = $('button', form);
    form.onsubmit = async e => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(form));
      const bad = !f.name.trim() ? ['name', 'Please add your name.'] : f.phone.replace(/\D/g, '').length < 7 ? ['phone', 'Please check the phone number.'] : 0;
      if (bad) { err.textContent = bad[1]; return form.elements[bad[0]].focus(); }
      button.disabled = true; err.textContent = 'Sending…';
      const r = await send({ ...f, kind: 'callback', source: 'Call-back form, ' + pageName(form) });
      button.disabled = false;
      r.ok ? thanks(form, f.name) : err.textContent = r.error + (r.fixable ? '' : ' You can ring Paddy on 087 251 9969.');
    };
  },

  quote(form) {
    const steps = $$('fieldset', form), next = $('#q-next'), back = $('#q-back'), err = $('#q-err'), drop = $('.drop', form), thumbs = $('.thumbs', form);
    const val = id => $('#' + id).value.trim(), picked = name => $$(`[name=${name}]:checked`, form).map(c => c.value).join(', ');
    const checks = [
      () => picked('job') ? '' : ['Pick at least one, or choose “Not sure”.', 'q-j0'],
      () => val('q-area') ? '' : ['Please add your area or Eircode.', 'q-area'],
      () => !val('q-name') ? ['Please add your name.', 'q-name'] : val('q-phone').replace(/\D/g, '').length < 7 ? ['Please check the phone number.', 'q-phone'] : '',
    ];
    let at = 0, photos = [];
    const go = (n, focus = true) => {
      at = n; err.textContent = '';
      steps.forEach((s, i) => s.hidden = i !== n);
      back.hidden = n === 0; next.textContent = n === steps.length - 1 ? 'Send to Paddy' : 'Next';
      $('#q-step').textContent = `Step ${n + 1} of ${steps.length}`; $('.prog', form).value = n + 1;
      if (focus) $('input,textarea', steps[n]).focus();
    };
    const showPhotos = () => thumbs.replaceChildren(...photos.map((p, i) => { const b = document.createElement('button'), im = new Image(), s = document.createElement('span'); b.type = 'button'; b.ariaLabel = `Remove photo ${i + 1}`; im.src = p.url; im.alt = ''; s.textContent = 'Remove'; b.append(im, s); b.onclick = () => { URL.revokeObjectURL(p.url); photos.splice(i, 1); showPhotos(); }; return b; }));
    const addPhotos = async files => {
      err.textContent = '';
      for (const f of files) {
        if (photos.length >= 4) { err.textContent = 'Four photos is the most you can add.'; break; }
        try { const blob = await shrink(f); photos.push({ blob, url: URL.createObjectURL(blob) }); } catch { err.textContent = `“${f.name}” couldn’t be read. Try a JPG or PNG.`; }
      }
      showPhotos();
    };
    $('input', drop).onchange = e => { addPhotos([...e.target.files]); e.target.value = ''; };
    drop.ondragover = e => { e.preventDefault(); drop.classList.add('over'); };
    drop.ondragleave = () => drop.classList.remove('over');
    drop.ondrop = e => { e.preventDefault(); drop.classList.remove('over'); addPhotos([...e.dataTransfer.files]); };
    form.addEventListener('change', () => $('#q-danger').hidden = picked('urgency') !== 'Dangerous now');

    form.onsubmit = async e => {
      e.preventDefault();
      const problem = checks[at]();
      if (problem) { err.textContent = problem[0]; return $('#' + problem[1]).focus(); }
      if (at < steps.length - 1) return go(at + 1);
      next.disabled = true; err.textContent = 'Sending…';
      const lead = { kind: 'quote', jobs: picked('job'), urgency: picked('urgency'), area: val('q-area'), access: val('q-access'), name: val('q-name'), phone: val('q-phone'), email: val('q-email'), besttime: picked('besttime'), message: val('q-more'), source: hints().source || 'Quote form', website: $('[name=website]', form).value };
      const r = await send(lead, photos.map(p => p.blob));
      next.disabled = false;
      if (r.ok) return remember({}), thanks(form, lead.name, r);
      if (r.fixable) return err.textContent = r.error;
      // If the website can't take it, the customer can still send the same words by email.
      const text = `Hi Paddy,\n\nI'd like a free estimate.\n\nJob: ${lead.jobs}\nHow soon: ${lead.urgency}\nArea: ${lead.area}\nAccess: ${lead.access}\nName: ${lead.name}\nPhone: ${lead.phone}\n\n${lead.message}`;
      const a = document.createElement('a'); a.href = `mailto:paddylynedublin@gmail.com?subject=${encodeURIComponent('Free estimate: ' + lead.area)}&body=${encodeURIComponent(text)}`; a.textContent = 'send it as an email';
      err.replaceChildren(r.error + ' Please ring 087 251 9969, or ', a, '.');
    };
    back.onclick = () => go(at - 1);
    const prefill = () => {
      const h = hints();
      $$('[name=job]', form).forEach(c => { if (h.job === c.value) c.checked = true; });
      $$('[name=urgency]', form).forEach(c => { if (h.urgency === c.value) c.checked = true; });
      if (h.note && !val('q-more')) $('#q-more').value = h.note;
      form.dispatchEvent(new Event('change'));
    };
    addEventListener('hashchange', prefill); prefill(); go(0, false);
  },
};

$$('[data-ui]').forEach(el => { try { ui[el.dataset.ui](el); } catch (e) { console.error(el.dataset.ui, e); } });
