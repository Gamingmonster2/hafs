# الحفظ طويل الأمد

الهدف: يبقى المشروع قابلاً للعثور عليه وإعادة بنائه حتى لو اختفى النطاق أو الحساب أو الخدمة المستضيفة.

## القاعدة: لا تعتمد على مكان واحد
النسخة الموجودة على GitHub Pages مهمة، لكنها **واحدة** وتعتمد على حساب GitHub + إعدادات Pages + نطاق `qurancomplex.ly`. ضع نسخاً مستقلة:

| النسخة | الحالة | الرابط |
|---|---|---|
| GitHub — `Gamingmonster2/hafs` | المصدر الرئيسي | `https://github.com/Gamingmonster2/hafs` |
| GitHub Pages (المعاينة) | واجهة بديلة مستقلة عن النطاق | `https://gamingmonster2.github.io/hafs/` |
| Zenodo (DOI) | ⬜ مطلوب: فعّل التكامل ثم أنشئ Release | يُضاف بعد الإنشاء |
| Software Heritage (SWHID) | ⬜ مطلوب: أضف عنوان المستودع | يُضاف بعد التسجيل |
| Internet Archive — Wayback | ⬜ مطلوب: اطلب حفظ عناوين محددة | `https://web.archive.org/` |
| Internet Archive — item أرشيفية | ⬜ مطلوب: ارفع حزمة المصدر | يُضاف بعد الرفع |
| مرآة Codeberg / GitLab | ⬜ مطلوب: انسخ المستودع | يُضاف بعد الإنشاء |

عدّل هذا الجدول أنت أو أي مطور عند كل إنجاز، واكتب الرابط الفعلي مكان ⬜.

## ما يُحفظ في الحزمة
نعم: `LICENSE`, `ASSETS-LICENSE.md`, `CITATION.cff`, `README.md`, `ARCHIVING.md`, `CONTACT.md`, `src/`, `scripts/`, `worker/`, `public/llms.txt`, `public/ai/*.json`, `public/sitemap*.xml`, `public/robots.txt`, ملفات الإعداد (`package.json`, `package-lock.json`, `vite.config.ts`, `tsconfig.json`, `wrangler.toml`).

لا: `.git/`, `node_modules/`, `dist/` (يُعاد توليده بالبناء، ويحتوي ~1 جيجابايت صور).

## إنشاء الحزمة والتحقق منها
بعد إنشاء علامة إصدار (يفضل `v2.0`):

```bash
git clone https://github.com/Gamingmonster2/hafs.git hafs-archive
cd hafs-archive
git archive --format=tar.gz --prefix=hafs-v2/ -o hafs-v2-source.tar.gz v2.0
sha256sum hafs-v2-source.tar.gz        # Linux
certutil -hashfile hafs-v2-source.tar.gz SHA256   # Windows
```

احفظ ناتج الـ hash داخل `SHA256SUMS` بجانب الحزمة، واكتب الرابط في الجدول أعلاه.

## إعادة البناء من الحزمة
```bash
tar -xzf hafs-v2-source.tar.gz
cd hafs-v2
npm ci
npm run build          # يولّد dist/ و public/ai/* و public/sitemap*.xml
```
الصور إما تُجلب من روابط `src/data/<id>-pages.json`، أو تُستخرج من ملفات PDF الأصلية بالسكربتات في `scripts/`. راجع `ASSETS-LICENSE.md` قبل إعادة نشرها.

## عناوين يُنصح بحفظها في Wayback
- `https://qurancomplex.ly/`
- `https://qurancomplex.ly/riwayat`
- `https://qurancomplex.ly/llms.txt`
- `https://hafs.qurancomplex.ly/page/441`
- `https://qaloon.qurancomplex.ly/`

## صيانة دورية (مرة كل 6 أشهر)
1. تأكد أن رابط الـ DOI ما زال يفتح وأن رابط المرآة يعمل.
2. أعد حفظ أحدث عناوين في Wayback.
3. حدّث `CONTACT.md` إذا تغيّر البريد أو جهة التسليم.
4. تحقق من تجديد النطاق `qurancomplex.ly` قبل انتهائه بثلاثة أشهر على الأقل.

## عند الغياب
اترك تعليمات `CONTACT.md` مع هذا الملف مرفقة بالحزمة، واجعل جهة التسليم تعرف ثلاثة أشياء: (1) الكود مرخّص MIT، (2) الصور ليست للبيع، (3) الـ DOI هو المرجع الثابت.
