import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { sendContact } from '../contactApi'
import type { ContactMode } from '../contactApi'

interface ContactDialogProps {
  open: boolean
  initialMode: ContactMode
  onClose: () => void
  edition: string
  pageNumber: number
  onDone: (message: string) => void
  /** اسم الموقع والقسم يُرسلان مع الرسالة لأن بوت تيليجرام مشترك بين عدة مواقع */
  site?: string
  section?: string
}

const TABS: Array<{ id: ContactMode; label: string; hint: string }> = [
  { id: 'feedback', label: 'ملاحظة سريعة', hint: 'اكتب ما لاحظته بدون تسجيل' },
  { id: 'message', label: 'رسالة', hint: 'اسمك وبريدك للرد لاحقاً' },
  { id: 'comment', label: 'تعليق', hint: 'رأيك أو إعجابك بهذه الصفحة' },
]

const REACTIONS = [
  { id: 'إعجاب', label: '👍 إعجاب' },
  { id: 'رأي', label: '💭 رأي' },
  { id: 'سؤال', label: '❓ سؤال' },
]

/** نافذة واحدة تضم ثلاث طرق إرسال: ملاحظة ورسالة وتعليق */
export function ContactDialog({
  open,
  initialMode,
  onClose,
  edition,
  pageNumber,
  onDone,
  site = 'مجمع القرآن الرقمي',
  section = 'قارئ المصاحف',
}: ContactDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [mode, setMode] = useState<ContactMode>(initialMode)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [text, setText] = useState('')
  const [reaction, setReaction] = useState('رأي')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)

  const previewOnly = typeof window !== 'undefined' && window.location.hostname.endsWith('github.io')

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  useEffect(() => {
    if (!open) return
    setMode(initialMode)
    setError('')
    setDone(false)
  }, [open, initialMode])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (sending || !text.trim()) return

    setSending(true)
    setError('')
    setDone(false)
    try {
      await sendContact(mode, {
        text: text.trim(),
        name: mode === 'message' ? name.trim() : undefined,
        email: mode === 'message' ? email.trim() : undefined,
        edition,
        page: pageNumber,
        reaction: mode === 'comment' ? reaction : undefined,
        site,
        section,
      })
      setText('')
      setDone(true)
      onDone('وصلت رسالتك، شكراً لك')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'تعذّر الإرسال، حاول لاحقاً')
    } finally {
      setSending(false)
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="contact-dialog"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === dialogRef.current) onClose()
      }}
    >
      <div className="contact-dialog__inner">
        <div className="contact-dialog__head">
          <h2>تواصل مع صاحب الموقع</h2>
          <button type="button" className="contact-dialog__close" onClick={onClose} aria-label="إغلاق">×</button>
        </div>

        {previewOnly ? (
          <p className="contact-dialog__note">
            هذه نسخة المعاينة الثابتة، لا ترسل منها الرسائل. استخدم صفحة
            <a href="https://github.com/Gamingmonster2/hafs/issues/new" target="_blank" rel="noreferrer"> الإبلاغات </a>
            على GitHub، أو افتح الموقع على نطاق qurancomplex.ly.
          </p>
        ) : (
          <>
            <div className="contact-dialog__tabs" role="tablist" aria-label="نوع الرسالة">
              {TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={mode === tab.id}
                  className={mode === tab.id ? 'contact-tab is-active' : 'contact-tab'}
                  onClick={() => { setMode(tab.id); setError(''); setDone(false) }}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <p className="contact-dialog__note">
              {TABS.find((tab) => tab.id === mode)?.hint}. تصل الرسالة مباشرة إلى هاتف صاحب الموقع بلا تسجيل.
            </p>

            {mode === 'comment' && (
              <p className="contact-dialog__context">التعليق على: {edition} — الصفحة {pageNumber}</p>
            )}

            <form onSubmit={submit}>
              {mode === 'message' && (
                <div className="contact-dialog__row">
                  <label>
                    الاسم
                    <input value={name} onChange={(event) => setName(event.target.value)} maxLength={120} required autoComplete="name" />
                  </label>
                  <label>
                    البريد للرد لاحقاً (اختياري)
                    <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} maxLength={200} autoComplete="email" />
                  </label>
                </div>
              )}

              {mode === 'comment' && (
                <div className="contact-dialog__reactions">
                  {REACTIONS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className={reaction === item.id ? 'reaction is-active' : 'reaction'}
                      aria-pressed={reaction === item.id}
                      onClick={() => setReaction(item.id)}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              )}

              <label className="contact-dialog__field">
                {mode === 'feedback' ? 'ملاحظتك' : mode === 'message' ? 'رسالتك' : 'تعليقك'}
                <textarea
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                  maxLength={2000}
                  rows={4}
                  required
                  placeholder="اكتب هنا…"
                />
              </label>

              <label className="contact-dialog__trap" aria-hidden="true">
                اترك هذا الحقل فارغاً
                <input name="website" value="" tabIndex={-1} autoComplete="off" readOnly />
              </label>

              {error && <p className="contact-dialog__error" role="alert">{error}</p>}
              {done && <p className="contact-dialog__done" role="status">تم الإرسال بنجاح</p>}

              <button type="submit" className="contact-dialog__send" disabled={sending || !text.trim()}>
                {sending ? 'جارٍ الإرسال…' : 'إرسال'}
              </button>
            </form>
          </>
        )}
      </div>
    </dialog>
  )
}
