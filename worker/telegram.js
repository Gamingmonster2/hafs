/**
 * بوابة الرسائل: بوت تيليجرام واحد يخدم كل نطاقات المشروع.
 * ثلاث نقاط دخول: ملاحظة سريعة، رسالة باسم و بريد، تعليق على صفحة.
 * التوكن ووجهة الاستلام تُقرأ من أسرار Cloudflare (env)، لا من الكود.
 */

const MAX_JSON = 8 * 1024
const MAX_TEXT = 2000
const MAX_NAME = 120
const MAX_EMAIL = 200
const MAX_EXTRA = 120
const WINDOW_MS = 60_000
const MAX_PER_WINDOW = 5

const ENDPOINTS = new Map([
  ['/api/feedback', 'feedback'],
  ['/api/message', 'message'],
  ['/api/comment', 'comment'],
])

const KIND_LABEL = {
  feedback: 'ملاحظة سريعة',
  message: 'رسالة',
  comment: 'تعليق',
}

const THREAD_VAR = {
  feedback: 'TELEGRAM_FEEDBACK_THREAD_ID',
  message: 'TELEGRAM_MESSAGE_THREAD_ID',
  comment: 'TELEGRAM_COMMENT_THREAD_ID',
}

/** حاجز بسيط ضد الإرسال المتكرر داخل العامل نفسه؛ حماية أقوى تُضاف في Cloudflare WAF */
const recent = new Map()

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}

function clean(value, max) {
  return typeof value === 'string' ? value.trim().slice(0, max) : ''
}

function siteName(url, env) {
  if (typeof env.SITE_NAME === 'string' && env.SITE_NAME.trim()) return env.SITE_NAME.trim().slice(0, MAX_EXTRA)
  return url.hostname.replace(/^www\./, '').toLowerCase()
}

function rateAllowed(request, kind) {
  const ip = request.headers.get('cf-connecting-ip')
    || request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
    || 'unknown'
  const key = `${ip}:${kind}`
  const now = Date.now()
  const hits = (recent.get(key) || []).filter((time) => now - time < WINDOW_MS)
  const allowed = hits.length < MAX_PER_WINDOW
  if (allowed) hits.push(now)
  recent.set(key, hits)

  if (recent.size > 5000) {
    for (const [storedKey, times] of recent) {
      if (!times.some((time) => now - time < WINDOW_MS)) recent.delete(storedKey)
    }
  }
  return allowed
}

function formatMessage({ kind, site: hostSite, data, source }) {
  // البوت واحد لعدة مواقع؛ نعرض الاسم الذي أرسله الموقع، وإلا اسم النطاق.
  const site = clean(data.site, MAX_EXTRA) || hostSite
  const section = clean(data.section, MAX_EXTRA)
  const lines = [
    `📩 ${KIND_LABEL[kind]} — ${site}${section ? ` / ${section}` : ''}`,
    '',
    `الموقع: ${site}`,
  ]
  if (section) lines.push(`القسم: ${section}`)
  lines.push(`النوع: ${KIND_LABEL[kind]}`)

  const name = clean(data.name, MAX_NAME)
  if (name) lines.push(`الاسم: ${name}`)

  const email = clean(data.email, MAX_EMAIL)
  if (email) lines.push(`البريد: ${email}`)

  const edition = clean(data.edition, MAX_EXTRA)
  const page = Number(data.page)
  if (edition) lines.push(`المصحف/الإصدار: ${edition}`)
  if (Number.isFinite(page) && page > 0) lines.push(`الصفحة: ${Math.trunc(page)}`)

  if (kind === 'comment') {
    const reaction = clean(data.reaction, MAX_EXTRA)
    if (reaction) lines.push(`التفاعل: ${reaction}`)
  }

  if (source) lines.push(`الرابط: ${source.slice(0, 300)}`)

  lines.push('', 'النص:', clean(data.text, MAX_TEXT), '', new Date().toISOString())
  return lines.join('\n')
}

async function sendToTelegram(env, kind, text) {
  const token = typeof env.TELEGRAM_BOT_TOKEN === 'string' ? env.TELEGRAM_BOT_TOKEN.trim() : ''
  const rawChat = typeof env.TELEGRAM_CHAT_ID === 'string' ? env.TELEGRAM_CHAT_ID : ''
  const chatIds = rawChat.split(',').map((value) => value.trim()).filter(Boolean)

  if (!token || chatIds.length === 0) return false

  const threadId = env[THREAD_VAR[kind]] || env.TELEGRAM_THREAD_ID
  const endpoint = `https://api.telegram.org/bot${encodeURIComponent(token)}/sendMessage`

  const results = await Promise.allSettled(chatIds.map(async (chatId) => {
    const payload = {
      chat_id: chatId,
      text,
      disable_web_page_preview: true,
    }
    // الـ Topic موجود فقط في السوبرغروب؛ لا نضيفه إلى محادثة خاصة
    if (threadId && /^-100\d+$/.test(chatId) && /^\d+$/.test(String(threadId))) {
      payload.message_thread_id = Number(threadId)
    }

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    })
    if (!response.ok) throw new Error(`telegram ${response.status}`)
  }))

  return results.some((result) => result.status === 'fulfilled')
}

export async function handleTelegramApi(request, env, url) {
  const kind = ENDPOINTS.get(url.pathname)
  if (!kind) return json({ ok: false, error: 'هذه النقطة غير موجودة' }, 404)

  if (request.method !== 'POST') {
    return json({ ok: false, error: 'طريقة الطلب غير مسموحة' }, 405)
  }

  if (!rateAllowed(request, kind)) {
    return json({ ok: false, error: 'أرسلت رسائل كثيرة؛ انتظر قليلاً ثم حاول' }, 429)
  }

  const declaredLength = Number(request.headers.get('content-length') || 0)
  if (declaredLength > MAX_JSON) {
    return json({ ok: false, error: 'الرسالة كبيرة جداً' }, 413)
  }

  let raw
  try {
    raw = await request.text()
  } catch {
    return json({ ok: false, error: 'تعذّر قراءة الطلب' }, 400)
  }
  if (raw.length > MAX_JSON) {
    return json({ ok: false, error: 'الرسالة كبيرة جداً' }, 413)
  }

  let data
  try {
    data = JSON.parse(raw)
  } catch {
    return json({ ok: false, error: 'بيانات الطلب غير صحيحة' }, 400)
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return json({ ok: false, error: 'بيانات الطلب غير صحيحة' }, 400)
  }

  // حقل مخفي يملؤه المُزعجون فقط؛ نردّ بنجاح صامت دون إرسال
  if (clean(data.website, MAX_EXTRA)) return json({ ok: true })

  const text = clean(data.text, MAX_TEXT)
  if (!text) return json({ ok: false, error: 'اكتب نصاً أولاً' }, 400)

  const email = clean(data.email, MAX_EMAIL)
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return json({ ok: false, error: 'عنوان البريد غير صحيح' }, 400)
  }
  if (kind === 'message' && !clean(data.name, MAX_NAME)) {
    return json({ ok: false, error: 'اكتب اسمك أولاً' }, 400)
  }

  const source = request.headers.get('referer') || ''
  const message = formatMessage({
    kind,
    site: siteName(url, env),
    data,
    source,
  })

  let delivered
  try {
    delivered = await sendToTelegram(env, kind, message)
  } catch {
    delivered = false
  }

  if (!delivered) {
    return json({ ok: false, error: 'الإرسال غير مفعّل أو تعذّر الآن؛ حاول لاحقاً' }, 503)
  }

  return json({ ok: true })
}
