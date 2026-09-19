# تثبيت فوم ان على ويندوز

دليل من الصفر إلى `npm run dev` يعمل. المسار المستهدف في هذا الدليل:

```
F:\IPA Deveoloper\FoumN App
```

> **انتبه للمسافات في المسار.** `IPA Deveoloper` و`FoumN App` فيهما مسافة، فكل
> أمر يذكر المسار **يجب** أن يضعه بين علامتي اقتباس. حذف الاقتباس يجعل ويندوز
> يقرأ `F:\IPA` وحدها ويفشل الأمر برسالة مربكة.

---

## 1. المتطلبات

| الأداة | الإصدار | التحقق | التثبيت |
|---|---|---|---|
| Git | أي حديث | `git --version` | [git-scm.com](https://git-scm.com/download/win) أو `winget install Git.Git` |
| Node.js | **22 أو أحدث** | `node -v` | [nodejs.org](https://nodejs.org) أو `winget install OpenJS.NodeJS.LTS` |
| npm | **10 أو أحدث** | `npm -v` | يأتي مع Node — لا تثبيت منفصل |

npm يأتي مع Node، فلا شيء إضافي تُثبّته. المشروع يستخدم **npm workspaces**
(‏`"workspaces"` في `package.json` الجذر) — لا pnpm ولا yarn.

**اختياري (لقاعدة بيانات محلية):** [Docker Desktop](https://www.docker.com/products/docker-desktop/)
أو [Supabase CLI](https://supabase.com/docs/guides/cli). تستطيع تشغيل الواجهات
وصفحة الهبوط بدونهما — الشاشات تقرأ من بيانات تجريبية مؤقتة
(`apps/web/src/lib/dev-data.ts`).

---

## 2. التثبيت — الصقه كاملاً في PowerShell

```powershell
# أنشئ المجلد الأب إن لم يكن موجوداً
New-Item -ItemType Directory -Force -Path "F:\IPA Deveoloper" | Out-Null

# استنسخ الفرع مباشرةً في المجلد المطلوب
git clone -b claude/foumn-monorepo-setup-4uurcu `
  https://github.com/Ibrahemdh7/FoumN.git `
  "F:\IPA Deveoloper\FoumN App"

cd "F:\IPA Deveoloper\FoumN App"

# ثبّت الاعتماديات (يستغرق دقيقة أو دقيقتين أول مرة)
npm install

# جهّز ملف البيئة
Copy-Item .env.example .env
```

إن كان `F:` غير موجود عندك، بدّل المسار في الأمرين الأولين فقط — بقية الدليل
لا تتغيّر.

---

## 3. تحقّق أن التثبيت سليم

```powershell
npm run typecheck    # يجب أن تمر 7 حزم
npm run test         # يجب أن يمر 221 اختباراً
```

هذان لا يحتاجان قاعدة بيانات ولا إنترنت بعد التثبيت. إن مرّا، فالمستودع سليم
عندك تماماً.

```powershell
npm run lint         # يجب أن تمر 7 حزم
npm run build        # يجب أن ينجح التطبيقان
```

---

## 4. التشغيل

```powershell
npm run dev
```

| التطبيق | الرابط | ماذا فيه |
|---|---|---|
| **صفحة الهبوط** | http://localhost:3001 | 11 قسماً، عربية RTL — جاهزة للعرض |
| **تطبيق المنتج** | http://localhost:3000 | الأدوار الأربعة: مضيف · شريك · عامل · عمليات |

مسارات التطبيق: `/` للمضيف · `/partner` للشريك · `/w` للعامل · `/ops` للعمليات.

لتشغيل واحد فقط:

```powershell
npm run dev --workspace=@foumn/landing    # صفحة الهبوط وحدها
npm run dev --workspace=@foumn/web        # تطبيق المنتج وحده
```

---

## 5. قاعدة البيانات محلياً (اختياري)

لا تحتاجها لرؤية الواجهات. تحتاجها عند بدء ربط الشاشات ببيانات حقيقية.

```powershell
# يتطلب Docker Desktop قيد التشغيل
npm run db:up

# طبّق المخطط والسياسات والدوال (11 ملف SQL بالترتيب)
npm run sql --workspace=@foumn/db

# بيانات بذر عربية واقعية: 4 وحدات، شريكان، 10 مهام تغطي كل الحالات
npm run db:seed
```

راجع [`supabase/README.md`](../supabase/README.md) و
[`infra/cranl/CONSTRAINTS.md`](../infra/cranl/CONSTRAINTS.md) قبل أي نشر.

---

## 6. مشاكل ويندوز الشائعة

| العَرَض | السبب | الحل |
|---|---|---|
| `fatal: could not create work tree dir` | مسافة في المسار بلا اقتباس | ضع المسار بين `"..."` |
| `npm : File ... cannot be loaded because running scripts is disabled` | سياسة التنفيذ في PowerShell | `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` |
| `Filename too long` | حدّ 260 محرفاً في ويندوز | `git config --global core.longpaths true` ثم أعد الاستنساخ |
| نهايات أسطر تتغيّر في كل ملف | تحويل CRLF تلقائي | `git config --global core.autocrlf input` |
| `EPERM` أثناء `npm install` | مضاد الفيروسات يقفل `node_modules` | استثنِ مجلد المشروع من الفحص اللحظي |
| الخطوط العربية لا تظهر | لا شيء — تُحمّل من Google Fonts | تأكّد من الاتصال عند أول تشغيل |

---

## 7. من أين تبدأ القراءة

| الملف | لماذا |
|---|---|
| [`LANDING.md`](../LANDING.md) | تعريف بالمشروع + شرح صفحة الهبوط كاملاً |
| [`CLAUDE.md`](../CLAUDE.md) | القواعد غير القابلة للتفاوض والمفردات المعتمدة |
| [`DESIGN.md`](../DESIGN.md) | نظام التصميم والشخصيات الأربع |
| [`PROGRESS.md`](../PROGRESS.md) | الحالة الحقيقية والعوائق المفتوحة |
| [`LESSONS.md`](../LESSONS.md) | الدروس المستفادة وقرارات عُدِّلت |

---

## 8. التحديث لاحقاً

```powershell
cd "F:\IPA Deveoloper\FoumN App"
git pull origin claude/foumn-monorepo-setup-4uurcu
npm install
```

`npm install` بعد كل `pull` — الاعتماديات قد تتغيّر.
