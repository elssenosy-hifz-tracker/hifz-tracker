// Test of the demo build (public-demo/): sample data, roles, saving, reset, and no Firebase traffic.
// Run from firebase/:  npm run test:demo   (builds the demo first; needs Chrome, or PW_BUNDLED=1 for Playwright's Chromium)
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import { serve } from '../scripts/serve.mjs';

const PORT = 5174;
const BASE = `http://127.0.0.1:${PORT}/`;
const results = [];
const ok = (name, cond, extra = '') => { results.push(`${cond ? 'PASS' : 'FAIL'} ${name}${extra ? ` — ${extra}` : ''}`); };
// Anything Firebase-shaped is forbidden; fonts and other public assets the app uses are fine.
const FIREBASE = /firebaseio|firebaseapp|firestore\.googleapis|identitytoolkit|securetoken|firebaseinstallations|hifz-tracker-cd6d0/;

const server = await serve(fileURLToPath(new URL('../../public-demo', import.meta.url)), PORT);
const browser = await chromium.launch(process.env.PW_BUNDLED ? {} : { channel: 'chrome' });
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  // the first-visit tour is tested on its own; other checks start with it already seen
  await ctx.addInitScript(() => { try { localStorage.setItem('hifz.tour', '1'); } catch (_) {} });
  const page = await ctx.newPage();
  const errs = [];
  const firebaseCalls = [];
  page.on('pageerror', (e) => errs.push(String(e.message)));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); });
  page.on('request', (r) => { if (FIREBASE.test(r.url())) firebaseCalls.push(r.url()); });
  const reloadBy = (act) => Promise.all([page.waitForEvent('load'), act()]);
  const ready = () => page.waitForFunction(() => typeof loaded !== 'undefined' && loaded && students.length > 0, null, { timeout: 20000 });

  await page.goto(BASE);
  await ready();
  ok('demo app starts with the sample school', await page.evaluate(() => students.length === 6 && events.length > 20 && TEACHERS.length === 4));
  ok('preview banner is shown', /made-up sample data/i.test(await page.textContent('#hifzDemo')));
  ok('starts as owner (not substitute mode)', !(await page.evaluate(() => document.body.classList.contains('sub'))));

  // a change survives a reload (saved in this browser)
  await page.evaluate(async () => { await (await claude.use('db')).doc('students/s1').update({ name: 'Yusuf Changed' }); });
  await page.waitForTimeout(400);
  await page.reload();
  await ready();
  ok('changes are kept after reload', await page.evaluate(() => students.find((s) => s.id === 's1').name === 'Yusuf Changed'));

  // student mushaf: A+ makes the text larger without making the page wider than the screen
  await page.evaluate(() => { go({ name: 'mushaf', id: 's1' }); view.page = 2; render(true); });
  await page.waitForSelector('#mZi');
  const size = () => page.evaluate(() => { const w = document.querySelector('.mwrap'); return { font: parseFloat(getComputedStyle(document.querySelector('.mpage')).fontSize), over: w.scrollWidth - w.clientWidth }; });
  const s0 = await size();
  await page.click('#mZi'); await page.waitForTimeout(200); await page.click('#mZi'); await page.waitForTimeout(300);
  const s2 = await size();
  ok('A+ makes the mushaf text larger without sideways scrolling', s2.font > s0.font * 1.6 && s2.over <= 1, JSON.stringify({ s0, s2 }));
  await page.click('#mZo'); await page.waitForTimeout(200); await page.click('#mZo'); await page.waitForTimeout(200);

  // Tajweed page: rules index, a rule with its examples, search, coloured mushaf
  await page.click('#nav [data-nav="tajweed"]');
  await page.waitForSelector('.tjrule');
  ok('Tajweed page lists the rules', await page.evaluate(() => document.querySelectorAll('.tjrule').length >= 25 && ['tabii', 'silaS', 'silaK', 'arid', 'leen', 'iwad', 'tafkhim', 'tarqiq'].every((r) => document.querySelector('.tjrule[data-tr=' + r + ']'))));
  await page.click('.tjrule[data-tr="iwad"]');
  await page.waitForSelector('.tjres .tjsel');
  ok('madd iwad page finds examples', await page.evaluate(() => +document.querySelector('.tjstat b').textContent > 500));
  await page.click('[data-tr=""]');
  await page.waitForSelector('.tjrule[data-tr="iqlab"]');
  await page.click('.tjrule[data-tr="iqlab"]');
  await page.waitForSelector('.tjres .tjay');
  const iq = await page.evaluate(() => ({ places: +document.querySelector('.tjstat b').textContent, shown: document.querySelectorAll('.tjres .tjay').length, hl: document.querySelectorAll('.tjres .tjsel').length }));
  ok('a rule page shows its count and highlighted examples', iq.places > 500 && iq.shown === 20 && iq.hl >= 20, JSON.stringify(iq));
  await page.selectOption('#tjScope', 's1');
  await page.waitForTimeout(300);
  const iqB = await page.evaluate(() => +document.querySelector('.tjstat b').textContent);
  ok('examples can be limited to one surah', iqB > 0 && iqB < iq.places, String(iqB));
  // practice: a marked letter, four choices, the score counts, a rule group can be chosen
  await page.click('[data-tv="practice"]');
  await page.waitForSelector('.tjopt');
  const q1 = await page.evaluate(() => ({ opts: document.querySelectorAll('.tjopt').length, marks: document.querySelectorAll('.tjay .tjq').length, hints: document.querySelectorAll('.tjay [data-tj], .tjay [class^="tj-"]').length, right: TJ_Q.r }));
  ok('practice shows one marked letter and four choices, without colours', q1.opts === 4 && q1.marks === 1 && q1.hints === 0, JSON.stringify(q1));
  await page.click(`.tjopt[data-ans="${q1.right}"]`);
  await page.waitForSelector('.tjfb.ok');
  ok('a right answer is marked correct and counted', /1 \/ 1/.test(await page.textContent('.tjscore')));
  await page.click('#tjNextQ');
  await page.waitForSelector('.tjopt:not([disabled])');
  const wrong = await page.evaluate(() => TJ_Q.opts.find((r) => r !== TJ_Q.r));
  await page.click(`.tjopt[data-ans="${wrong}"]`);
  await page.waitForSelector('.tjfb.bad');
  ok('a wrong answer shows the right one', /1 \/ 2/.test(await page.textContent('.tjscore')) && !!(await page.$('.tjopt.ok')));
  ok('every rule can be chosen for practice', await page.evaluate(() => Object.keys(TJ_R).every((r) => document.querySelector('#tjPG option[value="r:' + r + '"]'))));
  await page.selectOption('#tjPG', 'g:madd');
  await page.waitForSelector('.tjopt:not([disabled])');
  ok('practice can be limited to one group of rules', await page.evaluate(() => TJ_R[TJ_Q.r][0] === 'madd'));
  await page.selectOption('#tjPG', 'r:iqlab');
  await page.waitForSelector('.tjopt:not([disabled])');
  ok('practice can be limited to one rule', await page.evaluate(() => TJ_Q.r === 'iqlab' && TJ_Q.opts.length === 4));
  await page.click('[data-tv="search"]');
  await page.fill('#tjQ', 'من بعد');
  await page.click('#tjSF button[type=submit]');
  await page.waitForSelector('.tjres .tjay');
  const sr = await page.evaluate(() => ({ found: parseInt(document.querySelector('.tjres').previousElementSibling.querySelector('p b').textContent, 10), coloured: document.querySelectorAll('.tjres [class^="tj-"]').length }));
  ok('search finds ayahs without diacritics and shows colours', sr.found > 100 && sr.coloured > 20, JSON.stringify(sr));
  await page.click('[data-tv="mushaf"]');
  await page.evaluate(() => { view.tp = 2; render(true); });
  await page.waitForSelector('.mpage .tj-madd6');
  const tj = await page.evaluate(() => ({
    // page 2: الٓمٓ is madd lazim, هُدࣰى لِّلۡمُتَّقِينَ is idgham without ghunnah
    lazim: [...document.querySelectorAll('.mpage .tj-madd6')].some((e) => e.textContent.includes('لٓمٓ')),
    idgN: [...document.querySelectorAll('.mpage .tj-idgN')].some((e) => e.textContent.startsWith('د')),
    key: !!document.querySelector('.tjkey'),
  }));
  ok('coloured mushaf colours the rules and shows the key', tj.lazim && tj.idgN && tj.key, JSON.stringify(tj));
  await page.hover('.mpage .tj-madd6');
  await page.waitForSelector('#tjTip:not([hidden])');
  ok('pointing at a coloured letter shows the rule name', /المد اللازم/.test(await page.textContent('#tjTip')));
  await page.mouse.move(5, 5);
  // "All rules" also colours madd tabii etc. and underlines tafkhim / tarqiq
  await page.click('#tjAll');
  await page.waitForSelector('.mpage .tjF');
  ok('All rules colours the extra rules and extends the key', await page.evaluate(() => document.querySelectorAll('.mpage .tj-madd2').length > 5 && document.querySelectorAll('.mpage .tjF').length > 5 && document.querySelectorAll('.tjkey .ul').length === 2));
  await page.click('#tjAll');
  await page.waitForTimeout(200);

  // student page: practice results (weakest first) and tajweed mistakes by rule; practise the weakest rule with that student
  await page.evaluate(() => { view.stab = 'today'; go({ name: 'student', id: 's1' }); });
  await page.click('[data-stab="mistakes"]');
  await page.click('details[data-sf="tajweed"] > summary');
  await page.waitForSelector('.tjstud');
  const sp = await page.evaluate(() => ({ first: document.querySelector('.tjstud .tjweak .tjar').textContent, text: document.querySelector('.tjstud').textContent }));
  ok('student page shows the weakest practised rule and marked tajweed mistakes', sp.first === 'الإقلاب' && /1 \/ 4/.test(sp.text) && /الإدغام بغير غنة/.test(sp.text), JSON.stringify(sp));
  await page.click('#tjPractise');
  await page.waitForSelector('.tjopt:not([disabled])');
  ok('Practise weakest rule opens practice for that student and rule', await page.evaluate(() => view.pst === 's1' && TJ_Q.r === 'iqlab' && document.querySelector('#tjPS').value === 's1'));
  await page.click('.tjopt[data-ans="iqlab"]');
  await page.waitForTimeout(400);
  ok('a practice answer is saved to the student', await page.evaluate(() => { const t = allStudents.find((s) => s.id === 's1').tjp; return t && t.iqlab[0] === 2 && t.iqlab[1] === 5; }));

  // a tajweed mistake mark offers the rules in that word first, and keeps the chosen rule
  await page.evaluate(() => { go({ name: 'mushaf', id: 's1' }); view.page = pageOfWord(117); render(true); });
  await page.waitForSelector('.mtr');
  const mk = await page.evaluate(() => { const s = [...document.querySelectorAll('.mtr')].find((x) => x.value === 'iqlab'); return { chosen: !!s, opts: s ? [...s.options].map((o) => o.value).filter(Boolean) : [], inWord: tjWordRules(117) }; });
  ok('a tajweed mistake offers only the rules in that word (plus "Another rule")', mk.chosen && mk.opts.join() === [...mk.inWord, '__all'].join() && mk.opts.length < 6, JSON.stringify(mk));
  const sel = await page.$$eval('.mtr', (l) => l.findIndex((x) => x.value === 'iqlab'));
  await page.locator('.mtr').nth(sel).selectOption('__all');
  ok('"Another rule" opens the full list', await page.evaluate((i) => document.querySelectorAll('.mtr')[i].options.length === Object.keys(TJ_R).length + 1, sel));
  // marking a word that has exactly one rule as a tajweed mistake saves that rule straight away
  const one = await page.evaluate(() => { const ws = [...document.querySelectorAll('.mpage .w')].map((e) => +e.dataset.w); return ws.find((w) => tjWordRules(w).length === 1 && !marks.some((m) => m.w === w)); });
  await page.check('input[name=mk][value=tajweed]');
  await page.click(`.mpage .w[data-w="${one}"]`);
  await page.waitForTimeout(400);
  ok('a word with one rule gets that rule automatically', await page.evaluate((w) => { const m = marks.find((x) => x.w === w); return !!m && m.k === 'tajweed' && m.tr === tjWordRules(w)[0]; }, one), String(one));
  await page.check('input[name=mk][value=forgot]');
  await page.evaluate(() => { go({ name: 'list' }); });

  // simpler layout: 5 buttons in the bottom bar, Help instead of Backup/Settings in the header
  await page.evaluate(() => { go({ name: 'list' }); });
  await page.waitForSelector('.slist .row');
  const lay = await page.evaluate(() => ({ nav: [...document.querySelectorAll('#nav button')].filter((b) => !b.hidden).map((b) => b.dataset.nav), help: !!document.getElementById('helpTop'), oldTop: !!document.getElementById('bkTop'), rows: document.querySelectorAll('.slist .row').length, att: document.querySelectorAll('#view .att, #view [data-att]').length }));
  ok('bottom bar has 5 buttons and the header has Help', lay.nav.join() === 'today,list,tajweed,reports,settings' && lay.help && !lay.oldTop, JSON.stringify(lay));
  ok('Students page is search, class tabs and the list', lay.rows === 6 && lay.att === 0 && !!(await page.$('#srch')), JSON.stringify(lay));
  // Today page: a card for each class meeting today; tapping one opens its students, with a way back
  await page.evaluate(() => { classes.forEach((c) => { c.days = [0, 1, 2, 3, 4, 5, 6]; }); go({ name: 'today' }); });
  await page.waitForSelector('.tpick');
  const tp = await page.evaluate(() => ({ cards: [...document.querySelectorAll('.tpick')].map((b) => b.dataset.tcls), list: !!document.querySelector('.tnow') }));
  ok('Today lists the classes meeting today as cards, before any student list', tp.cards.length === 2 && !tp.list, JSON.stringify(tp));
  await page.click(`.tpick[data-tcls="${tp.cards[0]}"]`);
  await page.waitForSelector('.tnow .trow');
  const tc = await page.evaluate(() => { const n = document.querySelector('.tnow'), h = document.querySelector('.hpanel'); return { cls: n.dataset.cid, rows: n.querySelectorAll('.trow').length, want: classOrder(n.dataset.cid).length, back: !!document.getElementById('back'), hoursBelow: !h || !!(n.compareDocumentPosition(h) & Node.DOCUMENT_POSITION_FOLLOWING) }; });
  ok('tapping a class card opens its students, with Back, and the hours panel below them', tc.cls === tp.cards[0] && tc.rows === tc.want && tc.want > 0 && tc.back && tc.hoursBelow, JSON.stringify(tc));
  await page.click('#back');
  await page.waitForSelector('.tpick');
  await page.evaluate(() => { go({ name: 'settings' }); });
  await page.waitForSelector('.setrow[data-sec="backup"]');
  ok('Backup and Schools are in Settings', !!(await page.$('[data-hub="schools"]')));
  // student page: two main buttons, the rest under More, long sections folded
  await page.evaluate(() => { go({ name: 'student', id: 's1' }); });
  await page.waitForSelector('#sesBtn');
  const sv = await page.evaluate(() => { const v = (s) => { const e = document.querySelector(s); return !!e && !e.closest('details:not([open])') && e.getBoundingClientRect().height > 0; }; return { ses: v('#sesBtn'), mus: v('#musBtn'), test: v('#tmBtn'), folds: document.querySelectorAll('details[data-sf]').length, open: document.querySelectorAll('details[data-sf][open]').length }; });
  await page.click('#sMore > summary');
  const tmAfter = await page.evaluate(() => document.querySelector('#tmBtn').getBoundingClientRect().height > 0);
  ok('student page shows two main buttons; the rest are under More', sv.ses && sv.mus && !sv.test && tmAfter, JSON.stringify(sv));
  ok('long sections on the student page start folded', sv.folds >= 8 && sv.open <= 1, JSON.stringify(sv));
  ok('"Move to another group" is in the More menu, with Move student showing', await page.evaluate(() => { const b = document.querySelector('#sMore .smenu #mvBox'); return !!b && /Move to another group/.test(b.textContent) && document.querySelector('#mvGo').getBoundingClientRect().height > 0; }));
  // moving a student keeps a record: date, from, to and who moved them (shown under "Earlier moves")
  const mv = await page.evaluate(async () => {
    go({ name: 'student', id: 's3' }); document.querySelector('#sMore').open = true;
    const sel = document.querySelector('#mvTo'); sel.value = 'c2'; const g = document.querySelector('#mvGo'); g.click(); g.click();
    for (let i = 0; i < 40 && allStudents.find((s) => s.id === 's3').cls !== 'c2'; i++) await new Promise((r) => setTimeout(r, 100));
    const st = allStudents.find((s) => s.id === 's3'), m = (st.moves || []).slice(-1)[0] || {};
    document.querySelector('#sMore').open = true; const h = document.querySelector('#sMore #mvHist');
    const back = document.querySelector('#mvGo'); back.click(); back.click(); // move back to the Kids class (c1)
    for (let i = 0; i < 40 && allStudents.find((s) => s.id === 's3').cls !== 'c1'; i++) await new Promise((r) => setTimeout(r, 100));
    return { cls: st.cls, m, hist: h ? h.textContent : '', n: (allStudents.find((s) => s.id === 's3').moves || []).length, now: allStudents.find((s) => s.id === 's3').cls };
  });
  const news = await page.evaluate(async () => {
    go({ name: 'today' }); await new Promise((r) => setTimeout(r, 300));
    const p = document.querySelector('#mvNews'), txt = p ? p.textContent : '';
    document.querySelector('#mvSeen').click(); go({ name: 'today' }); await new Promise((r) => setTimeout(r, 300));
    return { txt, gone: !document.querySelector('#mvNews') };
  });
  ok('Today shows an admin the students another admin moved, until "Got it"', /Students moved/.test(news.txt) && /Maryam/.test(news.txt) && /moved by Amina/.test(news.txt) && !/Ibrahim/.test(news.txt) && news.gone, JSON.stringify(news));
  ok('a move saves the date, both groups and who moved the student, and lists it', mv.cls === 'c2' && mv.m.from === 'c1' && mv.m.to === 'c2' && mv.m.by === 'Demo Owner' && mv.m.date === new Date().toLocaleDateString('en-CA') && /Earlier moves/.test(mv.hist) && /moved by Demo Owner/.test(mv.hist) && mv.n === 2 && mv.now === 'c1', JSON.stringify(mv));
  ok("an admin's own moves are not shown to them on Today", await page.evaluate(async () => { localStorage.removeItem('hifz.movesSeen'); go({ name: 'today' }); await new Promise((r) => setTimeout(r, 300)); const t = (document.querySelector('#mvNews') || {}).textContent || ''; return /Maryam/.test(t) && !/Ibrahim/.test(t); }));
  // deleting a group from the school page: an empty one directly, one with students after moving them all (recorded)
  const gd = await page.evaluate(async () => {
    const wait = async (f) => { for (let i = 0; i < 50 && !f(); i++) await new Promise((r) => setTimeout(r, 100)); };
    const sid = SCHOOLS[0].id, a = await db.collection('classes').add({ name: 'Empty group', school: sid, n: Date.now() }), b = await db.collection('classes').add({ name: 'Temp group', school: sid, n: Date.now() });
    await wait(() => classes.some((c) => c.id === a.id) && classes.some((c) => c.id === b.id));
    await moveStudent(allStudents.find((s) => s.id === 's3'), b.id); await wait(() => allStudents.find((s) => s.id === 's3').cls === b.id);
    const open = async () => { go({ name: 'schoolv', id: sid, tab: 'groups' }); await new Promise((r) => setTimeout(r, 300)); document.querySelectorAll('.gdel').forEach((d) => { d.open = true; d.closest('details.panel') && (d.closest('details.panel').open = true); }); };
    await open(); const empty = document.querySelector(`form[data-gid="${a.id}"] .gdel`).textContent;
    let bt = document.querySelector(`[data-gdel="${a.id}"]`); bt.click(); bt.click(); await wait(() => !classes.some((c) => c.id === a.id));
    await open(); const full = document.querySelector(`form[data-gid="${b.id}"] .gdel`).textContent;
    document.querySelector(`form[data-gid="${b.id}"] [data-gmv]`).value = 'c1';
    bt = document.querySelector(`[data-gdel="${b.id}"]`); bt.click(); bt.click(); await wait(() => !classes.some((c) => c.id === b.id));
    const st = allStudents.find((s) => s.id === 's3');
    return { empty: /No students in this group/.test(empty), full: /1 student is in this group/.test(full) && /Move 1 student and delete the group/.test(full), aGone: !classes.some((c) => c.id === a.id), bGone: !classes.some((c) => c.id === b.id), cls: st.cls, last: (st.moves || []).slice(-1)[0] };
  });
  ok('an empty group is deleted from the school page; a group with students moves them first, recorded', gd.empty && gd.full && gd.aGone && gd.bGone && gd.cls === 'c1' && gd.last && gd.last.to === 'c1' && gd.last.by === 'Demo Owner', JSON.stringify(gd));
  const gd2 = await page.evaluate(async () => {
    const wait = async (f) => { for (let i = 0; i < 50 && !f(); i++) await new Promise((r) => setTimeout(r, 100)); };
    const b = await db.collection('classes').add({ name: 'Old page group', school: SCHOOLS[0].id, n: Date.now() });
    await wait(() => classes.some((c) => c.id === b.id));
    await moveStudent(allStudents.find((s) => s.id === 's3'), b.id); await wait(() => allStudents.find((s) => s.id === 's3').cls === b.id);
    go({ name: 'classes' }); await new Promise((r) => setTimeout(r, 300));
    const f = document.querySelector(`form[data-id="${b.id}"]`); f.querySelector('.gdel').open = true; f.querySelector('[data-gmv]').value = 'c1';
    const bt = f.querySelector('[data-gdel]'); bt.click(); bt.click(); await wait(() => !classes.some((c) => c.id === b.id));
    return { gone: !classes.some((c) => c.id === b.id), cls: allStudents.find((s) => s.id === 's3').cls, view: view.name };
  });
  ok('Settings › Classes also deletes a group with students, after moving them', gd2.gone && gd2.cls === 'c1', JSON.stringify(gd2));
  // session: similar verses (mutashabihat) that look like ayat the student already knows are flagged for the teacher
  const sim = await page.evaluate(() => { go({ name: 'session', id: 's4' }); render(true); const d = document.querySelector('#qSim'); return d ? { n: d.querySelectorAll('.qsimi').length, ar: d.querySelectorAll('.qsimi .bkt').length } : null; });
  ok('session warns about similar verses the student already knows', !!sim && sim.n >= 1 && sim.ar === sim.n * 2, JSON.stringify(sim));
  ok('no similar-verses box when nothing known looks alike', await page.evaluate(() => { go({ name: 'session', id: 's3' }); render(true); return !document.querySelector('#qSim'); }));
  // mushaf page: a ≈ mark at the start of an ayah that looks like one the student knows; tapping it shows both, adds no mistake
  const simM = await page.evaluate(async () => {
    go({ name: 'mushaf', id: 's4' }); view.page = 584; render(true); await new Promise((r) => setTimeout(r, 300));
    const k = document.querySelector('.mpage .simk'), n0 = marks.length; if (k) k.click(); await new Promise((r) => setTimeout(r, 200));
    const p = document.querySelector('.simpop'), out = { marks: document.querySelectorAll('.mpage .simk').length, under: document.querySelectorAll('.mpage .w.sim').length, ayat: p ? p.querySelectorAll('.bkt').length : 0, text: p ? p.textContent : '', added: marks.length - n0 };
    if (p) p.querySelector('[data-simx]').click(); out.closed = !document.querySelector('.simpop');
    go({ name: 'mushaf', id: 's3' }); view.page = 584; render(true); await new Promise((r) => setTimeout(r, 300)); out.other = document.querySelectorAll('.mpage .simk').length;
    return out;
  });
  ok('mushaf marks a similar ayah the student knows; tapping shows both ayat and adds no mistake', simM.marks >= 1 && simM.under > 0 && simM.ayat === 2 && /Abasa 33|عبس/.test(simM.text) && simM.added === 0 && simM.closed && simM.other === 0, JSON.stringify(simM));
  const simT = await page.evaluate(async () => {
    try { localStorage.removeItem('hifz.simOn'); } catch (_) {}
    go({ name: 'mushaf', id: 's4' }); view.page = 584; render(true); await new Promise((r) => setTimeout(r, 300));
    const o = { diff: [...document.querySelectorAll('.mpage .w.simd')].length, on: document.querySelectorAll('.mpage .simk').length };
    document.querySelector('.simk').click(); await new Promise((r) => setTimeout(r, 200));
    o.pop = [...document.querySelectorAll('.simpop .simdw')].map((x) => x.textContent).length; document.querySelector('.simpop [data-simx]').click();
    document.querySelector('[data-simtog]').click(); await new Promise((r) => setTimeout(r, 300)); o.off = document.querySelectorAll('.mpage .simk').length + document.querySelectorAll('.mpage .w.sim').length;
    document.querySelector('[data-simtog]').click(); await new Promise((r) => setTimeout(r, 300)); o.back = document.querySelectorAll('.mpage .simk').length;
    o.ld = simDiff([gAyah(83, 25)], [gAyah(94, 6)]); o.ld = [...o.ld.o].length + [...o.ld.m].length; // "lahum" vs "falahum": one word each
    return o;
  });
  ok('the words that differ are coloured; the Similar verses button hides and shows the marks', simT.diff === 2 && simT.on === 1 && simT.pop === 3 && simT.off === 0 && simT.back === 1 && simT.ld === 2, JSON.stringify(simT));
  // Arabic: with the app in Arabic, every text on the main pages is fully Arabic (school names may stay as typed), never half and half
  const arMix = await page.evaluate(async () => {
    const mixed = [], english = new Set(), t = iso(today()); busy = false; AR = true;
    const isAr = (x) => /[؀-ۿ]/.test(x);
    const views = [{ name: 'today' }, { name: 'list' }, { name: 'reports' }, { name: 'class', id: 'c1', date: t }, { name: 'crep', id: 'c1' }, { name: 'student', id: 's1' }, { name: 'session', id: 's1' }, { name: 'history', id: 's1' }, { name: 'report', id: 's1' }, { name: 'mushaf', id: 's1' }, { name: 'week', id: 's1' }];
    for (const vw of views) {
      busy = false; go(vw); render(true); await new Promise((r) => setTimeout(r, 150));
      const w = document.createTreeWalker(document.getElementById('view'), NodeFilter.SHOW_TEXT);
      while (w.nextNode()) {
        const n = w.currentNode, p = n.parentElement; if (!p || p.closest('script,style,textarea,.mpage,[data-noar],datalist')) continue;
        const x = n.nodeValue.trim(); if (!/[A-Za-z]{2,}/.test(x)) continue;
        let left = x; for (const nm of arNames()) left = left.split(nm).join('');
        left = left.replace(/https?:\S+|\S+@\S+|PDF|Google Drive|Firebase|AUD|SMART|English|Language/g, '');
        if (!/[A-Za-z]{2,}/.test(left)) continue;
        if (isAr(x)) mixed.push(x); else english.add(x);
      }
    }
    AR = false; if (arObs) { arObs.disconnect(); arObs = null; } document.documentElement.removeAttribute('dir'); document.documentElement.setAttribute('lang', 'en'); document.body.classList.remove('ar'); document.getElementById('app').setAttribute('dir', 'ltr'); AR_MEMO.clear(); busy = false; render(true);
    return { mixed: mixed.slice(0, 6), nMixed: mixed.length, english: [...english].slice(0, 8), nEn: english.size,
      near: arText('Near review · last 10 hifz days'), cov: arText('recorded by Bilal (covering)'), keep: arText('Some brand new sentence nobody translated') };
  });
  ok('Arabic: no half-English text on the main pages, and the common lines are translated', arMix.nMixed === 0 && arMix.nEn <= 2 && arMix.near === 'المراجعة القريبة · آخر 10 أيام حفظ' && arMix.cov === 'سجّلها Bilal (بديل)' && arMix.keep === 'Some brand new sentence nobody translated', JSON.stringify(arMix));
  // teacher tools: student page in four tabs, quick attendance for the whole group, summary when the class ends
  const tt = await page.evaluate(async () => {
    const wait = async (f) => { for (let i = 0; i < 40 && !f(); i++) await new Promise((r) => setTimeout(r, 100)); };
    const o = {}; busy = false; view.stab = 'today'; go({ name: 'student', id: 's2' }); render(true);
    const vis = (sel) => { const e = document.querySelector(sel); return !!e && !e.closest('[hidden]'); };
    o.tabs = [...document.querySelectorAll('.stabs [data-stab]')].map((b) => b.dataset.stab).join();
    o.todayFirst = vis('.tasks') && !vis('details[data-sf="points"]');
    document.querySelector('[data-stab="progress"]').click(); o.progress = vis('details[data-sf="points"]') && !vis('.tasks');
    document.querySelector('[data-stab="reports"]').click(); o.reports = vis('.srep [data-sclick="repBtn"]');
    document.querySelector('[data-stab="today"]').click(); view.stab = 'today';
    // quick attendance: Zakariya (s5, Teens class) late, Hana (s6) excused
    const d = iso(today()); busy = false; ROLL = null; go({ name: 'roll', id: 'c2' }); render(true);
    const tap = (id, n) => { for (let i = 0; i < n; i++) { document.querySelector(`[data-roll="${id}"]`).click(); } };
    const st0 = { ...ROLL.st }; const target = { s5: 'late', s6: 'excused' };
    for (const [id, want] of Object.entries(target)) { let g = 0; while (ROLL.st[id] !== want && g++ < 5) tap(id, 1); }
    o.grid = document.querySelectorAll('[data-roll]').length === 3;
    document.getElementById('rollSave').click();
    await wait(() => view.name === 'today');
    const att = (id) => (events.filter((e) => e.type === 'session' && e.sid === id && e.date === d).sort((a, b) => (b.t || 0) - (a.t || 0))[0] || {}).att;
    o.saved = att('s5') === 'late' && att('s6') === 'excused';
    // end of class summary
    const m = { cls: 'c2', date: d, status: 'held', started: '17:30', ended: '19:00' };
    const html = endSummaryHTML(classes.find((c) => c.id === 'c2'), m, classOrder('c2'));
    const div = document.createElement('div'); div.innerHTML = html; o.end = /Class ended/.test(div.textContent) && !!div.querySelector('[data-simgo*="msgs"]');
    busy = false; go({ name: 'msgs', id: 'c2' }); render(true); o.msgs = document.querySelectorAll('.mrow').length === 3;
    return o;
  });
  ok('teacher tools: student tabs, quick attendance saves, class-end summary and parent messages list', tt.tabs === 'today,progress,mistakes,reports' && tt.todayFirst && tt.progress && tt.reports && tt.grid && tt.saved && tt.end && tt.msgs, JSON.stringify(tt));
  // admin tools: dashboard on Today, settings in sections, people search, month report, several students at once
  const at = await page.evaluate(async () => {
    const wait = async (f) => { for (let i = 0; i < 40 && !f(); i++) await new Promise((r) => setTimeout(r, 100)); };
    const o = {}; busy = false; go({ name: 'today' }); render(true);
    const dash = document.querySelector('.addash'); o.dash = !!dash && /Attendance/.test(dash.textContent) && /Teachers today/.test(dash.textContent) && /Bilal/.test(dash.textContent);
    busy = false; go({ name: 'settings' }); render(true); o.rows = document.querySelectorAll('.setrow').length;
    document.querySelector('.setrow[data-sec="breaks"]').click();
    o.sec = view.sec === 'breaks' && [...document.querySelectorAll('#view > .panel')].filter((n) => !n.hidden).length === 1;
    busy = false; go({ name: 'list' }); render(true); const i = document.getElementById('srch'); i.value = 'teens'; i.dispatchEvent(new Event('input'));
    o.search = /Teens class/.test((document.getElementById('srchMore') || {}).textContent || ''); i.value = ''; i.dispatchEvent(new Event('input')); listQ = '';
    busy = false; go({ name: 'mrep' }); render(true); o.mrep = /Month report/.test(document.querySelector('.mrep').textContent) && document.querySelectorAll('.mrep .adk').length === 5;
    busy = false; go({ name: 'add' }); render(true); const n0 = allStudents.length; document.querySelector('.fmany').open = true;
    const ta = document.getElementById('f_many'); ta.value = 'Bulk One\nBulk Two'; ta.dispatchEvent(new Event('input'));
    document.querySelector('#fForm button[type="submit"]').click(); await wait(() => allStudents.length === n0 + 2);
    o.bulk = allStudents.length - n0; const added = allStudents.filter((s) => /^Bulk /.test(s.name));
    for (const s of added) await db.doc('students/' + s.id).delete(); await wait(() => !allStudents.some((s) => /^Bulk /.test(s.name)));
    return o;
  });
  ok('admin tools: dashboard, settings sections, people search, month report, add several students', at.dash && at.rows === 6 && at.sec && at.search && at.mrep && at.bulk === 2, JSON.stringify(at));
  // gifts for families: weekly message in Arabic, weekly card picture, congratulations on the class screen
  const gf = await page.evaluate(async () => {
    const st = allStudents.find((s) => s.id === 's4'), t = iso(today()), f = iso(addDays(today(), -6)), o = {};
    const ar = parentMsg(st, f, t, 'ar'); o.ar = /^السلام عليكم/.test(ar) && /الحضور: \d+ من \d+/.test(ar) && /النازعات 34/.test(ar) && !/[a-z]{3,}/.test(ar.replace(st.name, '').replace(/Ahmed|Bilal|Demo Owner/g, ''));
    o.en = /^Assalamu alaikum/.test(parentMsg(st, f, t, 'en'));
    const b = await weekCardPng(st, f, t, 'ar'); o.png = !!b && b.type === 'image/png' && b.size > 20000;
    const id = 'celebrate1'; await db.doc('events/' + id).set({ sid: 's4', type: 'test', date: t, juz: 30, result: 'pass', mistakes: 0, t: Date.now() });
    for (let i = 0; i < 30 && !events.some((e) => e.id === id); i++) await new Promise((r) => setTimeout(r, 100));
    busy = false; go({ name: 'screen', id: 'c2' }); render(true); o.cel = /completed juz 30/.test((document.querySelector('.scrcel') || {}).textContent || '');
    await db.doc('events/' + id).delete(); return o;
  });
  ok('families: weekly message in Arabic, weekly card picture, congratulations on the class screen', gf.ar && gf.en && gf.png && gf.cel, JSON.stringify(gf));
  // reports and certificates downloaded in Arabic: every PDF page is translated and right to left
  const pdfAr = await page.evaluate(async () => {
    const docs = [], real = saveFile; saveFile = async (name, html) => { docs.push([name, arDoc(html)]); };
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), was = AR; AR = true;
    const click = async (sels) => { for (const q of sels) { const b = document.querySelector(q); if (b) { b.click(); await sleep(900); } } };
    const errsP = []; const V = async (vw, sels) => { try { busy = false; go(vw); render(true); await sleep(250); await click(sels); } catch (e) { errsP.push(vw.name + ': ' + e.message + ' ' + String(e.stack).split(String.fromCharCode(10)).slice(1, 3).join(' ')); } };
    try {
      await V({ name: 'report', id: 's1' }, ['#r_dl']); await V({ name: 'year', id: 's1' }, ['#yr_dl']); await V({ name: 'crep', id: 'c1' }, ['#cr_dl']);
      await V({ name: 'mprint', id: 's1' }, ['#p_dl']); await V({ name: 'grading', cls: 'c1' }, ['#gr_dl']); await V({ name: 'week', id: 's1' }, ['#dl']);
      await V({ name: 'wa', id: 's1' }, ['#pm_card']); await V({ name: 'star', cls: 'c1' }, ['[data-scert]']);
      view.stab = 'progress'; await V({ name: 'student', id: 's1' }, ['#heartDl', '#heartDlM', '[data-jcert]']); view.stab = 'today';
      try { docs.push(['khatm', arDoc(certificate(allStudents.find((x) => x.id === 's1'), 'Completion of the Quran', 'has memorized the whole Quran', iso(today())))]); docs.push(['juz', arDoc(juzCertificate(allStudents.find((x) => x.id === 's1'), { juz: 30, date: iso(today()), result: 'pass', mistakes: 0 }))]); } catch (e) { errsP.push('khatm: ' + e.message); }
    } finally { saveFile = real; AR = was; if (arObs) { arObs.disconnect(); arObs = null; } document.documentElement.removeAttribute('dir'); document.documentElement.setAttribute('lang', 'en'); document.body.classList.remove('ar'); document.getElementById('app').setAttribute('dir', 'ltr'); AR_MEMO.clear(); busy = false; render(true); }
    const left = {};
    for (const [n, h] of docs) { const d = new DOMParser().parseFromString(h, 'text/html'); const w = d.createTreeWalker(d.body, NodeFilter.SHOW_TEXT);
      while (w.nextNode()) { const pe = w.currentNode.parentElement; if (pe.closest('style,script,.mpage')) continue; const t = w.currentNode.nodeValue.trim(); let x = t; for (const nm of arNames()) x = x.split(nm).join(''); x = x.replace(/PDF|Hifz Tracker|Demo Quran School/g, ''); if (/[a-z]{3}/.test(x)) (left[n] = left[n] || []).push(t); } }
    return { n: docs.length, rtl: docs.every(([, h]) => /<html[^>]*dir="rtl"/.test(h)), left, errsP };
  });
  ok('reports and certificates download in Arabic, right to left', pdfAr.n >= 10 && pdfAr.rtl && Object.keys(pdfAr.left).length === 0 && !pdfAr.errsP.length, JSON.stringify({ n: pdfAr.n, rtl: pdfAr.rtl, left: Object.fromEntries(Object.entries(pdfAr.left).map(([k, v]) => [k, v.slice(0, 3)])) }));
  // install as an app: the page links a manifest with icons and a service worker; Today offers the install once
  const inst = await page.evaluate(async () => {
    const o = {}, m = document.querySelector('link[rel="manifest"]'); o.link = !!m;
    const j = await (await fetch('/manifest.webmanifest')).json(); o.manifest = j.display === 'standalone' && j.icons.length >= 3 && j.start_url === '/';
    o.icon = (await fetch('/icon-192.png')).ok && (await fetch('/icon-maskable-512.png')).ok; o.sw = /caches/.test(await (await fetch('/sw.js')).text());
    try { localStorage.removeItem('hifz.installNote'); } catch (_) {}
    busy = false; go({ name: 'today' }); render(true); o.quiet = !document.querySelector('.instnote'); // no install offer from the browser yet
    const ev = new Event('beforeinstallprompt'); ev.prompt = () => { o.prompted = true; }; ev.userChoice = Promise.resolve({ outcome: 'accepted' });
    window.dispatchEvent(ev); busy = false; render(true); o.note = !!document.querySelector('.instnote [data-inst="1"]');
    document.querySelector('.instnote [data-inst="1"]').click(); await new Promise((r) => setTimeout(r, 100));
    busy = false; render(true); o.once = !document.querySelector('.instnote'); return o;
  });
  ok('install as an app: manifest, icons and offline helper; Today offers it once', inst.link && inst.manifest && inst.icon && inst.sw && inst.quiet && inst.note && inst.prompted && inst.once, JSON.stringify(inst));
  // fairer points: reason for "did not recite", no-minus from the day it is ticked, star counts attendance once, ranking hidden on the class screen
  const fair = await page.evaluate(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), o = {}, t = iso(today()), y = iso(addDays(today(), -1));
    const kid = students[0], c = classes.find((x) => x.id === kid.cls), keep = { noNeg: c.noNeg, noNegFrom: c.noNegFrom, noNegPast: c.noNegPast, adult: c.adult, hideRank: c.hideRank };
    const nr = (why) => ptsBreak({ sid: kid.id, type: 'session', date: t, att: 'present', hifzNR: true, ...(why ? { nrWhy: why } : {}) }).some((x) => x[1] < 0);
    o.why = nr('prep') && nr(null) && !nr('time') && !nr('ill');
    // the quick screen asks why
    busy = false; go({ name: 'session', id: kid.id }); render(true); await sleep(250);
    document.querySelector('[data-qatt="present"]').click(); await sleep(100); o.hiddenFirst = document.querySelector('#qNrWhy').offsetParent === null; document.querySelector('[data-qh="nr"]').click(); await sleep(150);
    const w = document.querySelector('#qNrWhy'); o.ask = !!w && !w.hidden && w.offsetParent !== null;
    w.querySelector('[data-qnrw="time"]').click(); await sleep(100); o.picked = document.querySelector('#s_nrwhy').value === 'time' && w.querySelector('[data-qnrw="time"]').classList.contains('on') && !document.querySelector('[data-qwhy].on');
    busy = false; go({ name: 'list' }); render(true);
    // no minus points: from the day it is ticked
    c.noNeg = true; c.noNegFrom = t; delete c.noNegPast; o.from = noNegFor(kid.id, t) && !noNegFor(kid.id, y);
    c.noNeg = false; c.noNegFrom = null; c.noNegPast = [{ from: '2026-01-01', to: '2026-01-31' }]; o.past = noNegFor(kid.id, '2026-01-15') && !noNegFor(kid.id, '2026-02-01');
    c.noNeg = true; delete c.noNegFrom; delete c.noNegPast; o.old = noNegFor(kid.id, '2020-01-01');
    // star: attendance counted once from December 2026
    o.star = starScore(10, 4, '2026-12') === 10 && starScore(10, 4, '2026-11') === 18;
    // class screen: no points ranking for adult classes or when hidden
    for (const [k, v] of Object.entries(keep)) { if (v === undefined) delete c[k]; else c[k] = v; }
    busy = false; go({ name: 'screen', id: c.id }); render(true); await sleep(150); const shown = document.body.innerText.includes('Points this week');
    c.hideRank = true; render(true); await sleep(100); const hid1 = !document.body.innerText.includes('Points this week');
    delete c.hideRank; c.adult = true; render(true); await sleep(100); const hid2 = !document.body.innerText.includes('Points this week');
    o.screen = shown && hid1 && hid2;
    for (const [k, v] of Object.entries(keep)) { if (v === undefined) delete c[k]; else c[k] = v; }
    busy = false; go({ name: 'classes' }); render(true); await sleep(150); o.box = !!document.querySelector('.chiderank');
    // saving the class settings: ticking stores the start day, unticking keeps the period in the history
    const cid = c.id, cf = () => document.querySelector(`.clsform[data-id="${cid}"]`), C = () => classes.find((x) => x.id === cid), wasOn = !!C().noNeg;
    if (!wasOn) {
      cf().querySelector('.cnoneg').checked = true; cf().requestSubmit(); await sleep(400); o.saveOn = C().noNeg === true && C().noNegFrom === t;
      busy = false; render(true); await sleep(150); cf().querySelector('.cnoneg').checked = false; cf().requestSubmit(); await sleep(400);
      const P = C().noNegPast || []; o.saveOff = C().noNeg === false && !C().noNegFrom && P.length === 1 && P[0].from === t && P[0].to === y;
      await db.doc('classes/' + cid).update({ noNegPast: [], noNegFrom: null, hideRank: false }); await sleep(200);
    }
    busy = false; go({ name: 'list' }); render(true);
    return o;
  });
  ok('fairer points: did-not-recite reason, no-minus from its day, star counts attendance once, class screen ranking can be hidden', Object.values(fair).every((v) => v === true), JSON.stringify(fair));
  // back after an absence: the first session back starts lighter; adult class: no badges, stars or rankings
  const ab = await page.evaluate(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), o = {}, cut = iso(addDays(today(), -9)), saved = [];
    const awayAll = (st) => { for (const e of events) if (e.sid === st.id && e.type === 'session' && e.date >= cut) { saved.push([e, e.att]); e.att = 'absent'; } };
    const undo = () => { for (const [e, a] of saved.splice(0)) e.att = a; };
    let st = null;
    for (const s of students) { if (!events.some((e) => e.sid === s.id && e.type === 'session' && e.date < cut && attended(e))) continue; awayAll(s); memoClear(); if (awayDays(s, today()) >= 7 && lightEnd(s) != null) { st = s; break; } undo(); memoClear(); }
    o.found = !!st;
    if (st) {
      busy = false; go({ name: 'student', id: st.id }); render(true); await sleep(150); o.studentBanner = !!document.querySelector('.awayb');
      busy = false; go({ name: 'session', id: st.id }); render(true); await sleep(250);
      const hs = document.querySelector('#s_hifz'); o.formBanner = !!document.querySelector('#sForm .awayb');
      o.light = hs.options[hs.selectedIndex].textContent.startsWith('Lighter start') && Math.abs(Number(hs.value) - lightEnd(st)) < 0.01;
      undo(); memoClear();
    }
    busy = false; go({ name: 'list' }); render(true);
    const c = classes.find((x) => students.some((s) => s.cls === x.id)), kid = students.find((s) => s.cls === c.id), was = c.adult;
    c.adult = true;
    busy = false; go({ name: 'student', id: kid.id }); render(true); await sleep(150);
    o.noPoints = pointsPanel(kid) === '' && !document.body.innerText.includes('Points and badges'); // innerText: the app's own script text is not counted
    o.noBoard = boardPanel(c) === '' && starOf(c.id, prevYm()).length === 0;
    if (was === undefined) delete c.adult; else c.adult = was;
    o.back = pointsPanel(kid) !== '';
    busy = false; go({ name: 'classes' }); render(true); await sleep(150); o.box = !!document.querySelector('.cadult');
    busy = false; go({ name: 'list' }); render(true);
    return o;
  });
  ok('back after an absence starts lighter; an adult class has no badges, stars or rankings', ab.found && ab.studentBanner && ab.formBanner && ab.light && ab.noPoints && ab.noBoard && ab.back && ab.box, JSON.stringify(ab));
  // an earlier day with a later record: the planned portion is refused, the teacher picks the surahs recited
  const back = await page.evaluate(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), o = {};
    const hz = (x) => events.filter((e) => e.sid === x.id && e.type === 'session' && e.hifzLines > 0);
    const st = students.find((x) => hz(x).length >= 2 && Number(x.pos) > 2), ds = hz(st).map((e) => e.date).sort();
    busy = false; go({ name: 'session', id: st.id }); render(true); await sleep(200);
    const f = document.getElementById('sForm'), hs = f.querySelector('#s_hifz'), n0 = events.length, p0 = st.pos;
    f.querySelector('#s_date').value = ds[0]; const opt = [...hs.options].find((o) => Number(o.value) > 0); hs.value = opt.value; hs.dispatchEvent(new Event('change'));
    f.querySelector('input[name=att][value=present]').checked = true;
    f.requestSubmit(); await sleep(300);
    o.msg = /Choose the surahs recited/.test(f.querySelector('#s_msg').textContent); o.same = events.length === n0 && (students.find((x) => x.id === st.id).pos === p0);
    f.querySelector('#pickS').click(); await sleep(100); o.custom = hs.value === 'custom';
    busy = false; go({ name: 'list' }); render(true);
    // restore: an older copy of the student keeps their latest recorded place
    const cur = allStudents.find((x) => x.id === st.id), { id, ...doc } = cur, last = hz(st).sort((x, y) => y.date.localeCompare(x.date))[0], had = last.to;
    last.to = Number(cur.pos) + 3; const mx = last.to; // a session that reached past the current place: the restore stops at where the student is now
    const pack = { data: { students: { [st.id]: { ...doc, pos: 0 } }, events: {} } }, kept = restoreKeepPos(pack);
    o.kept = kept.length === 1 && Math.abs(pack.data.students[st.id].pos - Math.min(mx, cur.pos)) < 0.01 && pack.data.students[st.id].posLog.slice(-1)[0].why === 'restore';
    const pack2 = { data: { students: { [st.id]: { ...doc, pos: 0, order: doc.order === 'fatiha' ? 'nas' : 'fatiha' } }, events: {} } };
    o.otherOrder = restoreKeepPos(pack2).length === 0 && pack2.data.students[st.id].pos === 0;
    if (had === undefined) delete last.to; else last.to = had;
    return o;
  });
  ok('an earlier-day session asks for the surahs recited; a restore keeps students at their latest recorded place', back.msg && back.same && back.custom && back.kept && back.otherOrder, JSON.stringify(back));
  // class report after a move: each session counts in the group the student was in on that day
  const mvRep = await page.evaluate(() => {
    const st = students.find((x) => evs0(x)), a = st.cls, b = classes.find((c) => c.id !== a).id;
    function evs0(x) { return events.some((e) => e.sid === x.id && e.type === 'session'); }
    const mine = events.filter((e) => e.sid === st.id && e.type === 'session').map((e) => e.date).sort();
    const cut = mine[Math.floor(mine.length / 2)], from = mine[0], to = mine[mine.length - 1];
    const old = { cls: st.cls, moves: st.moves };
    st.cls = b; st.moves = [{ date: cut, from: a, to: b, by: 'test', at: Date.now() }];
    const dA = classData(classes.find((c) => c.id === a), from, to), dB = classData(classes.find((c) => c.id === b), from, to);
    const pa = dA.per.find((p) => p.st.id === st.id), pb = dB.per.find((p) => p.st.id === st.id);
    const before = mine.filter((d) => d < cut).length, after = mine.filter((d) => d >= cut).length;
    const html = classReportHTML(classes.find((c) => c.id === a), from, to, dA, classFlags(dA.per));
    st.cls = old.cls; if (old.moves === undefined) delete st.moves; else st.moves = old.moves;
    return { before, after, inA: pa && pa.n, inB: pb && pb.n, out: !!(pa && pa.out), note: html.includes('moved to another group') };
  });
  ok('class report counts each session in the group the student was in that day', mvRep.before > 0 && mvRep.inA === mvRep.before && mvRep.inB === mvRep.after && mvRep.out && mvRep.note, JSON.stringify(mvRep));
  // first-letter hint: with the text hidden, the teacher shows only the first letter of the next word
  const hint = await page.evaluate(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), o = {};
    try { localStorage.setItem('hifz.qhide', '1'); } catch (_) {}
    busy = false; go({ name: 'session', id: 's2' }); render(true); await sleep(200);
    document.querySelector('[data-qatt="present"]').click(); await sleep(150); document.getElementById('qMusAll').click(); await sleep(700);
    const ov = document.querySelector('.qmus'); o.btn = !!ov.querySelector('#qmHint');
    const nxt = [...ov.querySelectorAll('.mpage .w.hid')][0], full = nxt.textContent, w = nxt.dataset.w;
    ov.querySelector('#qmHint').click(); await sleep(200);
    const sp = document.querySelector(`.qmus .mpage .w[data-w="${w}"]`); o.hint = sp.classList.contains('hintw') && /…$/.test(sp.textContent) && sp.textContent.length < full.length + 1 && full.startsWith(sp.textContent.slice(0, 1));
    document.querySelector('.qmus #qmA').click(); await sleep(200); o.cleared = !document.querySelector('.qmus .mpage .w.hintw');
    document.querySelectorAll('.qmus').forEach((x) => x.remove()); document.body.classList.remove('qmus-on'); try { localStorage.setItem('hifz.qhide', '0'); } catch (_) {}
    return o;
  });
  ok('first-letter hint shows only the first letter of the next hidden word, and clears on the next ayah', hint.btn && hint.hint && hint.cleared, JSON.stringify(hint));
  // the six next steps for similar verses
  const six = await page.evaluate(async () => {
    const wait = async (f) => { for (let i = 0; i < 40 && !f(); i++) await new Promise((r) => setTimeout(r, 100)); };
    const o = {}; busy = false;
    // 1. the session box in Arabic
    // 2. a mistake on a similar ayah asks; yes keeps it as a mix-up with that ayah
    MK_KIND = 'forgot'; go({ name: 'mushaf', id: 's4' }); view.page = 584; render(true); await new Promise((r) => setTimeout(r, 200));
    const w = [...document.querySelectorAll('.mpage .w.simd')].find((x) => !marks.some((m) => m.sid === 's4' && m.w === Number(x.dataset.w)));
    w.click(); await wait(() => document.querySelector('.simpop [data-simmx]'));
    const pops = [...document.querySelectorAll('.simpop')]; o.pops = pops.map((p) => p.textContent.trim().slice(0, 30)); o.ask = pops.some((p) => /Did he jump to a similar ayah|هل انتقل إلى آية متشابهة/.test(p.textContent));
    document.querySelector('.simpop [data-simmx]').click();
    await wait(() => marks.some((m) => m.sid === 's4' && m.w === Number(w.dataset.w) && m.k === 'mix'));
    const mk = marks.find((m) => m.sid === 's4' && m.w === Number(w.dataset.w)); o.mix = !!mk && mk.k === 'mix' && Array.isArray(mk.mx) && mk.mx[0] === SURAH_FIRST[79] + 32;
    // 3. practice: a question with two endings, one right
    SIMQ = null; go({ name: 'simprac', id: 's4' }); render(true);
    const opts = [...document.querySelectorAll('[data-spo]')]; o.q = opts.length === 2;
    const right = SIMQ.q.right; opts.find((b) => b.textContent === right).click(); o.score = SIMQ.right === 1 && SIMQ.asked === 1 && !!document.querySelector('.spo.ok');
    // 4. reports list the mix-ups
    go({ name: 'report', id: 's4' }); render(true); o.rep = [...document.querySelectorAll('.report .simrr')].map((x) => x.textContent).join(' | ');
    go({ name: 'crep', id: 'c2', from: iso(addDays(today(), -30)) }); render(true); o.crep = [...document.querySelectorAll('.crep .simrr')].map((x) => x.textContent).join(' | ');
    // 5. a finished juz lists the similar ayat to review, with practice
    go({ name: 'student', id: 's6' }); render(true); const jz = document.getElementById('simJuz'); o.juz = !!jz && /Review before the test/.test(jz.textContent) && !!jz.querySelector('[data-simgo]');
    // 6. a pair the school added is used and listed; a new one can be added
    o.custom = (simMap().get(54) || []).some((x) => x.m[0] === 129 && !!x.note);
    go({ name: 'simprac', id: 's4' }); render(true); document.getElementById('simAdd').open = true;
    document.getElementById('spS1').value = '2'; document.getElementById('spA1').value = '1'; document.getElementById('spS2').value = '2'; document.getElementById('spA2').value = '2';
    const n0 = SIMPAIRS.length; document.getElementById('spAdd').click(); await wait(() => SIMPAIRS.length > n0);
    o.added = SIMPAIRS.length === n0 + 1 && SIMPAIRS.some((p) => p.o[0] === SURAH_FIRST[2] && p.m[0] === SURAH_FIRST[2] + 1);
    // 1. (last, as it switches the language) the session box in Arabic
    busy = false; AR = true; go({ name: 'session', id: 's4' }); render(true); o.ar = /آيات متشابهة انتبه لها/.test((document.querySelector('#qSim summary') || {}).textContent || ''); AR = false; render(true);
    return o;
  });
  ok('similar verses: Arabic box, mix-up question, practice, reports, juz list, school pairs', six.ar && six.ask && six.mix && six.q && six.score && /An-Nazi'at 34 ↔ Abasa 33/.test(six.rep) && /2 students/.test(six.crep) && six.juz && six.custom && six.added, JSON.stringify(six));
  // session: mistake counters stay hidden until "Mistakes and details"
  await page.evaluate(() => { go({ name: 'session', id: 's2' }); });
  await page.waitForSelector('[data-qx="qHC"]');
  const vis = (s) => page.evaluate((s) => { const e = document.querySelector(s); return !!e && e.getBoundingClientRect().height > 0; }, s);
  const before = await vis('#qHm');
  await page.click('[data-qx="qHC"]');
  ok('session hides mistake counters until "Mistakes and details"', !before && (await vis('#qHm')));
  // marking a tajweed mistake in the session mushaf asks which rule (rules of that word only)
  await page.click('#qMusH');
  await page.waitForSelector('.qmus .mpage .w');
  await page.click('.qmus [data-qk="tajweed"]');
  const tw = await page.evaluate(() => [...document.querySelectorAll('.qmus .mpage .w:not(.out)')].map((e) => +e.dataset.w).find((w) => tjWordRules(w).length > 1 && !marks.some((m) => m.w === w)));
  await page.click(`.qmus .mpage .w[data-w="${tw}"]`);
  await page.waitForSelector('.qmtj [data-tjr]');
  const want = await page.evaluate((w) => { const b = document.querySelectorAll('.qmtj [data-tjr]'); return { n: b.length, rules: tjWordRules(w), first: b[0].dataset.tjr }; }, tw);
  await page.click('.qmtj [data-tjr]');
  await page.waitForTimeout(500);
  ok('session mushaf asks which tajweed rule and saves it', want.n === want.rules.length && (await page.evaluate(([w, r]) => { const m = marks.find((x) => x.w === w && x.src === 'session'); return !!m && m.k === 'tajweed' && m.tr === r; }, [tw, want.first])), JSON.stringify({ tw, ...want }));
  await page.click('#qmX');
  // first-visit tour: a preview starts with it seen; ?tour shows it as a new device would, Skip ends it, Help shows it again
  const p0 = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await p0.goto(BASE);
  await p0.waitForSelector('#helpTop', { timeout: 15000 });
  await p0.waitForTimeout(1500);
  ok('preview does not start the first-visit tour', !(await p0.$('#tour')));
  await p0.close();
  const p2 = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await p2.goto(BASE + '?tour');
  await p2.waitForSelector('#tour .tcard', { timeout: 15000 });
  const t1 = await p2.textContent('#tour .tt');
  await p2.click('#tSkip');
  const gone = !(await p2.$('#tour')) && (await p2.evaluate(() => localStorage.getItem('hifz.tour') === '1'));
  await p2.click('#helpTop');
  await p2.waitForSelector('#tour .tcard');
  ok('first-visit tour shows once, Skip ends it, Help shows it again', t1 === 'Today' && gone, t1);
  await p2.close();

  // substitute access saved the old way (random id) is moved to access/<cid>_<tid>, where the security rules look
  await page.evaluate(async () => { await (await claude.use('db')).collection('access').add({ cid: 'c1', tid: 't3', kind: 'always', from: '2026-01-01', until: '2026-01-01', at: 1 }); render(true); });
  await page.waitForFunction(() => ACCESS.length === 1 && ACCESS[0].id === 'c1_t3', null, { timeout: 8000 }).catch(() => {});
  ok('old substitute access records move to their fixed id', await page.evaluate(() => ACCESS.length === 1 && ACCESS[0].id === 'c1_t3' && ACCESS[0].kind === 'always'), await page.evaluate(() => JSON.stringify(ACCESS)));
  // a second grant for the same teacher and group extends the first instead of replacing it
  const grants = await page.evaluate(async () => {
    const wait = (f) => new Promise((r) => { const t = setInterval(() => { if (f()) { clearInterval(t); r(); } }, 50); });
    const d0 = iso(today()), d3 = iso(addDays(today(), 3)), d6 = iso(addDays(today(), 6)), out = [];
    await (await claude.use('db')).doc('access/c1_t3').delete(); await wait(() => !ACCESS.length);
    await grantAccess({ cid: 'c1', tid: 't3', kind: 'day', from: d3, until: d3 }); await wait(() => ACCESS.length === 1);
    await grantAccess({ cid: 'c1', tid: 't3', kind: 'day', from: d0, until: d0 }); await wait(() => ACCESS[0].from === d0);
    out.push(ACCESS[0].kind === 'until' && ACCESS[0].from === d0 && ACCESS[0].until === d3 && accessActive(ACCESS[0], d0) && accessActive(ACCESS[0], d3));
    await grantAccess({ cid: 'c1', tid: 't3', kind: 'always', from: d0, until: d0 }); await wait(() => ACCESS[0].kind === 'always');
    await grantAccess({ cid: 'c1', tid: 't3', kind: 'day', from: d6, until: d6 }); await new Promise((r) => setTimeout(r, 200));
    out.push(ACCESS.length === 1 && ACCESS[0].kind === 'always');
    await (await claude.use('db')).doc('access/c1_t3').delete();
    return out;
  });
  ok('a second substitute grant extends the first; "always" stays always', grants.every(Boolean), JSON.stringify(grants));

  // view as teacher
  await reloadBy(() => page.selectOption('#hifzDemoRole', 'teacher'));
  await ready();
  ok('view as teacher gives teacher mode', await page.evaluate(() => document.body.classList.contains('sub') && meTeacher() && meTeacher().id === 't2'));
  await page.evaluate(() => { localStorage.removeItem('hifz.cls'); go({ name: 'list' }); });
  await page.waitForSelector('.slist .row');
  ok('a teacher starts on their own class in Students', await page.evaluate(() => document.querySelectorAll('.slist .row').length === 3 && document.querySelector('[data-cls].on').dataset.cls === 'c1'));
  // a teacher changes a student's surahs in "Edit details" (only in their own groups, only the surahs)
  const sids = await page.evaluate(() => ({ mine: students.find((s) => isMyCls(s.cls)).id, other: students.find((s) => !isMyCls(s.cls)).id }));
  await page.evaluate((id) => go({ name: 'student', id }), sids.other);
  await page.waitForSelector('#editBtn', { state: 'attached' });
  const otherEd = await page.evaluate((id) => { const hid = getComputedStyle(document.getElementById('editBtn')).display === 'none'; go({ name: 'edit', id }); return { hid, view: view.name }; }, sids.other);
  ok('a teacher cannot edit a student in another group', otherEd.hid && otherEd.view !== 'edit', JSON.stringify(otherEd));
  await page.evaluate((id) => go({ name: 'student', id }), sids.mine);
  await page.click('#sMore > summary');
  await page.click('#editBtn');
  await page.waitForSelector('#fForm');
  const pick = await page.evaluate(() => { const b = [...document.querySelectorAll('.prevgrid input[data-ps]')].find((i) => !i.checked); return { s: b && Number(b.dataset.ps), nameOff: document.getElementById('f_name').disabled, amtOff: document.getElementById('f_amount').disabled, surahOn: !document.getElementById('f_surah').disabled }; });
  ok('a teacher edits only the surahs of their own student', pick.s != null && pick.nameOff && pick.amtOff && pick.surahOn, JSON.stringify(pick));
  await page.evaluate(() => { document.querySelector('.prevbox').open = true; });
  await page.check(`.prevgrid input[data-ps="${pick.s}"]`);
  await page.click('#fForm button[type="submit"]');
  await page.waitForFunction(() => view.name === 'student', null, { timeout: 10000 }).catch(() => {});
  if (await page.evaluate(() => view.name === 'edit')) { await page.click('#fForm button[type="submit"]'); await page.waitForFunction(() => view.name === 'student', null, { timeout: 10000 }); }
  ok("the teacher's surah change is saved", await page.evaluate(({ id, s }) => (allStudents.find((x) => x.id === id).prevS || []).includes(s), { id: sids.mine, s: pick.s }));
  ok('a teacher finds "Suggest moving to another group" in the More menu, not Move student', await page.evaluate(() => { const b = document.querySelector('#sMore .smenu #mvBox'); return !!b && /Suggest moving/.test(b.textContent) && !!document.querySelector('#rqGo') && !document.querySelector('#mvGo'); }));
  await page.evaluate(() => go({ name: 'list' }));
  await page.waitForSelector('.slist .row');
  ok('a teacher sees only their own groups and Whole school as tabs', await page.evaluate(() => JSON.stringify([...document.querySelectorAll('[data-cls]')].map((b) => b.dataset.cls)) === '["c1","school"]' && !document.querySelector('#schSw')));
  await page.click('[data-cls="school"]');
  await page.waitForFunction(() => document.querySelectorAll('.slist .row').length === 6);
  ok('Whole school lists every student, none greyed out', await page.evaluate(() => document.querySelectorAll('.slist .row.ro').length === 0 && /whole school/.test(document.querySelector('#sub').textContent)));
  await page.fill('#srch', 'Fat');
  await page.waitForTimeout(200);
  ok('search on Whole school finds a student of another group', await page.evaluate(() => [...document.querySelectorAll('.slist .row')].filter((r) => r.offsetParent).map((r) => r.querySelector('.name').textContent.trim()).join() === 'Fatima'));
  await reloadBy(() => page.reload());
  await ready();
  await page.evaluate(() => go({ name: 'list' }));
  await page.waitForSelector('.slist .row');
  ok('the Students page opens on their own group again after a reload', await page.evaluate(() => document.querySelector('[data-cls].on').dataset.cls === 'c1'));
  // covering: Bilal opens Khalid's student Fatima (Teens class)
  await page.evaluate(() => go({ name: 'student', id: 's4' }));
  await page.waitForSelector('#sesBtn');
  ok('a teacher can record for a student of another group in their school', await page.evaluate(() => canEditSid('s4') && !document.querySelector('#view').classList.contains('ro') && !!document.querySelector('#sesBtn').offsetParent));
  ok('parents\' details are hidden outside their own groups', await page.evaluate(() => !document.querySelector('#waBtn') && (go({ name: 'wa', id: 's4' }), view.name === 'student')));
  ok('the session shows it was recorded by Bilal covering', await page.evaluate(() => { go({ name: 'history', id: 's4' }); return document.querySelector('#view').textContent.includes('recorded by Bilal (covering)'); }));
  ok('their own student shows the parent message and no "covering"', await page.evaluate(() => {
    go({ name: 'student', id: 's1' }); const wa = !!document.querySelector('#waBtn');
    go({ name: 'history', id: 's1' }); const t = document.querySelector('#view').textContent;
    return wa && t.includes('recorded by Bilal') && !t.includes('(covering)');
  }));
  ok('automatic absences run only for their own groups', await page.evaluate(() => tchMode() && isMyCls('c1') && !isMyCls('c2') && canEditCls('c2')));
  ok('a teacher cannot open the teachers\' contact pages', await page.evaluate(() => { go({ name: 'teacher', id: 't3' }); return view.name === 'list'; }));
  // a teacher without a group of their own
  await page.evaluate(async () => { await (await claude.use('db')).doc('classes/c1').update({ teacher: '' }); });
  await page.waitForFunction(() => !classes.find((c) => c.id === 'c1').teacher);
  await page.evaluate(() => go({ name: 'list' }));
  ok('a teacher with no group is told to ask the head teacher', await page.evaluate(() => !!document.querySelector('#noClsMsg') && JSON.stringify([...document.querySelectorAll('[data-cls]')].map((b) => b.dataset.cls)) === '["school"]' && document.querySelectorAll('.slist .row').length === 6));
  await page.evaluate(async () => { await (await claude.use('db')).doc('classes/c1').update({ teacher: 't2' }); });
  await page.waitForFunction(() => classes.find((c) => c.id === 'c1').teacher === 't2');
  await page.evaluate(() => go({ name: 'list' }));
  // a teacher adds a student, only into a group they teach
  await page.click('#topActions button.primary:has-text("Add student")');
  await page.waitForSelector('#fForm');
  const tOpts = await page.evaluate(() => ({ shown: [...document.querySelectorAll('#f_cls option')].map((o) => o.value), mine: myMainCls().map((c) => c.id), all: classes.length }));
  ok('a teacher can only add a student to their own groups', JSON.stringify(tOpts.shown) === JSON.stringify([...tOpts.mine, '__new']) && tOpts.mine.length > 0 && tOpts.all > tOpts.mine.length, JSON.stringify(tOpts));
  await page.fill('#f_name', 'Zaid New');
  await page.click('#fForm button[type="submit"]');
  await page.waitForFunction(() => view.name === 'student' && students.some((s) => s.name === 'Zaid New'), null, { timeout: 10000 });
  ok('a teacher adds a student to their group', await page.evaluate(() => { const s = students.find((x) => x.name === 'Zaid New'); return s && myMainCls().some((c) => c.id === s.cls) && !s.archived; }));
  await page.evaluate(async () => { const s = students.find((x) => x.name === 'Zaid New'); await (await claude.use('db')).doc('students/' + s.id).delete(); });
  // ... or starts a new group of their own while adding the student
  await page.evaluate(() => go({ name: 'add' }));
  await page.waitForSelector('#fForm');
  await page.selectOption('#f_cls', '__new');
  await page.fill('#f_name', 'Hamza New');
  await page.click('#fForm button[type="submit"]');
  ok('a new group needs a name', await page.evaluate(() => document.querySelector('#f_msg').textContent === 'Write the group name.' && !classes.some((c) => c.name === 'Evening group')));
  await page.fill('#ng_name', 'Evening group');
  await page.check('#f_newg [data-ngd][value="1"]');
  await page.click('#fForm button[type="submit"]');
  await page.waitForFunction(() => view.name === 'student' && students.some((s) => s.name === 'Hamza New'), null, { timeout: 10000 });
  ok('a teacher starts a new group and adds the student to it', await page.evaluate(() => {
    const g = classes.find((c) => c.name === 'Evening group'), s = students.find((x) => x.name === 'Hamza New');
    return g && g.teacher === meTeacher().id && JSON.stringify(g.days) === '[1]' && s.cls === g.id && JSON.stringify(s.days) === '[6,0,1,2,3,4]';
  }));
  await page.evaluate(async () => { const d = await claude.use('db'), s = students.find((x) => x.name === 'Hamza New'); await d.doc('students/' + s.id).delete(); await d.doc('classes/' + s.cls).delete(); });
  await page.evaluate(() => { go({ name: 'reports' }); });
  await page.waitForSelector('.hubs');
  ok('a teacher does not see the school overview', !(await page.$('[data-hub="sover"]')));
  // suggestions: a teacher sends one from the header; only admins read them, in Settings
  await page.click('#fbTop');
  await page.click('[data-fbk="problem"]');
  await page.fill('#fbText', 'Test problem from Bilal');
  await page.click('#fbSend');
  await page.waitForSelector('#fbAgain');
  ok('a teacher sends a problem with 💬 Suggest', await page.evaluate(async () => {
    const s = await (await claude.use('db')).collection('feedback').get();
    return s.docs.some((d) => { const f = d.data(); return f.text === 'Test problem from Bilal' && f.kind === 'problem' && f.by === 'Bilal' && f.email === 'bilal@demo.school' && f.status === 'new' && !f.to; });
  }));
  await page.click('#fbAgain');
  await page.check('#fbAnon');
  await page.fill('#fbText', 'Anonymous idea');
  await page.click('#fbSend');
  await page.waitForSelector('#fbAgain');
  ok('a teacher can send without their name', await page.evaluate(async () => {
    const s = await (await claude.use('db')).collection('feedback').get();
    return s.docs.some((d) => { const f = d.data(); return f.text === 'Anonymous idea' && f.anon === true && f.by === '' && f.email === ''; });
  }));
  ok('a teacher does not load the suggestions', await page.evaluate(() => FEEDBACK.length === 0 && !document.querySelector('#nav .fbdot')));
  await reloadBy(() => page.selectOption('#hifzDemoRole', 'owner'));
  await ready();
  await page.evaluate(() => go({ name: 'settings' }));
  await page.waitForSelector('[data-hub="inbox"]');
  ok('settings shows the number of new suggestions', /4 new/.test(await page.textContent('[data-hub="inbox"]')) && (await page.textContent('#nav .fbdot')) === '4');
  await page.click('[data-hub="inbox"]');
  await page.waitForSelector('.fbrow');
  ok('the admin reads the message from the teacher', (await page.textContent('#view')).includes('Test problem from Bilal'));
  ok('a message without a name shows as Anonymous', await page.evaluate(() => [...document.querySelectorAll('.fbrow')].some((r) => r.textContent.includes('Anonymous idea') && r.textContent.includes('Anonymous') && !r.textContent.includes('bilal@'))));
  await page.click('.fbrow [data-v="done"]');
  await page.waitForFunction(() => document.querySelectorAll('.fbrow').length === 3);
  ok('marking a message done takes it off the new list', await page.evaluate(() => fbNew() === 3));
  await page.fill('#fbMailIn', 'head@demo.school');
  await page.click('#fbMailSave');
  await page.waitForFunction(() => (settings.main || {}).feedbackEmail === 'head@demo.school');
  await page.waitForTimeout(300);
  ok('after saving the email address, the page says it is saved and shows the address', await page.evaluate(() => /Saved/.test(document.querySelector('#fbMailMsg').textContent) && document.querySelector('#fbMailBox').open && document.querySelector('#fbMailBox').textContent.includes('Emails go to: head@demo.school')));
  await page.evaluate(() => go({ name: 'feedback' }));
  await page.fill('#fbText', 'Emailed idea');
  await page.click('#fbSend');
  await page.waitForSelector('#fbAgain');
  // the inbox list updates a moment after saving, so wait for the new message to arrive in it
  const emailed = await page.waitForFunction(() => FEEDBACK.find((x) => x.text === 'Emailed idea'), null, { timeout: 5000 })
    .then((h) => h.jsonValue()).catch(() => null);
  ok('with an email address set, a new message carries the email for the extension',
    !!emailed && emailed.to === 'head@demo.school' && /suggestion from Demo Owner/.test(emailed.message.subject) && emailed.message.text.includes('Emailed idea'),
    JSON.stringify(emailed));

  // HTML written into a record (by a teacher, outside the app) is shown as text and never runs
  const XSS = '"><img src=x onerror="window.__xss=1">';
  await page.evaluate(async (x) => {
    const db = await claude.use('db');
    await db.doc('students/s1').update({ id: x });
    await db.collection('events').add({ sid: 's1', type: 'test', date: '2026-01-05', juz: x, result: 'pass', mistakes: x });
    await db.collection('events').add({ sid: 's1', type: 'monthly', date: '2026-01-06', score: x, places: [] });
  }, XSS);
  await page.waitForTimeout(300);
  await page.evaluate(() => { go({ name: 'list' }); });
  await page.waitForSelector('.slist .row');
  const rowId = await page.evaluate(() => students.find((s) => s.name === 'Yusuf Changed').id);
  await page.evaluate(() => { go({ name: 'student', id: 's1' }); });
  await page.waitForTimeout(500);
  ok('HTML in stored records is not run or inserted', rowId === 's1' && await page.evaluate(() => !window.__xss && !document.querySelector('img[src="x"]')));
  const csp = await page.getAttribute('meta[http-equiv="Content-Security-Policy"]', 'content');
  // other script sources must be exact paths: a whole host (e.g. a CDN) would let injected HTML load a library that runs code
  ok('the page has a script Content-Security-Policy without whole-host sources', /script-src 'self' 'sha256-/.test(csp) && !/https:\/\/[^/\s;]+\/?(\s|;|$)/.test(csp), csp);

  // review is recorded only when the teacher marks it; near/far switches keep "not read"; family message splits near and far
  const rv = await page.evaluate(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), o = {}, t = iso(today());
    const save = async () => { document.getElementById('sForm').requestSubmit(); await sleep(450); const y = document.getElementById('oddYes'); if (y) { y.click(); await sleep(450); } };
    const todayRec = (s) => events.filter((e) => e.sid === s.id && e.date === t && e.type === 'session').sort((a, b) => (a.t || 0) - (b.t || 0)).pop();
    const fresh = students.filter((s) => !todayRec(s)), plan = (s) => keepOrder(() => { useOrder(s); return dayPlan(s, today(), s.pos); });
    const B = fresh.find((s) => plan(s).farP.length > 0 && plan(s).nearP.length > 0), A = fresh.find((s) => s !== B);
    busy = false; go({ name: 'session', id: A.id }); render(true); await sleep(250);
    document.querySelector('[data-qatt="present"]').click(); await sleep(120);
    o.unmarked = ![...document.querySelectorAll('[data-qrt]')].some((b) => b.classList.contains('on')) && /Review not marked/.test(document.getElementById('sForm').innerText.replace(/\s+/g, ' '));
    o.addVisible = document.querySelector('#qRadd').offsetParent !== null;
    await save(); const ea = todayRec(A); o.savedNone = !!ea && !(ea.revRows || []).length && ea.revType === 'none';
    busy = false; go({ name: 'session', id: B.id }); render(true); await sleep(250);
    document.querySelector('[data-qatt="present"]').click(); await sleep(120);
    document.querySelector('[data-qrt="both"]').click(); await sleep(150);
    const fr = plan(B).farP[0], fs = fr.s, chipAt = (i) => document.querySelector(`#qChips [data-qi="${i}"]`);
    chipAt(plan(B).nearP.length).click(); await sleep(120); document.querySelector('[data-qrt="far"]').click(); await sleep(150);
    o.keepSkip = !!chipAt(0) && chipAt(0).classList.contains('x');
    await save(); const eb = todayRec(B);
    o.tagged = !!eb && eb.revType === 'far' && (eb.revRows || []).every((r) => r.t === 'f') && (eb.revSkip || []).some((r) => r.s === fs && r.a1 === fr.a1);
    const m1 = sessionMsg(B, { att: 'present', date: t, revType: 'both', revRows: [{ s: 113, a1: 1, a2: 5, t: 'n' }, { s: 1, a1: 1, a2: 7, t: 'f' }], revMist: 1 }, 'en');
    o.msg = /Near review/.test(m1) && /Far review/.test(m1) && /Review mistakes/.test(m1);
    o.msgOld = /• Review: /.test(sessionMsg(B, { att: 'present', date: t, revType: 'both', revRows: [{ s: 113, a1: 1, a2: 5 }], revMist: 0 }, 'en'));
    busy = false; go({ name: 'list' }); render(true);
    return o;
  });
  ok('review counts only when marked; near/far keeps "not read"; the family message splits near and far', Object.values(rv).every((v) => v === true), JSON.stringify(rv));

  // teachers' requests: far review options, review only for one student, letter and vowel mistakes
  const tr = await page.evaluate(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), o = {}, t = iso(today());
    const st = students.find((s) => !events.some((e) => e.sid === s.id && e.date === t && e.type === 'session') && Number(s.pos) > 40) || students[0];
    // far review: a juz / half / quarter a day sets the cycle from the memorized pages; 20-30 days are offered
    o.farCalc = keepOrder(() => { useOrder(st); const pg = ((Number(st.pos) || 0) + PREV_LINES) / LINES; return farDaysOf({ ...st, farPages: 5 }) === Math.max(1, Math.ceil(pg / 5)) && farDaysOf({ ...st, farPages: 0, farDays: 30 }) === 30; });
    busy = false; go({ name: 'edit', id: st.id }); render(true); await sleep(200);
    const sel = document.getElementById('f_far'); o.farOpts = !!sel && !!sel.querySelector('option[value="p20"]') && !!sel.querySelector('option[value="d25"]');
    sel.value = 'p10'; sel.form.requestSubmit(); await sleep(450);
    o.farSaved = Number(allStudents.find((x) => x.id === st.id).farPages) === 10;
    await db.doc('students/' + st.id).update({ farPages: null }); await sleep(150);
    // review only: pause new hifz from the student page, then resume
    busy = false; go({ name: 'student', id: st.id }); render(true); await sleep(200);
    document.getElementById('pauseOn').click(); await sleep(400);
    o.paused = !!pauseOf(st, today()) && keepOrder(() => !dayPlan(st, today(), st.pos).isHifz) && !!document.querySelector('.pauseb #pauseOff');
    busy = false; go({ name: 'session', id: st.id }); render(true); await sleep(250);
    o.sessionNothing = document.getElementById('s_hifz').value === '0' && !!document.querySelector('#sForm .pauseb');
    busy = false; go({ name: 'student', id: st.id }); render(true); await sleep(200);
    document.getElementById('pauseOff').click(); await sleep(400); o.resumed = !pauseOf(st, today()) && !!document.getElementById('pauseOn');
    // the amount choice: "No new hifz (review only)" turns review only on and keeps the amount; a number turns it off
    const amt0 = allStudents.find((x) => x.id === st.id).amount;
    busy = false; go({ name: 'edit', id: st.id }); render(true); await sleep(200);
    let am = document.getElementById('f_amount'); o.noHifzOpt = !!am.querySelector('option[value="0"]'); am.value = '0'; am.form.requestSubmit(); await sleep(500);
    o.amountPause = !!pauseOf(st, today()) && allStudents.find((x) => x.id === st.id).amount === amt0;
    busy = false; go({ name: 'edit', id: st.id }); render(true); await sleep(200);
    am = document.getElementById('f_amount'); o.shownPaused = am.value === '0'; am.value = String(amt0); am.form.requestSubmit(); await sleep(500);
    o.amountResume = !pauseOf(st, today());
    busy = false; go({ name: 'session', id: st.id }); render(true); await sleep(250); o.noneVisible = document.getElementById('qNone').offsetParent !== null;
    // letter and vowel mistakes: tap a word in the session mushaf, pick the letter
    try { localStorage.setItem('hifz.qhide', '0'); } catch (_) {}
    busy = false; go({ name: 'session', id: st.id }); render(true); await sleep(250);
    document.querySelector('[data-qatt="present"]').click(); await sleep(120); document.getElementById('qMusAll').click(); await sleep(700);
    const ov = document.querySelector('.qmus'); o.kinds = !!ov.querySelector('[data-qk="letter"]') && !!ov.querySelector('[data-qk="haraka"]');
    ov.querySelector('[data-qk="letter"]').click(); await sleep(120);
    const word = [...document.querySelectorAll('.qmus .mpage .w')].find((x) => !x.classList.contains('out') && !x.classList.contains('hid') && !x.classList.contains('m')), w = Number(word.dataset.w);
    word.click(); await sleep(400);
    const pick = document.querySelector('.qmus .qmch [data-chi]'); o.picker = !!pick;
    const L = wordLetters(w); pick.click(); await sleep(400);
    const mk = marks.find((m) => m.sid === st.id && m.w === w && m.date === t);
    o.saved = !!mk && mk.k === 'letter' && mk.l === L[0].b && mk.ch === 0;
    o.summary = letterSummary(st).includes(L[0].b);
    document.querySelectorAll('.qmus').forEach((x) => x.remove()); document.body.classList.remove('qmus-on');
    if (mk) await db.doc('marks/' + mk.id).delete();
    // the Mushaf page: a letter mark shows its letter and can be changed
    busy = false; go({ name: 'mushaf', id: 's1', page: 604 }); render(true); await sleep(300);
    const sp = document.querySelector('.mpage .w[data-w="77428"]'); if (sp) { sp.click(); await sleep(300); }
    const ms = document.querySelector('[data-mid="k9"] .mch'); o.mushafPick = !!ms && ms.value === '4';
    document.querySelectorAll('.sheet,.msheet,dialog').forEach((x) => { try { x.remove(); } catch (_) {} });
    busy = false; go({ name: 'list' }); render(true);
    return o;
  });
  ok('far review a juz/half/quarter a day or 20-30 days; review only for one student; letter and vowel mistakes', Object.values(tr).every((v) => v === true), JSON.stringify(tr));

  // a month of plan sheets for a whole class: drawn one week per PDF page (one huge drawing comes out blank on phones)
  const pdfw = await page.evaluate(async () => {
    const keep = window.html2pdf, calls = { from: [], add: 0, fit: [] };
    const W = { set() { return W; }, from(el) { calls.from.push(Math.round(el.getBoundingClientRect().height)); calls.fit.push(Number(el.dataset.fit || 1)); return W; }, toPdf() { return W; }, toContainer() { return W; }, toCanvas() { return W; },
      get() { return { then: (f) => { f({ addPage() { calls.add++; } }); return W; } }; }, outputPdf() { return Promise.resolve(new Blob(['%PDF'])); } };
    window.html2pdf = () => W; h2pP = null;
    const c = classes.find((x) => students.filter((s) => s.cls === x.id).length >= 2), list = students.filter((s) => s.cls === c.id);
    const blob = await htmlToPdf(planSheetDoc(list, today(), 31, 'x'));
    const r = { pieces: calls.from.length, expect: list.length, adds: calls.add, maxH: Math.max(...calls.from), minFit: Math.min(...calls.fit), blob: !!blob, n: list.length };
    calls.from = []; await htmlToPdf(planSheetDoc(list, today(), 60, 'x')); r.two = calls.from.length;
    window.html2pdf = keep; h2pP = null;
    return r;
  });
  ok('a month of plan sheets for a whole class: one portrait page per student, fitted to the page', pdfw.pieces === pdfw.expect && pdfw.adds === pdfw.expect - 1 && pdfw.maxH > 300 && pdfw.maxH <= 1040 && pdfw.minFit >= 0.6 && pdfw.blob && pdfw.two === pdfw.n * 2, JSON.stringify(pdfw));
  if (process.env.REAL_PDF) {
    const real = await page.evaluate(async () => { const c = classes.find((x) => students.filter((s) => s.cls === x.id).length >= 2), list = students.filter((s) => s.cls === c.id);
      const b = await htmlToPdf(planSheetDoc(list, today(), 31, 'x')); const t = await b.text(); return { size: b.size, pages: (t.match(/\/Type \/Page\b/g) || []).length, want: list.length }; });
    ok('REAL PDF month plan sheets', real.pages === real.want && real.size > real.pages * 20000, JSON.stringify(real));
    await page.evaluate(() => { const st = students.find((s) => Number(s.pos) > 100) || students[0], doc = new DOMParser().parseFromString(planSheetDoc([st], today(), 31, 'x'), 'text/html');
      const css = [...doc.querySelectorAll('style')].map((x) => x.textContent).join(''), d = document.createElement('div'); d.id = 'psPrev'; d.style.cssText = 'position:absolute;left:0;top:0;width:718px;background:#fff;z-index:99999';
      d.innerHTML = `<style>${scopeCss(css, '.pdfroot')}</style><div class="pdfroot" style="width:718px;padding:4px;box-sizing:border-box">${doc.querySelector('.pdfchunk').outerHTML}</div>`; document.body.append(d); window.scrollTo(0, 0);
      fitChunk(d.querySelector('.pdfroot'), Math.floor(718 * 275 / 190) - 6); });
    await page.setViewportSize({ width: 760, height: 1200 }); await page.locator('#psPrev').screenshot({ path: 'C:/jtmp/ps.png' }); await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => document.getElementById('psPrev').remove());
  }

  // ideas from Misbar Quran: class quiz, mistakes that clear after 3 clean recitations, page map
  const mb = await page.evaluate(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), o = {};
    const c = classes.find((x) => students.some((s) => s.cls === x.id)), pool = quizPool(c);
    o.pool = pool.length > 10;
    o.types = QZ_T.filter(([t]) => t !== 'juz' && t !== 'similar').every(([t]) => !!quizQ(pool, t)); // juz starts and similar ayahs: tested on a student who has them
    const q = (() => { for (let i = 0; i < 20; i++) { const x = quizQ(pool, 'complete'); if (x) return x; } })(), full = ayWords(q.g).join(' ');
    o.right = full.startsWith(q.text.replace(' …', '')) && full.includes(q.ans.replace(' …', '')) && q.opts.includes(q.ans) && q.opts.length === 3;
    const nx = quizQ(pool, 'next'); o.next = ayWords(nx.g + 1).join(' ').startsWith(nx.ans.replace(' …', ''));
    busy = false; go({ name: 'screen', id: c.id }); render(true); await sleep(200);
    document.getElementById('scrQuiz').click(); await sleep(300);
    o.screen = view.name === 'quiz' && !!document.querySelector('#qzBox .qzh');
    document.getElementById('qzShow').click(); await sleep(100); o.shown = QZ.show && !!document.querySelector('#qzBox .qzref'); // every kind shows where the ayah is once revealed
    document.getElementById('qzNext').click(); await sleep(100); o.second = /Question 2 of 10/.test(document.getElementById('qzBox').textContent);
    // tapping an answer: right is green, a wrong pick red, and the score counts right answers
    (() => { const k = document.getElementById('qzKind'); k.value = 'surah'; k.dispatchEvent(new Event('change')); })(); await sleep(100); // one fixed kind: mixed rounds can draw "in order", which has no A/B/C
    const q3 = QZ.q, wi = q3.opts.findIndex((x) => x !== q3.ans); document.querySelector(`[data-qa="${wi}"]`).click(); await sleep(100);
    o.tapWrong = !!document.querySelector('#qzBox .qzopt.bad') && !!document.querySelector('#qzBox .qzopt.ok') && QZ.right === 0 && /Not this time/.test(document.getElementById('qzBox').textContent);
    document.getElementById('qzNext').click(); await sleep(100); const q4 = QZ.q; document.querySelector(`[data-qa="${q4.opts.indexOf(q4.ans)}"]`).click(); await sleep(100); o.tapRight = QZ.right === 1 && /Right!/.test(document.getElementById('qzBox').textContent);
    (() => { const k = document.getElementById('qzKind'); k.value = 'order'; k.dispatchEvent(new Event('change')); })(); await sleep(100); for (const k of [0, 1, 2]) { document.querySelector(`[data-qo="${k}"]`).click(); await sleep(60); } o.tapOrder = QZ.show && QZ.right === 1 && /Right!/.test(document.getElementById('qzBox').textContent);
    busy = false; go({ name: 'list' }); render(true);
    // a mistake place heard clean on 3 later days is held by itself
    const st = students[0], d = (n) => iso(addDays(today(), -n)), w = ayahWord(110, 2), tmp = [];
    marks.push({ id: 'tmpM', sid: st.id, w, k: 'forgot', date: d(10), t: 1 });
    for (const n of [9, 8]) { const e = { id: 'tmpE' + n, sid: st.id, type: 'session', att: 'present', date: d(n), revType: 'near', revRows: [{ s: 110, a1: 1, a2: 5 }] }; events.push(e); tmp.push(e); }
    let r = errorBook(st).find((x) => x.s === 110 && x.a === 2); o.partial = !!r && r.clean === 2 && !r.fixed && retestLine(st).includes('/3');
    const e7 = { id: 'tmpE7', sid: st.id, type: 'session', att: 'present', date: d(7), revType: 'near', revRows: [{ s: 110, a1: 1, a2: 5 }] }; events.push(e7); tmp.push(e7);
    r = errorBook(st).find((x) => x.s === 110 && x.a === 2); o.held = !!r && r.clean === 3 && r.held && r.fixed && !retestLine(st).includes(errPlace(r));
    marks.splice(marks.findIndex((m) => m.id === 'tmpM'), 1); for (const e of tmp) events.splice(events.indexOf(e), 1);
    // page map on the student page
    busy = false; go({ name: 'student', id: 's1' }); render(true); await sleep(200);
    const pm = document.querySelectorAll('.pmap .pm'); o.map = pm.length === 604 && document.querySelectorAll('.pmap .pm.strong, .pmap .pm.good, .pmap .pm.weak, .pmap .pm.bad').length > 0;
    document.querySelector('.pmap [data-pg="604"]').click(); await sleep(200); o.open = view.name === 'mushaf' && Number(view.page) === 604;
    busy = false; go({ name: 'list' }); render(true);
    return o;
  });
  ok('Misbar ideas: class quiz on the class screen, a mistake held after 3 clean recitations, page map', Object.values(mb).every((v) => v === true), JSON.stringify(mb));

  // more from Misbar: a quiz from one student's hifz (with previous ayah and page start), kinds of mistakes, last 7 days
  const mb2 = await page.evaluate(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), o = {}, t = iso(today());
    busy = false; go({ name: 'student', id: 's2' }); render(true); await sleep(200);
    document.getElementById('stQuiz').click(); await sleep(300);
    const s2 = allStudents.find((x) => x.id === 's2');
    o.stQuiz = view.name === 'quiz' && view.sid === 's2' && QZ.pool.length === stPool(s2).length && !!document.querySelector('#qzBox .qzh');
    const hana = allStudents.find((x) => x.id === 's6'), pool = stPool(hana);
    const pg = quizQ(pool, 'page'), pv = quizQ(pool, 'prev');
    o.page = !!pg && pg.opts.includes(pg.ans) && mw().slice(MUS.p[Number(pg.text.replace(/\D/g, '')) - 1]).join(' ').startsWith(pg.ans.replace(' …', ''));
    o.prev = !!pv && ayWords(pv.g - 1).join(' ').startsWith(pv.ans.replace(' …', ''));
    busy = false; go({ name: 'list' }); render(true);
    const st = students[0], e = { id: 'tmpK', sid: st.id, type: 'session', att: 'present', date: t, hifzLines: 5, hifzMist: 4, hifzMk: { forgot: 1, letter: 2, tajweed: 1 } };
    const k0 = kindTotals(st, iso(addDays(today(), -30))); events.push(e); const k1 = kindTotals(st, iso(addDays(today(), -30)));
    o.kinds = k1.p - k0.p === 2 && k1.t - k0.t === 1 && k1.m - k0.m === 1;
    o.msg = /Kinds of mistakes: memorization 1, pronunciation 2, tajweed 1/.test(sessionMsg(st, e, 'en'));
    events.splice(events.indexOf(e), 1);
    busy = false; go({ name: 'student', id: 's1' }); render(true); await sleep(200);
    o.week7 = document.querySelectorAll('.w7 .w7d').length === 7 && !!document.querySelector('.w7 .w7r');
    busy = false; go({ name: 'list' }); render(true);
    return o;
  });
  ok('more from Misbar: quiz for one student with previous ayah and page start, kinds of mistakes, last 7 days', Object.values(mb2).every((v) => v === true), JSON.stringify(mb2));

  // daily reminders file for the family, and "how does the juz start?"
  const rm = await page.evaluate(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), o = {};
    const hana = allStudents.find((x) => x.id === 's6'), jq = quizQ(stPool(hana), 'juz');
    o.juz = !!jq && mw().slice(MUS.p[JUZ_START[Number(jq.text.replace(/\D/g, '')) - 1] - 1]).join(' ').startsWith(jq.ans.replace(' …', '')) && jq.opts.length === 3;
    const st = allStudents.find((x) => x.id === 's1'), ics = remindICS(st, { hifz: '05:30', rev: '', read: '20:00', days: 'cls', lang: 'ar' });
    const BY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
    o.ics = ics.startsWith('BEGIN:VCALENDAR\r\n') && (ics.match(/BEGIN:VEVENT/g) || []).length === 2 && /DTSTART:\d{8}T053000/.test(ics) && /DTSTART:\d{8}T200000/.test(ics)
      && ics.includes('RRULE:FREQ=WEEKLY;BYDAY=' + st.days.map((d) => BY[d]).join(',')) && ics.includes('الحفظ الجديد') && ics.includes('BEGIN:VALARM');
    o.daily = remindICS(st, { hifz: '06:00', days: 'all', lang: 'en' }).includes('RRULE:FREQ=DAILY');
    busy = false; go({ name: 'student', id: 's1' }); render(true); await sleep(200);
    for (const t of document.querySelectorAll('[data-stab]')) { t.click(); if (document.getElementById('rmP') && document.getElementById('rmP').offsetParent) break; }
    const keep = downloads.save, got = [];
    try { Object.defineProperty(navigator, 'canShare', { value: () => false, configurable: true }); } catch (_) {}
    downloads.save = async (x) => { got.push(x); };
    document.getElementById('rm_hifz').value = '05:15'; document.getElementById('rmGo').click(); await sleep(300);
    downloads.save = keep;
    const txt = got[0] ? await got[0].data.text() : '';
    o.download = got.length === 1 && got[0].filename.endsWith('.ics') && txt.includes('T051500') && /Send the file|أرسل الملف/.test(document.getElementById('rm_msg').textContent);
    busy = false; go({ name: 'list' }); render(true);
    return o;
  });
  ok('daily reminders file for the family, and how does the juz start', Object.values(rm).every((v) => v === true), JSON.stringify(rm));

  // quiz games: team battle, name wheel, similar ayahs, arrange the words, where on the page
  const gm = await page.evaluate(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), o = {}, box = () => document.getElementById('qzBox');
    const hana = allStudents.find((x) => x.id === 's6'), sq = quizQ(stPool(hana), 'similar');
    o.similar = !!sq && sq.ans === qN(AY_SURAH[sq.g]) && (simMap().get(sq.g) || []).some((x) => x.m.some((y) => sq.opts.includes(qN(AY_SURAH[y]))));
    const a = ayahSpot(SURAH_FIRST[0]), b = ayahSpot(SURAH_FIRST[1]), n = ayahSpot(SURAH_FIRST[113]);
    o.spot = a.p === 1 && a.side === 'R' && a.part === 1 && b.p === 2 && b.side === 'L' && n.p === 604 && n.side === 'L';
    const c = classes.find((x) => students.some((s) => s.cls === x.id));
    QZ = null; busy = false; go({ name: 'quiz', id: c.id }); render(true); await sleep(200);
    (() => { const k = document.getElementById('qzKind'); k.value = 'arrange'; k.dispatchEvent(new Event('change')); })(); await sleep(100);
    { const q = QZ.q; for (let i = 0; i < q.words.length; i++) { document.querySelector(`[data-qw="${i}"]`).click(); await sleep(30); } }
    o.arrange = QZ.show && QZ.right === 1 && /Right!/.test(box().textContent);
    (() => { const k = document.getElementById('qzKind'); k.value = 'where'; k.dispatchEvent(new Event('change')); })(); await sleep(100);
    document.querySelector(`[data-qp="${QZ.q.ans}"]`).click(); await sleep(100); o.where = QZ.right === 1 && !!box().querySelector('.qzband.ok');
    document.querySelector('[data-qtm="2"]').click(); await sleep(100); o.board = box().querySelectorAll('.qzteam').length === 2;
    for (let i = 0; i < 10; i++) { document.getElementById('qzShow').click(); await sleep(30); document.querySelector('[data-tm="0"]').click(); await sleep(30); }
    o.win = QZ.win === 0 && !!box().querySelector('.qzwin.t0') && /Team 1 wins/.test(box().textContent);
    document.getElementById('qzAgain').click(); await sleep(100);
    document.getElementById('qzSpin').click(); await sleep(2600);
    const names = students.filter((s) => s.cls === c.id).map((s) => s.name);
    o.wheel = !!QZ.who && names.includes(QZ.who) && box().querySelector('.qzwho').textContent.includes(QZ.who);
    document.querySelector('[data-qtm="0"]').click(); busy = false; go({ name: 'list' }); render(true);
    return o;
  });
  ok('quiz games: team battle, name wheel, similar ayahs, arrange the words, where on the page', Object.values(gm).every((v) => v === true), JSON.stringify(gm));

  // more quiz: surah start/end, counting and order, timer, question of the day, points into the record
  const qm = await page.evaluate(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), o = {}, box = () => document.getElementById('qzBox'), t = iso(today());
    const c = classes.find((x) => students.some((s) => s.cls === x.id)), pool = quizPool(c), S = (q) => AY_SURAH[q.g];
    const ss = quizQ(pool, 'sstart'), se = quizQ(pool, 'send'), cn = quizQ(pool, 'count'), sn = quizQ(pool, 'snum'), af = quizQ(pool, 'after');
    o.kinds = !!(ss && se && cn && sn && af) && ayWords(SURAH_FIRST[S(ss)]).join(' ').startsWith(ss.ans.replace(' …', '')) && cn.ans === String(QD.verses[S(cn)]) && sn.ans === String(S(sn) + 1) && af.ans === qN(S(af) + 1)
      && [ss, se, cn, sn, af].every((q) => q.opts.length === 3 && q.opts.includes(q.ans));
    // question of the day: the same all day, and it answers on a tap
    const q1 = qotdQ(c); delete QOTD[t + '|' + c.id]; const q2 = qotdQ(c); o.qotdSame = !!q1 && q1.text === q2.text && q1.ans === q2.ans;
    busy = false; go({ name: 'today', cls: c.id }); render(true); await sleep(200);
    const qd = document.querySelector('.qotd'); o.qotdShown = !!qd; if (qd) { qd.querySelector('[data-qdo="1"]').click(); await sleep(50); o.qotdTap = qd.classList.contains('done') && qd.querySelector('[data-qdo="1"]').classList.contains('ok'); }
    // timer
    QZ = null; busy = false; go({ name: 'quiz', id: c.id }); render(true); await sleep(150);
    (() => { const k = document.getElementById('qzKind'); k.value = 'surah'; k.dispatchEvent(new Event('change')); })(); await sleep(50); document.getElementById('qzTimer').click(); await sleep(100);
    o.timerBar = !!box().querySelector('.qztime'); QZ.tEnd = Date.now() + 200; await sleep(900);
    o.timeUp = QZ.show && QZ.timeUp && /Time is up/.test(box().textContent);
    document.getElementById('qzTimer').click(); await sleep(50);
    // the wheel's student gets a point for a right answer
    (() => { const k = document.getElementById('qzKind'); k.value = 'surah'; k.dispatchEvent(new Event('change')); })(); await sleep(50); document.getElementById('qzSpin').click(); await sleep(2600);
    const who = QZ.whoId; document.querySelector(`[data-qa="${QZ.q.opts.indexOf(QZ.q.ans)}"]`).click(); await sleep(100);
    const wb = document.getElementById('qzWhoPts'); o.whoBtn = !!wb; if (wb) { wb.click(); await sleep(400); }
    const pe = events.find((e) => e.sid === who && e.type === 'points' && e.reason === 'Class quiz: right answer' && e.date === t); o.whoPts = !!pe && pe.pts === 1;
    if (pe) await db.doc('events/' + pe.id).delete();
    // a student's round adds its points to his record
    QZ = null; busy = false; go({ name: 'quiz', sid: 's2' }); render(true); await sleep(150); QZ.i = QZ.n; QZ.right = 3; (() => { const k = document.getElementById('qzKind'); k.value = 'surah'; k.dispatchEvent(new Event('change')); })(); QZ.i = QZ.n; QZ.right = 3; document.getElementById('qzTimer').click(); document.getElementById('qzTimer').click(); await sleep(100);
    const pb = document.getElementById('qzPts'); o.ptsBtn = !!pb; if (pb) { pb.click(); await sleep(400); }
    const pe2 = events.find((e) => e.sid === 's2' && e.type === 'points' && e.reason === 'Quiz: 3 of 10 right'); o.pts = !!pe2 && pe2.pts === 3;
    if (pe2) await db.doc('events/' + pe2.id).delete();
    busy = false; go({ name: 'list' }); render(true);
    return o;
  });
  ok('more quiz: surah start and end, counting and order, timer, question of the day, quiz points', Object.values(qm).every((v) => v === true), JSON.stringify(qm));

  // "What's new" on Today: once per device, buttons to try the new things
  const wn = await page.evaluate(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), o = {};
    try { localStorage.removeItem(WN_KEY); } catch (_) {}
    busy = false; go({ name: 'today' }); render(true); await sleep(200);
    const card = document.querySelector('.wnew'); o.shown = !!card && card.querySelectorAll('li').length === 5;
    AR = true; render(true); await sleep(200); const ar = document.querySelector('.wnew'); o.arabic = !!ar && !/[A-Za-z]{3,}/.test(ar.innerText.replace(/[A-Z][a-z]+-[A-Za-z']+/g, '')); AR = false; render(true); await sleep(200);
    document.querySelector('.wnew [data-wn="quiz"]').click(); await sleep(200); o.tryQuiz = view.name === 'quiz';
    busy = false; go({ name: 'today' }); render(true); await sleep(200); o.once = !document.querySelector('.wnew');
    busy = false; go({ name: 'list' }); render(true);
    return o;
  });
  ok("What's new on Today: shown once, in Arabic too, with a button to try the quiz", Object.values(wn).every((v) => v === true), JSON.stringify(wn));

  // class challenge: the person setting it chooses new hifz, or new hifz and review
  const chg = await page.evaluate(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), o = {}, c = classes.find((x) => students.some((s) => s.cls === x.id));
    const keep = c.challenge; c.challenge = { month: ymNow2(), pages: 10 }; const h = challengeData(c).done; c.challenge = { month: ymNow2(), pages: 10, rev: true }; const hr = challengeData(c).done;
    o.counts = hr > h; if (keep === undefined) delete c.challenge; else c.challenge = keep;
    busy = false; go({ name: 'today', cls: c.id }); render(true); await sleep(200);
    const f = document.querySelector(`[data-chf="${c.id}"]`); o.select = !!f && !!f.querySelector('select');
    if (f) { f.querySelector('input').value = '20'; f.querySelector('select').value = 'hr'; f.requestSubmit(); await sleep(400); }
    const cc = classes.find((x) => x.id === c.id); o.saved = !!cc.challenge && cc.challenge.rev === true && cc.challenge.pages === 20;
    busy = false; render(true); await sleep(150); o.label = /Counts: new hifz and review|يُحسب: الحفظ الجديد والمراجعة/.test(document.body.innerText);
    await db.doc('classes/' + c.id).update({ challenge: null }); await sleep(150);
    busy = false; go({ name: 'list' }); render(true);
    return o;
  });
  ok('class challenge can count new hifz and review', Object.values(chg).every((v) => v === true), JSON.stringify(chg));

  // reset
  page.once('dialog', (d) => d.accept());
  await reloadBy(() => page.click('#hifzDemoReset'));
  await ready();
  ok('reset puts the sample data back', await page.evaluate(() => students.find((s) => s.id === 's1').name === 'Yusuf'));

  ok('no requests to Firebase', firebaseCalls.length === 0, firebaseCalls.slice(0, 3).join(' '));
  ok('no script errors', errs.length === 0, errs.slice(0, 3).join(' | '));
} catch (e) {
  ok('test run', false, e.stack);
} finally {
  await browser.close();
  server.close();
}
console.log(results.join('\n'));
const failed = results.filter((r) => r.startsWith('FAIL')).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
