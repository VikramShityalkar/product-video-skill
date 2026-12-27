// Learn an app from the outside, using only the browser. Needs no code and no documents.
//   explore.js login <project> <url> <name>            a window opens, the user signs in and closes it
//   explore.js map <project> <url> [name] [max pages]  visits pages by their links; never presses buttons or submits forms
const fs = require('fs'), path = require('path'), { launch, isLocal } = require('./capture-lib.js')
const [cmd, proj, url, name, max = '40'] = process.argv.slice(2), work = path.resolve(proj || '.', 'work'), auth = (n) => path.join(work, `auth-${n}.json`)
const RISKY = /log-?out|sign-?out|delete|remove|cancel|unsubscribe|deactivate|disable|approve|reject|export|download|print/i
async function login() {
  const b = await launch({ headless: false }), ctx = await b.newContext({ viewport: null, ignoreHTTPSErrors: isLocal(url) }), page = await ctx.newPage(); await page.goto(url)
  console.log('Waiting for the user to sign in and close the window...')
  // save a copy now and then in case the whole browser is closed, and once more after the window closes
  let state, last = 0; const keep = async () => { state = (await ctx.storageState().catch(() => null)) || state }
  while (b.isConnected() && ctx.pages().length) { if (Date.now() - last > 2500) { await keep(); last = Date.now() } await new Promise((r) => setTimeout(r, 200)) }
  if (b.isConnected()) await keep()
  await b.close().catch(() => {}); if (!state) throw Error('window closed too early'); fs.writeFileSync(auth(name), JSON.stringify(state)); console.log('Saved the session. Treat this file as a password:', auth(name))
}
async function map() {
  const signed = name && name !== '-'; if (signed && !fs.existsSync(auth(name))) throw Error(`no saved session for "${name}"; run login first`)
  const dir = path.join(work, 'explore-' + (signed ? name : 'visitor')); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true })
  const b = await launch(), ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: false, ignoreHTTPSErrors: isLocal(url), ...(signed && { storageState: auth(name) }) })
  await ctx.route('**/*', (r) => (['DELETE', 'PUT', 'PATCH'].includes(r.request().method()) ? r.abort() : r.continue()))
  const origin = new URL(url).origin, clean = (h) => { const u = new URL(h); if (!/^#!?\//.test(u.hash)) u.hash = ''; return u.href }
  // pages that differ only by an id or a query are one kind of page
  const kind = (h) => { const u = new URL(h); return (u.pathname + u.hash.split('?')[0]).replace(/[0-9a-f]{8}-[0-9a-f-]{20,}|\d+/gi, 'N') }
  // a shop or a blog has hundreds of similar pages: take a few from each folder, and the rest only if there is room
  const later = [], folder = {}, parent = (h) => kind(h).replace(/\/(index\.\w+)?$/, '').replace(/[^/]*$/, '')
  const queue = [clean(url)], seen = new Set([kind(url)]), out = [], skipped = new Set(); let active = 0
  const visit = async (page) => {
    for (;;) {
      if (out.length + active >= +max) return
      const u = queue.shift() ?? (active ? undefined : later.shift()); if (!u) { if (!active) return; await page.waitForTimeout(200); continue }
      active++
      try {
        await page.goto('about:blank'); await page.goto(u, { timeout: 20000 }); await page.waitForLoadState('networkidle', { timeout: 6000 }).catch(() => {}); await page.waitForTimeout(600)
        const d = await page.evaluate(() => {
          const vis = (e) => e.offsetParent !== null || getComputedStyle(e).position === 'fixed', t = (e) => (e.getAttribute('aria-label') || e.innerText || e.placeholder || e.value || '').trim().replace(/\s+/g, ' ').slice(0, 80)
          const all = (q, f = t) => [...new Set([...document.querySelectorAll(q)].filter(vis).map(f).filter(Boolean))]
          return { title: document.title, headings: all('h1,h2,h3'), menu: all('nav a,aside a,[role=navigation] a,[role=menuitem],[role=tab]'), buttons: all('button,[role=button],input[type=submit]').slice(0, 25), columns: all('th').slice(0, 25),
            fields: all('input:not([type=hidden]),select,textarea', (e) => (e.labels?.[0]?.childNodes[0]?.textContent || e.getAttribute('aria-label') || e.placeholder || e.name || '').trim().slice(0, 50)).slice(0, 25),
            links: [...document.querySelectorAll('a[href]')].map((a) => [a.href, (a.innerText || '').trim().slice(0, 50), a.hasAttribute('download')]) }
        })
        const img = String(out.length).padStart(2, '0') + '.png', row = { url: u, landed: page.url(), img, ...d }; out.push(row); await page.screenshot({ path: path.join(dir, img) })
        for (const [h, label, dl] of d.links) {
          if (!h.startsWith(origin)) continue
          if (dl || RISKY.test(h + ' ' + label) || /\.(pdf|zip|csv|xlsx?|docx?)(\?|$)/i.test(h)) { skipped.add(label || h); continue }
          const c = clean(h); if (!seen.has(kind(c))) { seen.add(kind(c)); const f = parent(c); folder[f] = (folder[f] || 0) + 1; (folder[f] > 15 ? later : queue).push(c) }
        }
      } catch (e) { console.log('could not open', u, e.message.split('\n')[0]) }
      active--
    }
  }
  await Promise.all([1, 2, 3].map(async () => visit(await ctx.newPage()))); await b.close()
  const L = (k, a) => (a.length ? `- ${k}: ${a.join(' | ')}\n` : '')
  fs.writeFileSync(path.join(dir, 'map.md'), `# ${out.length} pages found\n\n` + (skipped.size ? `Links not followed, to be safe: ${[...skipped].join(' | ')}\n\n` : '') + (queue.length + later.length ? `Stopped at the page limit; ${queue.length + later.length} more pages were waiting.\n\n` : '') + L('Menu', [...new Set(out.flatMap((p) => p.menu))]) + '\n' +
    out.map((p) => `## ${p.headings[0] || p.title || p.url}\n${p.url}${p.landed !== p.url ? ' → ' + p.landed : ''} (${p.img})\n${L('Headings', p.headings.slice(1))}${L('Fields', p.fields)}${L('Buttons', p.buttons)}${L('Table columns', p.columns)}`).join('\n'))
  console.log(`${out.length} pages. Read ${path.join(dir, 'map.md')} and look at the pictures.`)
}
;({ login, map }[cmd] || (async () => { throw Error('use login or map') }))().catch((e) => { console.log('FAILED', e.message); process.exit(1) })
