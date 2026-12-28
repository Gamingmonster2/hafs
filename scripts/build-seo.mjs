/**
 * مولّد SEO الكامل: robots، خرائط المواقع والصور، صفحات لكل الأجزاء والروايات.
 * تُنتج الملفات داخل public/ فتُنسخ إلى dist/ أثناء البناء.
 * الاستخدام: npm run build:seo (أو npm run build)
 */
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const dataDir = join(root, 'src', 'data')
const publicDir = join(root, 'public')
const seoDir = join(publicDir, 'seo')
const sitemapsDir = join(publicDir, 'sitemaps')
mkdirSync(seoDir, { recursive: true })
mkdirSync(sitemapsDir, { recursive: true })

// النطاق القانوني للموقع الرئيسي: qurancomplex.ly يُحوَّل بـ 301 إلى www.qurancomplex.ly
const SITE = 'https://www.qurancomplex.ly'
const REPO = 'https://github.com/Gamingmonster2/hafs'
const today = new Date().toISOString().slice(0, 10)
const SITE_PUBLISHED = '2026-11-18'
const SITE_AUTHOR = 'مجمع القرآن الرقمي'
const COVERS = 3 // الصور 1-3 أغلفة، صفحة المصحف 1 = الصورة 4

function readJson(name) {
  return JSON.parse(readFileSync(join(dataDir, name), 'utf8'))
}

const JUZ_NAMES = readJson('juz-names.json')
const SURAH_NAMES_EN = readJson('surah-names-en.json')

/** أسماء الإصدارات بالإنجليزية حتى تظهر الصفحات في بحث الصور العالمي */
const EDITION_EN = {
  hafs: 'Hafs Quran', qaloon: 'Qaloon Quran', warsh: 'Warsh Quran',
  shubah: 'Shubah Quran', susi: 'Susi Quran', douri: 'Douri Quran',
  standard1: 'Standard Mushaf 1', standard2: 'Standard Mushaf 2', big: 'Large Mushaf',
  anko: 'Anko translation', chinese: 'Chinese translation', english: 'English translation',
  french: 'French translation', hausa: 'Hausa translation', indonesian: 'Indonesian translation',
  portuguese: 'Portuguese translation', tamil: 'Tamil translation', telugu: 'Telugu translation',
  turkish: 'Turkish translation', urdu: 'Urdu translation', vietnami: 'Vietnamese translation',
}
const LANG_CODES = {
  anko: 'ha', chinese: 'zh', english: 'en', french: 'fr', hausa: 'ha', indonesian: 'id',
  portuguese: 'pt', tamil: 'ta', telugu: 'te', turkish: 'tr', urdu: 'ur', vietnami: 'vi',
}
const englishSurah = (surah) => SURAH_NAMES_EN[surah.number] ?? ''

const MUSHAFS = [
  { id: 'hafs', host: 'hafs.qurancomplex.ly', short: 'حفص عن عاصم', riwayah: 'حفص عن عاصم', kind: 'riwayah', cover: '/images/covers/hafs.webp' },
  { id: 'qaloon', host: 'qaloon.qurancomplex.ly', short: 'قالون عن نافع', riwayah: 'قالون عن نافع', kind: 'riwayah', cover: '/images/covers/qaloon.webp' },
  { id: 'warsh', host: 'warsh.qurancomplex.ly', short: 'ورش عن نافع', riwayah: 'ورش عن نافع', kind: 'riwayah', cover: '/images/covers/warsh.webp' },
  { id: 'shubah', host: 'shubah.qurancomplex.ly', short: 'شعبة عن عاصم', riwayah: 'شعبة عن عاصم', kind: 'riwayah', cover: '/images/covers/shubah.webp' },
  { id: 'susi', host: 'susi.qurancomplex.ly', short: 'السوسي عن أبي عمرو', riwayah: 'السوسي عن أبي عمرو', kind: 'riwayah', cover: '/images/covers/susi.webp' },
  { id: 'douri', host: 'douri.qurancomplex.ly', short: 'الدوري عن أبي عمرو', riwayah: 'الدوري عن أبي عمرو', kind: 'riwayah', cover: '/images/covers/douri.webp' },
  { id: 'standard1', host: 'standard1.qurancomplex.ly', short: 'المصحف العادي 1', riwayah: 'حفص عن عاصم', covers: 0, kind: 'edition', cover: '/images/covers/standard1.webp' },
  { id: 'standard2', host: 'standard2.qurancomplex.ly', short: 'المصحف العادي 2', riwayah: 'حفص عن عاصم', covers: 0, kind: 'edition', cover: '/images/covers/standard2.webp' },
  { id: 'big', host: 'big.qurancomplex.ly', short: 'المصحف الكبير', riwayah: 'حفص عن عاصم', covers: 0, kind: 'edition', cover: '/images/covers/big.webp' },
  { id: 'anko', host: 'anko.qurancomplex.ly', short: 'الترجمة بالأنكو', riwayah: 'لغة الأنكو', covers: 0, kind: 'translation', language: 'الأنكو', cover: '/images/covers/anko.webp' },
  { id: 'chinese', host: 'chinese.qurancomplex.ly', short: 'الترجمة بالصينية', riwayah: 'اللغة الصينية', covers: 0, kind: 'translation', language: 'الصينية', cover: '/images/covers/chinese.webp' },
  { id: 'english', host: 'english.qurancomplex.ly', short: 'الترجمة بالإنجليزية', riwayah: 'اللغة الإنجليزية', covers: 0, kind: 'translation', language: 'الإنجليزية', cover: '/images/covers/english.webp' },
  { id: 'french', host: 'french.qurancomplex.ly', short: 'الترجمة بالفرنسية', riwayah: 'اللغة الفرنسية', covers: 0, kind: 'translation', language: 'الفرنسية', cover: '/images/covers/french.webp' },
  { id: 'hausa', host: 'hausa.qurancomplex.ly', short: 'الترجمة بالهوساوية', riwayah: 'اللغة الهوساوية', covers: 0, kind: 'translation', language: 'الهوساوية', cover: '/images/covers/hausa.webp' },
  { id: 'indonesian', host: 'indonesian.qurancomplex.ly', short: 'الترجمة بالإندونيسية', riwayah: 'اللغة الإندونيسية', covers: 0, kind: 'translation', language: 'الإندونيسية', cover: '/images/covers/indonesian.webp' },
  { id: 'portuguese', host: 'portuguese.qurancomplex.ly', short: 'الترجمة بالبرتغالية', riwayah: 'اللغة البرتغالية', covers: 0, kind: 'translation', language: 'البرتغالية', cover: '/images/covers/portuguese.webp' },
  { id: 'tamil', host: 'tamil.qurancomplex.ly', short: 'الترجمة بالتاميل', riwayah: 'اللغة التاميل', covers: 0, kind: 'translation', language: 'التاميل', cover: '/images/covers/tamil.webp' },
  { id: 'telugu', host: 'telugu.qurancomplex.ly', short: 'الترجمة بالتيلجو', riwayah: 'اللغة التيلجو', covers: 0, kind: 'translation', language: 'التيلجو', cover: '/images/covers/telugu.webp' },
  { id: 'turkish', host: 'turkish.qurancomplex.ly', short: 'الترجمة بالتركية', riwayah: 'اللغة التركية', covers: 0, kind: 'translation', language: 'التركية', cover: '/images/covers/turkish.webp' },
  { id: 'urdu', host: 'urdu.qurancomplex.ly', short: 'الترجمة بالأوردو', riwayah: 'اللغة الأوردو', covers: 0, kind: 'translation', language: 'الأوردو', cover: '/images/covers/urdu.webp' },
  { id: 'vietnami', host: 'vietnami.qurancomplex.ly', short: 'الترجمة بالفيتنامية', riwayah: 'اللغة الفيتنامية', covers: 0, kind: 'translation', language: 'الفيتنامية', cover: '/images/covers/vietnami.webp' },
]

const data = MUSHAFS.map((m) => ({
  ...m,
  index: readJson(`${m.id}-index.json`),
  pages: readJson(`${m.id}-pages.json`),
}))

const editionLabel = (mushaf) => {
  if (mushaf.kind === 'translation') return mushaf.riwayah
  if (mushaf.kind === 'edition') return mushaf.short
  return `رواية ${mushaf.riwayah}`
}
const coverUrl = (mushaf) => `${SITE}${mushaf.cover}`
const pageCount = (mushaf) => (mushaf.kind === 'translation' ? mushaf.pages.length : 604)

const xml = (value) => String(value)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&apos;')

const readerUrl = (mushaf, page) => `https://${mushaf.host}/?mushaf=${mushaf.id}&page=${page}`

/** اسم صورة نصي يبدأ باسم السورة، لا برقم الصفحة — ما تقرأه محركات البحث كاسم للصورة */
function imageName(mushaf, page) {
  const surah = mushaf.index.surahs.find((item) => page >= item.page && page <= item.endPage)
    ?? mushaf.index.surahs[0]
  const en = englishSurah(surah).split('—')[0].trim()
  return { surah, en, ar: surah.name, label: `سورة ${surah.name}${en ? ` (${en})` : ''}` }
}

function imageSlug(mushaf, page) {
  const { en, surah } = imageName(mushaf, page)
  const slug = (en || `Surah ${surah.number}`)
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || `surah-${surah.number}`
  return `${slug}-page-${page}`
}

/** رابط الصورة اسمه نصي (يُعاد توجيهه داخلياً إلى الملف الرقمي بواسطة الـ Worker) */
const imageForPageOn = (mushaf, page, origin) => {
  const src = mushaf.pages[page + (mushaf.covers ?? COVERS) - 1]
  if (!src) return undefined
  if (!src.startsWith('/')) return src // روابط Blogger للروايات
  return `${origin}/images/${mushaf.id}/${imageSlug(mushaf, page)}.webp`
}
const imageForPage = (mushaf, page) => imageForPageOn(mushaf, page, SITE)

function juzRange(mushaf, number) {
  const start = mushaf.index.juz[number - 1].page
  const end = number === 30 ? pageCount(mushaf) : mushaf.index.juz[number].page - 1
  return { start, end }
}

function surahsBetween(mushaf, start, end) {
  return mushaf.index.surahs.filter((surah) => surah.page >= start && surah.page <= end)
}

/** العنوانCanonical: جزء عم وتبارك لهما صفحاتهما الاسمية */
const juzPath = (number) => (number === 30 ? '/juz-amma' : number === 29 ? '/juz-tabarak' : `/juz-${number}`)
const juzFile = (number) => (number === 30 ? 'juz-amma' : number === 29 ? 'juz-tabarak' : `juz-${number}`)

/* ---------- robots.txt ---------- */
writeFileSync(join(publicDir, 'robots.txt'), [
  'User-agent: *',
  'Allow: /',
  '',
  '# مساعدات الوكلاء الأذكياء: دليل جاهز وبيانات JSON بطلب واحد',
  'User-agent: GPTBot',
  'Allow: /',
  'User-agent: ClaudeBot',
  'Allow: /',
  'User-agent: PerplexityBot',
  'Allow: /',
  'User-agent: Google-Extended',
  'Allow: /',
  '',
  `Sitemap: ${SITE}/sitemap.xml`,
  '',
].join('\n'), 'utf8')

/* ---------- مساعدات XML ---------- */
function urlEntry(loc, { priority = '0.5', changefreq = 'weekly', images = [] } = {}) {
  const imageLines = images.map((image) => [
    '    <image:image>',
    `      <image:loc>${xml(image.loc)}</image:loc>`,
    `      <image:title>${xml(image.title)}</image:title>`,
    `      <image:caption>${xml(image.caption)}</image:caption>`,
    '    </image:image>',
  ].join('\n'))
  return [
    '  <url>',
    `    <loc>${xml(loc)}</loc>`,
    `    <lastmod>${today}</lastmod>`,
    `    <changefreq>${changefreq}</changefreq>`,
    `    <priority>${priority}</priority>`,
    ...imageLines,
    '  </url>',
  ].join('\n')
}

function urlset(entries, withImages = false) {
  const ns = withImages ? ' xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"' : ''
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"${ns}>\n${entries.join('\n')}\n</urlset>\n`
}

/* ---------- خريطة صفحات النطاق الرئيسي (www) فقط ---------- */
// كل رابط canonical هنا يرجع 200 مباشرة ويشير canonical إلى نفسه على www.qurancomplex.ly
const mainEntries = [
  urlEntry(`${SITE}/`, { priority: '1.0', changefreq: 'daily' }),
  urlEntry(`${SITE}/juz`, { priority: '0.9' }),
  urlEntry(`${SITE}/riwayat`, { priority: '0.9' }),
]

for (let number = 1; number <= 30; number++) {
  mainEntries.push(urlEntry(`${SITE}${juzPath(number)}`, { priority: '0.8' }))
}
for (const mushaf of data) {
  mainEntries.push(urlEntry(`${SITE}/riwayah/${mushaf.id}`, { priority: '0.8' }))
}
writeFileSync(join(sitemapsDir, 'main.xml'), urlset(mainEntries), 'utf8')

/* ---------- خرائط الصور ---------- */
function imagesForJuz(number) {
  const images = []
  for (const mushaf of data) {
    const { start, end } = juzRange(mushaf, number)
    for (let page = start; page <= end; page++) {
      const loc = imageForPage(mushaf, page)
      if (!loc) continue
      const { label, en } = imageName(mushaf, page)
      images.push({
        loc,
        title: `${label} — صفحة ${page} — ${mushaf.short}${en ? ` (${en})` : ''}`,
        caption: `${label} — صفحة ${page} في ${editionLabel(mushaf)}، الجزء ${number}، صورة كاملة عالية الجودة للقراءة والمشاركة.`,
      })
    }
  }
  return images
}

// خريطة شاملة: كل صورة مدرجة تحت صفحة الجزء التي تعرضها فعلاً (معرض الصور).
const allImageEntries = []
for (let number = 1; number <= 30; number++) {
  allImageEntries.push(urlEntry(`${SITE}${juzPath(number)}`, {
    priority: '0.8',
    changefreq: 'monthly',
    images: imagesForJuz(number),
  }))
}
writeFileSync(join(publicDir, 'sitemap-images.xml'), urlset(allImageEntries, true), 'utf8')

// خريطتان مخصّصتان للجزأين الأكثر بحثاً (تبقيان كمرجع مباشر)
for (const number of [30, 29]) {
  const file = number === 30 ? 'sitemap-images-amma.xml' : 'sitemap-images-tabarak.xml'
  writeFileSync(join(publicDir, file), urlset([
    urlEntry(`${SITE}${juzPath(number)}`, { priority: '0.9', images: imagesForJuz(number) }),
  ], true), 'utf8')
}

/* ---------- صفحة مستقلة لكل صفحة مصوّرة في كل إصدار ---------- */
// تنسيق مضغوط عمداً: 18,847 صفحة × كل كيلوبايت يضيف 18 ميجابايت إلى الموقع المنشور
const pageStyles = 'body{margin:0;background:#f6f6f4;color:#18181b;font:16px/1.8 system-ui;direction:rtl}.wrap{max-width:760px;margin:auto;padding:20px 14px 40px}h1{color:#b8892b;font-size:1.8rem;margin:8px 0}p{margin:6px 0;color:#555}.ltr{direction:ltr;text-align:center}.panel{background:#fff;border:1px solid #e5d9b8;border-radius:14px;padding:12px;margin:14px 0;text-align:center}img{display:block;width:100%;max-width:640px;height:auto;margin:auto;border-radius:8px}.cap{font-size:12px}a{color:#b8892b}nav{display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap}footer{text-align:center;font-size:11px;color:#888}'

function pageSeo(mushaf, page) {
  const surah = mushaf.index.surahs.find((item) => page >= item.page && page <= item.endPage)
    ?? mushaf.index.surahs[0]
  const juz = [...mushaf.index.juz].reverse().find((item) => page >= item.page) ?? mushaf.index.juz[0]
  const enName = englishSurah(surah)
  const nameLabel = `${surah.name}${enName ? ` (${enName})` : ''}`
  const edition = editionLabel(mushaf)
  const editionEn = EDITION_EN[mushaf.id] ?? 'Quran Complex'
  const image = imageForPage(mushaf, page)
  const pageUrl = `https://${mushaf.host}/page/${page}`
  const total = pageCount(mushaf)
  const title = `سورة ${nameLabel} — صفحة ${page} — ${edition} | Quran Complex`
  const description = `${nameLabel} — ${edition} — صفحة ${page}، الجزء ${juz.number}. ${enName ? `Surah ${enName}, ${editionEn}, page ${page}, juz ${juz.number}.` : ''} صورة كاملة عالية الجودة للقراءة والمشاركة.`
  const caption = `${surah.name}${enName ? ` (${enName})` : ''} — ${editionEn} — page ${page} — juz ${juz.number}`
  const schema = {
    '@context': 'https://schema.org', '@type': 'WebPage', url: pageUrl, name: title,
    inLanguage: LANG_CODES[mushaf.id] ?? 'ar',
    primaryImageOfPage: { '@type': 'ImageObject', contentUrl: image, caption },
  }

  const prev = page > 1 ? `<a href="https://${mushaf.host}/page/${page - 1}">السابقة</a>` : ''
  const next = page < total ? `<a href="https://${mushaf.host}/page/${page + 1}">التالية ←</a>` : ''
  const enLine = enName ? `<p class="ltr">Surah ${xml(enName)} — page ${page} — ${xml(editionEn)}</p>` : ''
  const notice = mushaf.index.juzApproximate ? '<p>صفحات الأجزاء تقديرية (≈)؛ أرقام السور من ملف المصدر.</p>' : ''
  const body = `<h1>${xml(surah.name)}${enName ? ` (${xml(enName)})` : ''}</h1><p>صفحة ${page} من ${total} — الجزء ${juz.number} — ${xml(edition)}</p>${enLine}<section class="panel"><img src="${xml(image)}" alt="${xml(caption)}" width="640" decoding="async" fetchpriority="high"><p class="cap">${xml(caption)} — pdfquran.com / مجمع الملك فهد</p></section><nav>${prev}${next}</nav><p><a href="${readerUrl(mushaf, page)}">اقرأ الصفحة في القارئ الكامل</a></p>${notice}`

  return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${xml(title)}</title><meta name="description" content="${xml(description)}"><meta name="robots" content="index,follow,max-snippet:-1,max-image-preview:large"><link rel="canonical" href="${pageUrl}"><meta property="og:title" content="${xml(title)}"><meta property="og:description" content="${xml(description)}"><meta property="og:type" content="article"><meta property="og:url" content="${pageUrl}"><meta property="og:image" content="${xml(image)}"><meta property="og:image:alt" content="${xml(caption)}"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="${xml(image)}"><meta name="twitter:image:alt" content="${xml(caption)}"><style>${pageStyles}</style><script type="application/ld+json">${JSON.stringify(schema)}</script></head><body><main class="wrap">${body}<footer><a href="${SITE}/">الرئيسية</a> · <a href="${SITE}/riwayat">كل المصاحف</a></footer></main></body></html>`
}

// لكل نطاق فرعي خريطة مستقلة لا تحتوي إلا على روابط ذلك النطاق (self-canonical على /page/<n>)
const pageUrlsByHost = []
for (const mushaf of data) {
  const hostOrigin = `https://${mushaf.host}`
  const editionEntries = [urlEntry(`${hostOrigin}/`, { priority: '1.0', changefreq: 'daily' })]
  const surahStartPages = new Set(mushaf.index.surahs.map((item) => item.page))
  const pageDir = join(seoDir, 'pages', mushaf.id)
  mkdirSync(pageDir, { recursive: true })
  for (let page = 1; page <= pageCount(mushaf); page++) {
    writeFileSync(join(pageDir, `${page}.html`), pageSeo(mushaf, page), 'utf8')
    const surah = mushaf.index.surahs.find((item) => page >= item.page && page <= item.endPage)
      ?? mushaf.index.surahs[0]
    const juz = [...mushaf.index.juz].reverse().find((item) => page >= item.page) ?? mushaf.index.juz[0]
    const enName = englishSurah(surah)
    const label = `${surah.name}${enName ? ` (${enName})` : ''}`
    const editionEn = EDITION_EN[mushaf.id] ?? 'Quran Complex'
    const imageLoc = imageForPageOn(mushaf, page, hostOrigin)
    editionEntries.push(urlEntry(`${hostOrigin}/page/${page}`, {
      priority: surahStartPages.has(page) ? '0.8' : '0.6',
      changefreq: 'monthly',
      images: imageLoc ? [{
        loc: imageLoc,
        title: `${label} — ${editionEn} — page ${page}`,
        caption: `Surah ${enName}, ${editionEn}, page ${page}, juz ${juz.number}. ${label} — صورة مصوّرة للقراءة والمشاركة.`,
      }] : [],
    }))
  }
  writeFileSync(join(sitemapsDir, `${mushaf.id}.xml`), urlset(editionEntries, true), 'utf8')
  pageUrlsByHost.push(editionEntries.length)
}
const totalEditionUrls = pageUrlsByHost.reduce((sum, count) => sum + count, 0)

// إزالة الخرائط القديمة المختلطة للنطاقات حتى لا تُنسخ إلى dist/ أو gh-pages
for (const legacyFile of ['sitemap-mushafs.xml', 'sitemap-pages.xml']) {
  rmSync(join(publicDir, legacyFile), { force: true })
}

/* ---------- فهرس خرائط النطاق الرئيسي (يشير فقط إلى ملفات على نفس النطاق www) ---------- */
const sitemapFiles = [
  'sitemaps/main.xml',
  'sitemap-images.xml',
  'sitemap-images-amma.xml',
  'sitemap-images-tabarak.xml',
]
const sitemapIndex = `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemapFiles.map((file) => `  <sitemap><loc>${SITE}/${file}</loc><lastmod>${today}</lastmod></sitemap>`).join('\n')}\n</sitemapindex>\n`
writeFileSync(join(publicDir, 'sitemap.xml'), sitemapIndex, 'utf8')

/* ---------- قالب الصفحات ---------- */
const styles = `
  :root{--gold:#b8892b;--bg:#f6f6f4;--fg:#18181b;--muted:#71717a;--card:rgba(255,255,255,.66);--border:rgba(212,175,55,.3);--radius:20px;--shadow:0 14px 40px -18px rgba(24,24,27,.3)}
  *{box-sizing:border-box}
  body{margin:0;background:var(--bg);color:var(--fg);font-family:'Cairo',system-ui,sans-serif;line-height:1.9;direction:rtl}
  .wrap{max-width:1000px;margin:0 auto;padding:48px 20px 72px}
  header{text-align:center;margin-bottom:40px}
  .eyebrow{display:inline-block;padding:6px 16px;border:1px solid var(--border);border-radius:999px;color:var(--gold);font-size:12px}
  h1{font-family:'Amiri',serif;font-size:clamp(2.2rem,6vw,3.6rem);color:var(--gold);margin:14px 0 8px}
  .lead{color:var(--muted);max-width:820px;margin:0 auto}
  .panel{background:var(--card);border:1px solid var(--border);border-radius:var(--radius);box-shadow:var(--shadow);padding:28px;margin:28px 0;backdrop-filter:blur(16px)}
  h2{font-family:'Amiri',serif;color:var(--gold);font-size:1.8rem;margin-top:0}
  h3{font-family:'Amiri',serif;color:var(--gold);margin:18px 0 0}
  .surahs{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;list-style:none;padding:0;margin:0}
  .surahs li{display:flex;justify-content:space-between;gap:10px;padding:9px 12px;border:1px solid var(--border);border-radius:10px;font-size:14px}
  .surahs small{color:var(--muted)}
  .mushaf-grid,.juz-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:14px}
  .mushaf-card{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px;border:1px solid var(--border);border-radius:14px;text-decoration:none;color:inherit;background:rgba(255,255,255,.35);transition:.25s ease}
  .mushaf-card__cover{width:36px;height:52px;object-fit:cover;border-radius:5px;border:1px solid var(--border);background:#fff;flex:0 0 auto}
  .mushaf-card:hover{transform:translateY(-4px);border-color:var(--gold)}
  .mushaf-card strong{color:var(--gold);font-size:1rem}
  .mushaf-card small{display:block;color:var(--muted)}
  .mushaf-card span:last-child{color:var(--gold);font-size:20px}
  .juz-grid{grid-template-columns:repeat(auto-fill,minmax(200px,1fr))}
  .juz-card{padding:14px 16px;border:1px solid var(--border);border-radius:12px;text-decoration:none;color:inherit;background:rgba(255,255,255,.35);transition:.25s ease}
  .juz-card:hover{transform:translateY(-3px);border-color:var(--gold)}
  .juz-card strong{display:block;color:var(--gold);font-family:'Amiri',serif;font-size:1.2rem}
  .juz-card small{color:var(--muted)}
  .gallery{display:grid;grid-template-columns:repeat(auto-fill,minmax(92px,1fr));gap:8px;margin:10px 0 26px}
  .thumb{position:relative;display:block;border:1px solid var(--border);border-radius:8px;overflow:hidden;background:#fff}
  .thumb img{width:100%;height:auto;display:block}
  .thumb span{position:absolute;bottom:0;left:0;right:0;background:rgba(0,0,0,.62);color:#fff;font-size:11px;text-align:center;padding:2px}
  .thumb-image{width:100%;max-width:80px;height:auto;display:block;margin:8px auto 0;border-radius:6px;border:1px solid var(--border)}
  .pager{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-top:24px}
  .btn{display:inline-block;padding:10px 22px;border-radius:999px;background:var(--gold);color:#fff;text-decoration:none;font-weight:700;border:1px solid var(--gold)}
  .btn--ghost{background:transparent;color:var(--gold)}
  .faq h3{margin:18px 0 4px;font-size:1.02rem;color:var(--gold)}
  .faq p{margin:0 0 6px}
  .pager a{color:var(--gold);text-decoration:none;border:1px solid var(--border);border-radius:999px;padding:8px 18px;background:var(--card)}
  footer{text-align:center;color:var(--muted);font-size:13px;margin-top:40px}
  footer a{color:var(--gold);text-decoration:none}
  @media(max-width:600px){.wrap{padding:28px 14px 48px}.panel{padding:20px}}
`

function renderPage({ title, description, canonical, schema, body, ogImage, ogImageAlt, article }) {
  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${xml(title)}</title>
  <meta name="description" content="${xml(description)}">
  <meta name="robots" content="index,follow,max-snippet:-1,max-image-preview:large">
  <link rel="canonical" href="${canonical}">
  <meta property="og:title" content="${xml(title)}">
  <meta property="og:description" content="${xml(description)}">
  <meta property="og:type" content="${article ? 'article' : 'website'}">
  <meta property="og:locale" content="ar">
  <meta property="og:url" content="${canonical}">
  ${ogImage ? `<meta property="og:image" content="${xml(ogImage)}">` : ''}
  ${ogImageAlt ? `<meta property="og:image:alt" content="${xml(ogImageAlt)}">` : ''}
  ${article ? `<meta property="article:published_time" content="${article.published}T00:00:00Z">
  <meta property="article:modified_time" content="${article.modified}T00:00:00Z">
  <meta property="article:author" content="${xml(article.author)}">
  <meta property="article:section" content="${xml(article.section)}">` : ''}
  <link rel="manifest" href="/manifest.webmanifest">
  <style>${styles}</style>
  <script type="application/ld+json">${JSON.stringify(schema)}</script>
</head>
<body>
  <main class="wrap">
${body}
    <footer>
      <a href="${SITE}/">الواجهة الرئيسية</a> ·
      <a href="${SITE}/juz">فهرس الأجزاء</a> ·
      <a href="${SITE}/riwayat">الفهرس حسب الرواية</a> ·
      <a href="${REPO}" target="_blank" rel="noreferrer">المستودع على GitHub</a> ·
      QURANCOMPLEX.LY © 2026
    </footer>
  </main>
</body>
</html>
`
}

function websiteSchema() {
  return {
    '@type': 'WebSite',
    '@id': `${SITE}/#website`,
    name: 'مجمع القرآن الرقمي',
    url: `${SITE}/`,
    inLanguage: 'ar',
  }
}

function breadcrumb(items) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  }
}

/** صفحات الأسئلة الشائعة: نفس المحتوى يظهر للزائر ويُقرأ آلياً في FAQPage */
function faqSchema(faqs, canonical) {
  return {
    '@type': 'FAQPage',
    '@id': `${canonical}#faq`,
    mainEntity: faqs.map((item) => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: { '@type': 'Answer', text: item.a },
    })),
  }
}

function faqSection(title, faqs) {
  return `<section class="panel faq">
      <h2>${xml(title)}</h2>
      ${faqs.map((item) => `<h3>${xml(item.q)}</h3>
      <p>${item.html || xml(item.a)}</p>`).join('\n      ')}
    </section>`
}

function articleSchema({ canonical, title, description, image, section }) {
  return {
    '@type': 'Article',
    '@id': `${canonical}#article`,
    headline: title,
    description,
    url: canonical,
    mainEntityOfPage: canonical,
    inLanguage: 'ar',
    ...(image ? { image: [image] } : {}),
    author: { '@type': 'Organization', name: SITE_AUTHOR, url: `${SITE}/` },
    publisher: { '@type': 'Organization', name: SITE_AUTHOR, url: `${SITE}/` },
    datePublished: SITE_PUBLISHED,
    dateModified: today,
    articleSection: section,
  }
}

/* ---------- صفحات الأجزاء (30) ---------- */
function juzPage(number) {
  const sample = data[0]
  const { start, end } = juzRange(sample, number)
  const surahs = surahsBetween(sample, start, end)
  const name = JUZ_NAMES[String(number)] || ''
  const shownSurahs = surahs.slice(0, 6).map((surah) => `${surah.name}${englishSurah(surah) ? ` (${englishSurah(surah)})` : ''}`).join('، ') + (surahs.length > 6 ? ' وغيرها' : '')
  const canonical = `${SITE}${juzPath(number)}`
  const title = `الجزء ${number}${name ? ` (${name})` : ''} — قراءة كاملة مصوّرة | صفحات ${start}-${end} | Quran Complex`
  const description = `اقرأ الجزء ${number}${name ? ` (${name})` : ''} من القرآن الكريم كاملاً — مصحف المدينة النبوية المصوّر، من الصفحة ${start} إلى ${end} (${surahs.length} سور: ${shownSurahs}). افتحه مباشرة في القارئ أو تصفحه في 21 إصداراً (روايات وترجمات).`

  const surahRows = surahs.map((surah) => (
    `<li><span>${surah.number}. ${xml(surah.name)}${englishSurah(surah) ? ` — ${xml(englishSurah(surah))}` : ''}</span><small>ص ${surah.page}</small></li>`
  )).join('\n        ')

  const cards = data.map((mushaf) => {
    const page = juzRange(mushaf, number).start
    return `<a class="mushaf-card" href="${readerUrl(mushaf, page)}">
          <img class="mushaf-card__cover" src="${xml(coverUrl(mushaf))}" alt="" loading="lazy" decoding="async" width="36" height="52">
          <span><strong>${xml(mushaf.short)}</strong><small>من صفحة ${page} إلى ${juzRange(mushaf, number).end}</small></span>
          <span aria-hidden="true">←</span>
        </a>`
  }).join('\n        ')

  const galleries = data.map((mushaf) => {
    const range = juzRange(mushaf, number)
    const thumbs = []
    for (let page = range.start; page <= range.end; page++) {
      const image = imageForPage(mushaf, page)
      if (!image) continue
      const pageSurah = mushaf.index.surahs.find((item) => page >= item.page && page <= item.endPage)
        ?? mushaf.index.surahs[0]
      const en = englishSurah(pageSurah)
      thumbs.push(`<a class="thumb" href="https://${mushaf.host}/page/${page}" aria-label="صفحة ${page} — ${xml(mushaf.short)}">
            <img src="${xml(image)}" alt="صفحة ${page} من ${xml(editionLabel(mushaf))} — سورة ${xml(pageSurah.name)}${en ? ` (${xml(en)})` : ''} — جزء ${number}" loading="lazy" decoding="async">
            <span>${page}</span>
          </a>`)
    }
    return `<h3>${xml(mushaf.short)}</h3>\n        <div class="gallery">${thumbs.join('\n          ')}</div>`
  }).join('\n        ')

  const previous = number > 1
    ? `<a href="${SITE}${juzPath(number - 1)}">← الجزء ${number - 1}</a>`
    : '<span aria-hidden="true"></span>'
  const next = number < 30
    ? `<a href="${SITE}${juzPath(number + 1)}">الجزء ${number + 1} →</a>`
    : '<span aria-hidden="true"></span>'

  const firstSurah = sample.index.surahs.find((surah) => start <= surah.endPage) ?? sample.index.surahs[0]
  const lastSurah = [...sample.index.surahs].reverse().find((surah) => end >= surah.page) ?? firstSurah
  const surahCount = sample.index.surahs.filter((surah) => surah.page <= end && surah.endPage >= start).length
  const pageTotal = end - start + 1
  const juzFaqs = [
    {
      q: `ما الجزء ${number} من القرآن الكريم؟`,
      a: `هو الجزء ${number} من ثلاثين جزءاً${name ? `، ويُعرف بـ«${name}»` : ''}. يمتد من الصفحة ${start} إلى الصفحة ${end} في مصحف المدينة النبوية، أي ${pageTotal} صفحة، ويضم ${surahCount} سورة.`,
    },
    {
      q: `من أي سورة يبدأ الجزء ${number} وينتهي؟`,
      a: firstSurah.number === lastSurah.number
        ? `يقع هذا الجزء كله داخل سورة ${firstSurah.name}، من الصفحة ${start} إلى الصفحة ${end}.`
        : `يبدأ داخل سورة ${firstSurah.name} عند الصفحة ${start}، وينتهي داخل سورة ${lastSurah.name} عند الصفحة ${end}.`,
    },
    {
      q: `كيف أقرأ الجزء ${number} كاملاً؟`,
      a: `افتحه في القارئ من الصفحة ${start}، ثم انتقل بين الصفحات بالسحب أو الأسهم، أو استخدم فهرس السور والأجزاء للانتقال المباشر.`,
      html: `افتحه <a href="${readerUrl(sample, start)}">في القارئ من الصفحة ${start}</a>، ثم انتقل بين الصفحات بالسحب أو الأسهم، أو استخدم فهرس السور والأجزاء للانتقال المباشر.`,
    },
    {
      q: `هل يتوفر الجزء ${number} بالروايات والترجمات؟`,
      a: 'نعم، في 21 إصداراً: ست روايات وثلاثة مصاحف عربية واثنتا عشرة ترجمة. صفحات الأجزاء في الترجمات تقديرية وتظهر بعلامة ≈.',
    },
  ]

  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      websiteSchema(),
      {
        '@type': 'CollectionPage',
        '@id': `${canonical}#page`,
        name: `الجزء ${number}${name ? ` — ${name}` : ''}`,
        description,
        url: canonical,
        inLanguage: 'ar',
        mainEntity: {
          '@type': 'ItemList',
          itemListElement: data.map((mushaf, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            item: {
              '@type': 'WebPage',
              name: `الجزء ${number} — مصحف ${mushaf.riwayah}`,
              url: readerUrl(mushaf, juzRange(mushaf, number).start),
            },
          })),
        },
      },
      articleSchema({
        canonical,
        title,
        description,
        image: imageForPage(sample, start),
        section: 'القرآن الكريم',
      }),
      faqSchema(juzFaqs, canonical),
      breadcrumb([
        { name: 'الرئيسية', url: `${SITE}/` },
        { name: 'فهرس الأجزاء', url: `${SITE}/juz` },
        { name: `الجزء ${number}`, url: canonical },
      ]),
    ],
  }

  const body = `    <header>
      <span class="eyebrow">فهرس المصحف الشريف — الجزء ${number} من 30</span>
      <h1>الجزء ${number}${name ? ` — ${name}` : ''}</h1>
      <p class="lead">من الصفحة ${start} إلى الصفحة ${end} (${end - start + 1} صفحة) ويشمل ${surahs.length} سورة. اقرأه كاملاً مصوّراً في مصحف المدينة النبوية، أو اختر من 21 إصداراً (روايات وترجمات).</p>
      <p style="margin-top:14px;display:flex;gap:10px;flex-wrap:wrap">
        <a class="btn" href="${readerUrl(sample, start)}">افتح الجزء ${number} في القارئ ←</a>
        <a class="btn btn--ghost" href="${SITE}/juz">فهرس كل الأجزاء</a>
      </p>
    </header>

    <section class="panel">
      <h2>سور الجزء ${number}</h2>
      <ul class="surahs">
        ${surahRows}
      </ul>
    </section>

    <section class="panel">
      <h2>تصفح صفحات الجزء ${number} في الروايات والمصاحف</h2>
      <p class="lead">اضغط على أي صفحة لتفتحها في أصلها المصوّر بالحجم الكامل.</p>
        ${galleries}
    </section>

    <section class="panel">
      <h2>افتح الجزء ${number} حسب المصحف</h2>
      <div class="mushaf-grid">
        ${cards}
      </div>
    </section>

    ${faqSection(`أسئلة شائعة عن الجزء ${number}`, juzFaqs)}

    <nav class="pager" aria-label="التنقل بين الأجزاء">
      ${previous}
      <a href="${SITE}/juz">كل الأجزاء</a>
      ${next}
    </nav>`

  return renderPage({
    title,
    description,
    canonical,
    schema,
    body,
    ogImage: imageForPage(sample, start),
    ogImageAlt: `${imageName(sample, start).label} — صفحة ${start} — ${sample.short}`,
    article: { published: SITE_PUBLISHED, modified: today, author: SITE_AUTHOR, section: 'القرآن الكريم' },
  })
}

/* ---------- صفحات الروايات (6) ---------- */
function riwayahPage(mushaf) {
  const canonical = `${SITE}/riwayah/${mushaf.id}`
  const title = `${editionLabel(mushaf)} — ${pageCount(mushaf)} صفحة مصوّرة | Quran Complex`
  const description = `${editionLabel(mushaf)}: ${pageCount(mushaf)} صفحة مصوّرة بجودة عالية، فهرس كامل للسور والأجزاء، انتقال مباشر إلى أي صفحة، وقراءة دون اتصال.`

  const juzCards = []
  for (let number = 1; number <= 30; number++) {
    const range = juzRange(mushaf, number)
    const thumb = imageForPage(mushaf, range.start)
    juzCards.push(`<a class="juz-card" href="${SITE}${juzPath(number)}">
        <strong>جزء ${number} — ${xml(JUZ_NAMES[String(number)] || '')}</strong>
        <small>الصفحات ${range.start}–${range.end}</small>
        ${thumb ? `<img class="thumb-image" src="${xml(thumb)}" alt="صفحة ${range.start} من جزء ${number} برواية ${xml(mushaf.riwayah)}" loading="lazy" decoding="async" width="80">` : ''}
      </a>`)
  }

  const juzAmmaPage = mushaf.kind === 'translation'
    ? mushaf.index.juz[mushaf.index.juz.length - 1].page
    : 582

  const other = data.filter((item) => item.id !== mushaf.id).map((item) => (
    `<a class="mushaf-card" href="${SITE}/riwayah/${item.id}"><span><strong>${xml(item.short)}</strong><small>فتح فهرس الرواية</small></span><span aria-hidden="true">←</span></a>`
  )).join('\n        ')

  const riwayahFaqs = [
    {
      q: `ما هذا الإصدار: ${editionLabel(mushaf)}؟`,
      a: `هو إصدار مصوّر من مصحف المدينة النبوية بعنوان «${editionLabel(mushaf)}»، يتكون من ${pageCount(mushaf)} صفحة مصوّرة بجودة عالية، مع فهرس كامل للسور والأجزاء.`,
    },
    {
      q: 'كم صفحة في هذا الإصدار؟',
      a: `${pageCount(mushaf)} صفحة مصوّرة. الترجمات لها ترقيمها الخاص لأنها كتب مستقلة، ولا تطابق بالضرورة ترقيم المصحف العربي البالغ 604 صفحات.`,
    },
    {
      q: 'هل يمكن القراءة دون اتصال؟',
      a: 'نعم، بعد فتح الصفحة مرة يمكن حفظها للقراءة دون اتصال، ويمكن تثبيت الموقع كتطبيق على الجوال.',
    },
    {
      q: 'كيف أبدأ من جزء معين؟',
      a: 'استخدم فهرس الأجزاء في هذه الصفحة: ثلاثون جزءاً مع نطاق صفحات كل جزء في هذا الإصدار تحديداً، واضغط أي جزء لتفتح صفحاته في القارئ.',
    },
    ...(mushaf.index.juzApproximate ? [{
      q: 'لماذا أرقام صفحات الأجزاء تقديرية؟',
      a: 'لأن هذه الترجمة لا تحمل ترقيم المصحف العربي. حُسبت بدايات الأجزاء بنسبة موضع بداية الجزء داخل سورته في مصحف المدينة، ثم طُبّقت على صفحات السورة في الترجمة. لذلك تظهر بعلامة ≈. أما أسماء السور وترتيبها وصفحات بدايتها فمأخوذة من إشارات ملف PDF الأصلي وهي المعتمدة.',
    }] : []),
  ]

  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      websiteSchema(),
      {
        '@type': 'CollectionPage',
        '@id': `${canonical}#page`,
        name: `مصحف ${mushaf.riwayah}`,
        description,
        url: canonical,
        inLanguage: 'ar',
        mainEntity: {
          '@type': 'ItemList',
          itemListElement: Array.from({ length: 30 }, (_, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            item: {
              '@type': 'WebPage',
              name: `جزء ${index + 1} — ${mushaf.riwayah}`,
              url: `${SITE}${juzPath(index + 1)}`,
            },
          })),
        },
      },
      faqSchema(riwayahFaqs, canonical),
      breadcrumb([
        { name: 'الرئيسية', url: `${SITE}/` },
        { name: 'الفهرس حسب الرواية', url: `${SITE}/riwayat` },
        { name: mushaf.short, url: canonical },
      ]),
    ],
  }

  const body = `    <header>
      <span class="eyebrow">${mushaf.kind === 'translation' ? 'ترجمات مصحف المدينة النبوية' : 'مصحف المدينة النبوية'} · ${xml(mushaf.short)}</span>
      <h1>${xml(editionLabel(mushaf))}</h1>
      <p class="lead">${pageCount(mushaf)} صفحة مصوّرة في ${xml(editionLabel(mushaf))}، مع فهرس السور والأجزاء، وتصفّح مباشر لكل جزء على حدة.</p>
      ${mushaf.index.juzApproximate ? '<p class="lead">تنبيه: أرقام صفحات الأجزاء في هذه الترجمة تقديرية لأنها لا تحمل ترقيم المصحف العربي. أرقام السور مأخوذة من إشارات ملف المصدر وهي المعتمدة.</p>' : ''}
    </header>

    <section class="panel">
      <h2>ابدأ القراءة</h2>
      <div class="mushaf-grid">
        <a class="mushaf-card" href="${readerUrl(mushaf, 1)}"><span><strong>الفاتحة — الصفحة 1</strong><small>افتح القارئ مباشرة</small></span><span aria-hidden="true">←</span></a>
        <a class="mushaf-card" href="${readerUrl(mushaf, juzAmmaPage)}"><span><strong>جزء عم — الصفحة ${juzAmmaPage}</strong><small>افتح القارئ مباشرة</small></span><span aria-hidden="true">←</span></a>
        <a class="mushaf-card" href="https://archive.qurancomplex.ly/mushaf-pdf/"><span><strong>ملفات مصحف المدينة PDF</strong><small>حمّل النسخة الكاملة من الأرشيف</small></span><span aria-hidden="true">↗</span></a>
      </div>
    </section>

    <section class="panel">
      <h2>فهرس الأجزاء — ${xml(mushaf.short)}</h2>
      <div class="juz-grid">
        ${juzCards.join('\n        ')}
      </div>
    </section>

    <section class="panel">
      <h2>روايات أخرى</h2>
      <div class="mushaf-grid">
        ${other}
      </div>
    </section>

    ${faqSection('أسئلة شائعة عن هذا الإصدار', riwayahFaqs)}`

  return renderPage({
    title,
    description,
    canonical,
    schema,
    body,
    ogImage: imageForPage(mushaf, 1),
    ogImageAlt: `${imageName(mushaf, 1).label} — الصفحة الأولى من ${mushaf.short}`,
  })
}

/* ---------- صفحتا الفهرس ---------- */
function juzHubPage() {
  const sample = data[0]
  const canonical = `${SITE}/juz`
  const title = 'فهرس أجزاء القرآن الكريم — 30 جزءاً للقراءة المصوّرة | Quran Complex'
  const description = 'فهرس أجزاء القرآن الكريم الثلاثين (1-30) مع أسماء الأجزاء ونطاق الصفحات وعدد السور. افتح أي جزء مباشرة في القارئ المصوّر ضمن 21 إصداراً (روايات وترجمات).'
  const cards = Array.from({ length: 30 }, (_, index) => {
    const number = index + 1
    const range = juzRange(data[0], number)
    return `<a class="juz-card" href="${SITE}${juzPath(number)}"><strong>جزء ${number} — ${xml(JUZ_NAMES[String(number)] || '')}</strong><small>ص ${range.start}–${range.end}</small></a>`
  }).join('\n        ')
  const juzPageCounts = Array.from({ length: 30 }, (_, index) => {
    const range = juzRange(data[0], index + 1)
    return range.end - range.start + 1
  })
  const hubFaqs = [
    {
      q: 'كم جزءاً في القرآن الكريم؟',
      a: 'ثلاثون جزءاً. لكل جزء صفحة مستقلة هنا: من الجزء 1 حتى الجزء 30، وجزء عم (30) وجزء تبارك (29) لهما عنوانان مختصران أيضاً.',
    },
    {
      q: 'هل الأجزاء الثلاثون متساوية في عدد الصفحات؟',
      a: `لا. في مصحف المدينة النبوية تتراوح صفحة الجزء الواحد بين ${Math.min(...juzPageCounts)} و${Math.max(...juzPageCounts)} صفحة تقريباً، لأن الأجزاء تُقسَّم بحسب مواضع متفق عليها لا بعدد ثابت من الصفحات.`,
    },
    {
      q: 'كيف أجد جزءاً معيناً بسرعة؟',
      a: 'اختره من الشبكة أعلاه، أو افتح الرابط المباشر /juz-<الرقم> (مثل /juz-17). داخل القارئ يمكنك أيضاً فتح فهرس السور والأجزاء والانتقال للحزب أو الجزء المطلوب.',
    },
    {
      q: 'ما معنى أسماء الأجزاء مثل «عم» أو «اقترب للناس»؟',
      a: 'الاسم هو أول كلمة أو عبارة تبدأ بها آيات الجزء، وهي أسماء متعارف عليها للدلالة لا لفظاً رسمياً من المصحف. أسماء الأجزاء هنا مأخوذة من ملف موحد داخل المشروع.',
    },
    {
      q: 'هل يمكن قراءة الجزء بأي رواية أو ترجمة؟',
      a: 'نعم. صفحات كل جزء تعرض 21 إصداراً: ست روايات وثلاثة مصاحف عربية واثنتا عشرة ترجمة. صفحات الأجزاء في الترجمات تقديرية وتظهر بعلامة ≈.',
    },
  ]
  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      websiteSchema(),
      {
        '@type': 'CollectionPage',
        name: 'فهرس الأجزاء',
        url: canonical,
        inLanguage: 'ar',
        mainEntity: {
          '@type': 'ItemList',
          itemListElement: Array.from({ length: 30 }, (_, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            name: `جزء ${index + 1}`,
            url: `${SITE}${juzPath(index + 1)}`,
          })),
        },
      },
      faqSchema(hubFaqs, canonical),
      breadcrumb([{ name: 'الرئيسية', url: `${SITE}/` }, { name: 'فهرس الأجزاء', url: canonical }]),
    ],
  }
  const body = `    <header>
      <span class="eyebrow">فهرس المصحف الشريف</span>
      <h1>أجزاء القرآن الكريم الثلاثون</h1>
      <p class="lead">يُقسَّم المصحف إلى ثلاثين جزءاً. اختر جزءاً لتتصفحه صفحةً صفحة، أو افتحه مباشرة في القارئ. كل جزء يعرض سوره ونطاق صفحاته في 21 مصحفاً وترجمة.</p>
      <p style="margin-top:14px;display:flex;gap:10px;flex-wrap:wrap;justify-content:center">
        <a class="btn" href="${readerUrl(sample, 1)}">افتح المصحف في القارئ ←</a>
        <a class="btn btn--ghost" href="${SITE}/riwayat">تصفح الروايات</a>
      </p>
    </header>
    <section class="panel">
      <h2>اختر الجزء</h2>
      <div class="juz-grid">
        ${cards}
      </div>
    </section>
    ${faqSection('أسئلة شائعة عن الأجزاء', hubFaqs)}`
  return renderPage({ title, description, canonical, schema, body })
}

function riwayatHubPage() {
  const canonical = `${SITE}/riwayat`
  const title = 'المصاحف والترجمات — 21 إصداراً مصوّراً | Quran Complex'
  const description = 'ست روايات وثلاثة مصاحف عربية واثنتا عشرة ترجمة في قارئ رقمي واحد، مع صور غلاف وفهرس السور والأجزاء وقراءة سريعة على كل الأجهزة.'
  const card = (mushaf) => `<a class="mushaf-card" href="${canonical}/${mushaf.id}">
        <img class="mushaf-card__cover" src="${xml(coverUrl(mushaf))}" alt="" loading="lazy" decoding="async" width="36" height="52">
        <span><strong>${xml(mushaf.short)}</strong><small>${pageCount(mushaf)} صفحة مصوّرة</small></span>
        <span aria-hidden="true">←</span>
      </a>`
  const sections = [
    ['روايات مصحف المدينة الستة', data.filter((item) => item.kind === 'riwayah')],
    ['الإصدارات العربية من pdfquran.com', data.filter((item) => item.kind === 'edition')],
    ['ترجمات القرآن الكريم', data.filter((item) => item.kind === 'translation')],
  ].map(([heading, items]) => `<section class="panel">
      <h2>${heading}</h2>
      <div class="mushaf-grid">
        ${items.map(card).join('\n        ')}
      </div>
    </section>`).join('\n\n    ')
  const kindCount = (kind) => data.filter((item) => item.kind === kind).length
  const riwayatFaqs = [
    {
      q: 'كم إصداراً في الموقع؟',
      a: `${data.length} إصداراً: ${kindCount('riwayah')} روايات من مصحف المدينة النبوية، و${kindCount('edition')} مصاحف عربية، و${kindCount('translation')} ترجمة إلى لغات مختلفة.`,
    },
    {
      q: 'ما الفرق بين الرواية والترجمة؟',
      a: 'الرواية هي صفحات المصحف العربي كما تُقرأ برواية معينة (حفص، قالون، ورش...). المصاحف العربية إصدارات كاملة من pdfquran. أما الترجمة فهي كتاب مستقل بلغة أخرى، لها ترقيم صفحاتها الخاص ولا يطابق ترقيم المصحف العربي.',
    },
    {
      q: 'لماذا تختلف أرقام صفحات الأجزاء في الترجمات؟',
      a: 'لأن ملفات الترجمة لا تحمل ترقيم المصحف العربي. حُسبت بدايات الأجزاء بنسبة موضع بداية الجزء داخل سورته، لذلك تظهر بعلامة ≈ وليست مطابقة مؤكدة. أسماء السور وترتيبها وصفحات بدايتها مأخوذة من إشارات ملف PDF الأصلي.',
    },
  ]
  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      websiteSchema(),
      {
        '@type': 'CollectionPage',
        name: 'المصاحف والترجمات',
        url: canonical,
        inLanguage: 'ar',
        mainEntity: {
          '@type': 'ItemList',
          itemListElement: data.map((mushaf, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            name: mushaf.short,
            url: `${canonical}/${mushaf.id}`,
          })),
        },
      },
      faqSchema(riwayatFaqs, canonical),
      breadcrumb([{ name: 'الرئيسية', url: `${SITE}/` }, { name: 'المصاحف والترجمات', url: canonical }]),
    ],
  }
  const body = `    <header>
      <span class="eyebrow">مجمع القرآن الرقمي · 21 إصداراً</span>
      <h1>المصاحف والترجمات</h1>
      <p class="lead">اختر الرواية أو الإصدار أو الترجمة لتصفح الصفحات المصوّرة، أو ابدأ من فهرس الأجزاء الثلاثين.</p>
      <p class="lead"><a href="https://archive.qurancomplex.ly/mushaf-pdf/">تحميل مصحف المدينة PDF من الأرشيف ↗</a></p>
    </header>
    ${sections}
    ${faqSection('أسئلة شائعة عن الإصدارات', riwayatFaqs)}
    <p class="lead"><a href="${SITE}/juz">انتقل إلى فهرس الأجزاء</a></p>`
  return renderPage({ title, description, canonical, schema, body })
}

/* ---------- كتابة الصفحات ---------- */
for (let number = 1; number <= 30; number++) {
  writeFileSync(join(seoDir, `${juzFile(number)}.html`), juzPage(number), 'utf8')
}
for (const mushaf of data) {
  writeFileSync(join(seoDir, `riwayah-${mushaf.id}.html`), riwayahPage(mushaf), 'utf8')
}
writeFileSync(join(seoDir, 'juz.html'), juzHubPage(), 'utf8')
writeFileSync(join(seoDir, 'riwayat.html'), riwayatHubPage(), 'utf8')

const imageTotal = allImageEntries.reduce((sum, entry) => sum + (entry.match(/<image:image>/g) || []).length, 0)
console.log(`تم توليد: خريطة www بعدد ${mainEntries.length} رابطاً (+3 خرائط صور)، ${data.length} خريطة فرعية بعدد ${totalEditionUrls} رابطاً (كل منها على نطاقها فقط)، ${imageTotal + totalEditionUrls} مدخل صورة، وصفحتي فهرس.`)
