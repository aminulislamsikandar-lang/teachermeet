// Default language of the AI extras: Assamese medium -> Assamese, English medium -> Hinglish (lang-core.js, /api/more, the 3-dot menu in index.html). Run: node tests/lang.test.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const L = require(path.join(ROOT, 'lang-core.js'));
const rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
let pass = 0, fail = 0;
const t = (name, ok, extra) => { if (ok) pass++; else { fail++; console.log('FAIL  ' + name + (extra ? '  ' + extra : '')); } };

// ---------- which language ----------
const as7 = { class: 7, subject: 'English Grammar', medium: 'Assamese' }, en7 = { class: 7, subject: 'Science', medium: 'English' };
t('Assamese medium -> Assamese, English medium -> Hinglish, no medium = English', L.defaultLang(as7) === 'as' && L.defaultLang(en7) === 'hing' && L.defaultLang({ class: 7 }) === 'hing');
t('another medium (Bengali ...), a custom course, or no course: no change', L.defaultLang({ medium: 'Bengali' }) === '' && L.defaultLang({ medium: 'Assamese', custom: true }) === '' && L.defaultLang(null) === '');
for (const k of ['mnemonic', 'analogy', 'kid', 'points', 'mistakes', 'story', 'example']) t('the extra "' + k + '" follows the default language', L.langFor({ course: as7, kind: k }) === 'as' && L.langFor({ course: en7, kind: k }) === 'hing');
t('"Full marks answer" and "Practice MCQ" stay as the exam wants them', L.langFor({ course: as7, kind: 'full' }) === '' && L.langFor({ course: en7, kind: 'mcq' }) === '' && L.langFor({ course: en7, kind: 'nonsense' }) === '');
t('a language asked for by the app wins (en, hing, as, bn), junk is ignored', L.langFor({ course: as7, kind: 'kid', asked: 'en' }) === 'en' && L.langFor({ course: en7, kind: 'kid', asked: 'bn' }) === 'bn' && L.langFor({ course: en7, kind: 'kid', asked: 'xx' }) === 'hing' && L.langFor({ course: en7, kind: 'kid', asked: { a: 1 } }) === 'hing');
t('asking for a language never changes the exam kinds', L.langFor({ course: as7, kind: 'full', asked: 'as' }) === '');

// ---------- the rule and the prompt parts ----------
t('Assamese rule: Assamese script, replaces simple English, keeps quoted English as it is', /Assamese \(Assamese script/.test(L.rule('as', 7)) && /replaces any other language/.test(L.rule('as', 7)) && /quoted English sentences/.test(L.rule('as', 7)) && /Class 7/.test(L.rule('as', 7)));
t('Hinglish rule: Roman letters, everyday words', /Hinglish/.test(L.rule('hing', 8)) && /Roman letters/.test(L.rule('hing', 8)));
t('English and Bengali rules exist, an unknown language gives nothing', /simple English/.test(L.rule('en')) && /Bengali/.test(L.rule('bn', 6)) && L.rule('') === '' && L.rule('zz') === '');
let m = L.moreParts({ course: as7, kind: 'kid', systemMore: 'SYS' });
t('moreParts (Assamese medium, kid): language, system text with the rule, cache-key part', m.lang === 'as' && m.system.startsWith('SYS\n- LANGUAGE:') && m.keyPart === '|as' && m.rule.length > 20);
m = L.moreParts({ course: en7, kind: 'mnemonic', systemMore: 'SYS' });
t('moreParts (English medium, mnemonic): Hinglish and its own cache key', m.lang === 'hing' && m.keyPart === '|hing' && /Hinglish/.test(m.system));
m = L.moreParts({ course: en7, kind: 'full', systemMore: 'SYS' });
t('moreParts (full marks answer): nothing added, no cache-key change', m.lang === '' && m.system === 'SYS' && m.keyPart === '' && m.rule === '');
t('the same answer asked in two languages never shares a cache key', L.moreParts({ course: as7, kind: 'kid', systemMore: 'S' }).keyPart !== L.moreParts({ course: en7, kind: 'kid', systemMore: 'S' }).keyPart);

// ---------- server wiring ----------
const srv = rd('server.js'), m0 = srv.indexOf("app.post('/api/more'"), m1 = srv.indexOf('// ---- diagram (SVG)'), more = srv.slice(m0, m1);
t('server: /api/more takes the language from lang-core and uses it in the system text, the prompt and the cache key', /LANGCORE\.moreParts\(\{ course, kind, asked: req\.body\.lang, systemMore: P\.more \}\)/.test(more) && /LP\.keyPart/.test(more) && /geminiFor\(req, LP\.system, prompt/.test(more) && /\(langRule \? '\\n' \+ langRule : ''\)/.test(more));
t('server: /api/more tells the app which language it used', (more.match(/res\.json\(\{ text: CACHE\.get\(key\), cached: true, lang \}\)/g) || []).length === 1 && /res\.json\(\{ text: r\.text, lang \}\)/.test(more));
t('server: an admin-shared extra is still shown as the admin wrote it (no language rewrite)', /return res\.json\(\{ text: shared, cached: true, shared: true \}\)/.test(more));
t('server: translate uses the Assamese-source styles when the app says src "as"', /req\.body\.src === 'as' \? AS_STYLES : stylesFor\(course\)/.test(srv));

// ---------- the app (index.html): the helpers and the old-cache rule, run on their own ----------
const idx = rd('public/index.html');
const h0 = idx.indexOf('const bnScript='), h1 = idx.indexOf('const xKeys=');
const helpers = idx.slice(h0, idx.indexOf('\n', h1));
const TRL = { en: { n: 'English', v: 'en-IN' }, hing: { n: 'Hinglish', v: 'hi-IN' }, as: { n: 'অসমীয়া', v: 'as-IN' }, bn: { n: 'বাংলা', v: 'bn-IN' } };
const ctx = { TRL, MR: {}, courseOfId: id => (id.startsWith('a') ? as7 : en7), origName: c => 'English', trKeys: c => ['hing', 'as', 'bn'] };
vm.createContext(ctx); vm.runInContext(helpers + ';this.h={bnScript,detLang,xLangOf,xLang,xOrig,xKeys}', ctx);
const H = ctx.h, asText = 'আমি কিছুমান শব্দ ব্যৱহাৰ কৰোঁ যাতে বাৰে বাৰে নাম পুনৰাবৃত্তি কৰিবলগীয়া নহয়। ইয়াত ৰ আৰু ৱ আছে।';
t('app: Assamese text (with ৰ / ৱ) is recognised as Assamese; Bengali text without them in an English-medium course as Bengali', H.detLang(asText, en7) === 'as' && H.detLang('আমি কিছু শব্দ ব্যবহার করি যাতে বারবার নাম লিখতে না হয় এখানে', en7) === 'bn');
t('app: Bengali script in an Assamese-medium course counts as Assamese; English and Hinglish text are left alone', H.detLang('আমি কিছু শব্দ ব্যবহার করি যাতে বারবার নাম লিখতে না হয় এখানে', as7) === 'as' && H.detLang('Pronouns are words we use in place of nouns so we do not repeat names.', as7) === '' && H.detLang('Pronouns woh words hain jo nouns ki jagah use hote hain, samjhe?', en7) === '' && H.detLang('', as7) === '');
t('app: the language the server sent wins; no language sent = look at the script', H.xLangOf({ text: 'x', lang: 'hing' }, as7) === 'hing' && H.xLangOf({ text: 'x', lang: '' }, as7) === '' && H.xLangOf({ text: asText }, en7) === 'as' && H.xLangOf({ text: 'plain english text only here' }, en7) === '');
ctx.MR['aq1|kid'] = { text: asText, lang: 'as' }; ctx.MR['eq1|kid'] = { text: 'x', lang: 'hing' }; ctx.MR['eq1|full'] = { text: 'x', lang: '' };
t('app: an Assamese extra: the first chip is অসমীয়া and the translate chips are English, Hinglish, বাংলা', H.xOrig('aq1|kid') === 'অসমীয়া' && H.xKeys('aq1|kid').join() === 'en,hing,bn');
t('app: a Hinglish extra: the first chip is Hinglish and the translate chips are English, অসমীয়া, বাংলা', H.xOrig('eq1|kid') === 'Hinglish' && H.xKeys('eq1|kid').join() === 'en,as,bn');
t('app: an extra with no language (full marks answer, old shared ones) keeps the old chips', H.xOrig('eq1|full') === 'English' && H.xKeys('eq1|full').join() === 'hing,as,bn' && H.xOrig('zz|kid') === 'English');

// the loader: an extra saved on the device before the default language existed (no "lang") is dropped, so it is made again in the default language
const l0 = idx.indexOf('const MR={};'), l1 = idx.indexOf('const MORE=[');
const loader = idx.slice(l0, l1);
const lctx = { MRC: { q1: { kid: { text: 'old english', base: 1 }, mnemonic: { text: 'নতুন', base: 1, lang: 'as' }, full: { text: 'exam answer', base: 1 }, analogy: { text: 'other base', base: 2, lang: 'hing' } }, q2: { points: { text: 'p', base: 5 } } }, CACHE: { q1: { at: 1 }, q2: { at: 5 } }, mrPersist() {}, localStorage: { getItem: () => null } };
vm.createContext(lctx); vm.runInContext(loader + ';this.out={MR,MRC,XDEF}', lctx);
const o = lctx.out;
t('device cache: an old extra without "lang" is dropped, one with "lang" is kept with it', !o.MR['q1|kid'] && !o.MR['q2|points'] && o.MR['q1|mnemonic'] && o.MR['q1|mnemonic'].lang === 'as');
t('device cache: the exam kinds are kept as they were, a changed answer drops its extras', o.MR['q1|full'] && o.MR['q1|full'].lang === '' && !o.MR['q1|analogy']);
t('device cache: only the explanation kinds follow the default language', [...o.XDEF].sort().join() === 'analogy,kid,mistakes,mnemonic,points');

// where the app uses it
t('app: the chip row of an extra uses the extra\'s own language', /\$\{xOrig\(xk\)\}<\/button>\$\{xKeys\(xk\)\.map\(l=>/.test(idx));
t('app: both places that make an extra keep its language (also in the device cache)', (idx.match(/lang:xLangOf\(j,courseOfId\(id\)\)/g) || []).length === 2 && (idx.match(/base:\(CACHE\[id\]\|\|\{\}\)\.at,lang:MR\[/g) || []).length === 2);
t('app: translating an Assamese extra tells the server the source is Assamese', /\.\.\.\(isX\(id\)&&xLang\(id\)==='as'\?\{src:'as'\}:\{\}\)/.test(idx));
t('app: "Sunao" reads an extra in its own language (phone voice and AI voice paths)', /const own=isX\(id\)&&TRL\[xLang\(id\)\]\?TRL\[xLang\(id\)\]\.v/.test(idx) && /ut\.lang=u\.tr\?TRL\[u\.tr\]\.v:\(isX\(id\)&&TRL\[xLang\(id\)\]/.test(idx));
t('sw.js: cache version moved on', /orbit-shell-v122/.test(rd('public/sw.js')));

console.log(pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
