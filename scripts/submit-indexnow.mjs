/**
 * إرسال الروابط Canonical إلى IndexNow (يصل تلقائياً إلى Bing وNaver وSeznam وYandex والمشاركين).
 *
 * قواعد البروتوكول المطبَّقة هنا (موثقة في https://www.indexnow.org/faq):
 * - كل نطاق فرعي host مستقل: ملف المفتاح {key}.txt في جذر ذلك النطاق نفسه، وkeyLocation يشير إليه.
 * - لا تُرسل الدفعة إلا بعد التحقق أن ملف المفتاح يُرجع 200 مباشرة (بلا تحويل) وبنفس قيمة المفتاح.
 * - تُقرأ الروابط من ملفات السايت ماب الحيّة على https://<host>/sitemap.xml، ولا تُرسل روابط خارج النطاق.
 * - الحد الأقصى 10,000 رابط لكل طلب POST (هنا دفعات أصغر بكثير لأن كل نطاق أقل من 1,000 رابط).
 *
 * الاستخدام:
 *   node scripts/submit-indexnow.mjs --dry-run
 *   node scripts/submit-indexnow.mjs --host=english.qurancomplex.ly
 *   node scripts/submit-indexnow.mjs                 # جميع النطاقات الـ22 من wrangler.toml
 */
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const workerSource = readFileSync(join(root, 'worker', 'index.js'), 'utf8')
const keyMatch = workerSource.match(/const INDEXNOW_KEY = '([0-9a-zA-Z-]{8,128})'/)
if (!keyMatch) throw new Error('INDEXNOW_KEY not found in worker/index.js')
const KEY = keyMatch[1]

const wranglerToml = readFileSync(join(root, 'wrangler.toml'), 'utf8')
const allHosts = [...wranglerToml.matchAll(/pattern\s*=\s*"([a-z0-9.-]+\.qurancomplex\.ly)\/\*"/g)].map((m) => m[1])
if (!allHosts.includes('www.qurancomplex.ly')) throw new Error('Expected www.qurancomplex.ly route in wrangler.toml')

const args = process.argv.slice(2)
const dryRun = args.includes('--dry-run')
const hostFilter = args
  .filter((a) => a.startsWith('--host='))
  .flatMap((a) => a.slice('--host='.length).split(','))
  .map((h) => h.trim().toLowerCase())
  .filter(Boolean)

const hosts = hostFilter.length ? allHosts.filter((h) => hostFilter.includes(h)) : allHosts
if (!hosts.length) throw new Error(`No matching hosts for --host=${hostFilter.join(',')}`)

const ENDPOINT = 'https://api.indexnow.org/indexnow'
const sleep = (ms) => new Promise((resolvePromise) => setTimeout(resolvePromise, ms))
const extractLoc = (xml) => [...xml.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/g)].map((m) => m[1])

async function collectHostUrls(host) {
  const sitemapUrl = `https://${host}/sitemap.xml`
  const response = await fetch(sitemapUrl, { redirect: 'follow' })
  if (!response.ok) throw new Error(`Sitemap HTTP ${response.status} at ${sitemapUrl}`)
  if (new URL(response.url).host !== host) throw new Error(`Sitemap redirected off host: ${response.url}`)
  const xml = await response.text()

  let urls
  if (xml.includes('<sitemapindex')) {
    const children = extractLoc(xml)
    urls = []
    for (const child of children) {
      if (new URL(child).host !== host) throw new Error(`Cross-host child sitemap in index: ${child}`)
      const childRes = await fetch(child, { redirect: 'follow' })
      if (!childRes.ok) throw new Error(`Child sitemap HTTP ${childRes.status} at ${child}`)
      const childXml = await childRes.text()
      urls.push(...extractLoc(childXml))
    }
  } else {
    urls = extractLoc(xml)
  }

  const unique = new Set()
  for (const url of urls) {
    const parsed = new URL(url)
    if (parsed.host !== host || parsed.protocol !== 'https:') {
      throw new Error(`Refusing off-host or non-HTTPS URL for ${host}: ${url}`)
    }
    unique.add(url)
  }
  return [...unique].sort((a, b) => {
    if (a === `https://${host}/`) return -1
    if (b === `https://${host}/`) return 1
    return a.localeCompare(b, undefined, { numeric: true })
  })
}

async function verifyKeyFile(host) {
  const keyLocation = `https://${host}/${KEY}.txt`
  const response = await fetch(keyLocation, { redirect: 'manual' })
  if (response.status !== 200) return { ok: false, keyLocation, reason: `HTTP ${response.status} (expected direct 200, no redirect)` }
  const body = await response.text()
  if (body.trim() !== KEY) return { ok: false, keyLocation, reason: 'Key file body does not match INDEXNOW_KEY' }
  return { ok: true, keyLocation }
}

const results = []
let failures = 0

for (const host of hosts) {
  console.log(`\n=== ${host} ===`)
  let urlList
  try {
    urlList = await collectHostUrls(host)
  } catch (error) {
    console.error(`  ✘ Could not read live sitemap URLs: ${error.message}`)
    failures++
    results.push({ host, count: 0, status: 'SITEMAP_ERROR' })
    continue
  }

  const keyLocation = `https://${host}/${KEY}.txt`
  console.log(`  URLs: ${urlList.length} | keyLocation: ${keyLocation}`)

  if (dryRun) {
    results.push({ host, count: urlList.length, status: 'DRY_RUN' })
    continue
  }

  const check = await verifyKeyFile(host)
  if (!check.ok) {
    console.error(`  ✘ Key file not verified on host: ${check.reason} — skipped (nothing sent).`)
    failures++
    results.push({ host, count: urlList.length, status: 'KEY_UNVERIFIED' })
    continue
  }

  for (let start = 0; start < urlList.length; start += 5000) {
    const chunk = urlList.slice(start, start + 5000)
    const payload = { host, key: KEY, keyLocation, urlList: chunk }
    try {
      const response = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
        body: JSON.stringify(payload),
      })
      const text = (await response.text()).trim()
      const accepted = response.status === 200 || response.status === 202
      if (!accepted) failures++
      console.log(`  ${accepted ? '✔' : '✘'} POST ${chunk.length} URLs → HTTP ${response.status}${text ? ` ${text.slice(0, 120)}` : ''}`)
      results.push({ host, count: chunk.length, status: response.status })
    } catch (error) {
      failures++
      console.error(`  ✘ Request error: ${error.message}`)
      results.push({ host, count: chunk.length, status: 'NETWORK_ERROR' })
    }
  }

  await sleep(1500)
}

console.log('\nSummary:')
for (const r of results) console.log(`  ${r.host.padEnd(32)} ${String(r.count).padStart(5)} URLs  → ${r.status}`)
if (failures > 0) {
  console.error(`\nFinished with ${failures} failure(s).`)
  process.exitCode = 1
} else {
  console.log('\nAll selected submissions succeeded (HTTP 200 = processed, 202 = accepted pending key verification).')
}
