export type ContactMode = 'feedback' | 'message' | 'comment'

export interface ContactPayload {
  text: string
  name?: string
  email?: string
  edition?: string
  page?: number
  reaction?: string
  /** اسم الموقع المشترك في البوت (مثل: مجمع القرآن الرقمي) */
  site?: string
  /** القسم داخل الموقع (مثل: قارئ المصاحف) */
  section?: string
}

const ENDPOINTS: Record<ContactMode, string> = {
  feedback: '/api/feedback',
  message: '/api/message',
  comment: '/api/comment',
}

/** يرسل إلى البوت الواحد عبر الـ Worker الذي يخدم كل النطاقات */
export async function sendContact(mode: ContactMode, payload: ContactPayload): Promise<void> {
  const response = await fetch(ENDPOINTS[mode], {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ...payload, website: '' }),
  })

  const body = await response.json().catch(() => ({})) as { ok?: boolean; error?: string }
  if (!response.ok || !body.ok) {
    throw new Error(body.error || 'تعذّر الإرسال الآن، حاول لاحقاً')
  }
}
