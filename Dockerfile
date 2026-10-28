# syntax=docker/dockerfile:1
# FoumN — صورة إنتاج @foumn/landing (الصفحة التسويقية)
#
# لماذا هذا الملف في الجذر لا في apps/landing:
#   `cranl apps create` يقبل خمسة حقول فقط (--repo --name --branch
#   --build-type --region) ولا خيار «مجلد جذر» للمونوريبو، فكرانل تبني من
#   جذر المستودع و تقرأ Dockerfile الجذر. بناء @foumn/web بقي في
#   Dockerfile.web إلى أن يُنشر (راجع infra/cranl/CONSTRAINTS.md).
#
# قيود كرانل المطبَّقة هنا: PORT محقون = 3000 (لا 80 — صُحّح 2026-09-20، راجع CONSTRAINTS.md قيد 4) · لا أقراص دائمة ·
# 4 غيغابايت لكل تطبيق · البناء من Dockerfile لا Compose.

ARG NODE_VERSION=22

# ---- deps: تثبيت تبعيات مساحة العمل كاملةً من قفل npm -----------------------
FROM node:${NODE_VERSION}-alpine AS deps
WORKDIR /app

# npm ci يتحقق من تطابق القفل مع كل مساحات العمل المُعلنة في
# package.json ("apps/*", "packages/*")، فكلها تُنسخ قبل التثبيت.
COPY package.json package-lock.json ./
COPY apps/landing/package.json   apps/landing/package.json
COPY apps/web/package.json       apps/web/package.json
COPY packages/core/package.json  packages/core/package.json
COPY packages/db/package.json    packages/db/package.json
COPY packages/ui/package.json    packages/ui/package.json
COPY packages/i18n/package.json  packages/i18n/package.json
COPY packages/config/package.json packages/config/package.json
RUN npm ci --no-audit --no-fund

# ---- builder: بناء الهبوط وحده -------------------------------------------
FROM node:${NODE_VERSION}-alpine AS builder
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

COPY --from=deps /app/node_modules ./node_modules
COPY . .

# next.config.ts يضبط output:"standalone" و transpilePackages:["@foumn/ui"]
# لأن @foumn/ui مصدرية بلا خطوة بناء.
RUN npm run build --workspace=@foumn/landing

# ---- runner: صورة تشغيل صغيرة بمستخدم غير جذر ------------------------------
FROM node:${NODE_VERSION}-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV TZ=Asia/Riyadh
ENV NEXT_TELEMETRY_DISABLED=1
# كرانل تحقن PORT=3000 لكل تطبيق (تحقّقت من ثلاثة تطبيقات عاملة على الحساب:
# aimdigital-landing و sanad-landing و landing-ksa — كلها PORT=3000). ادّعاء
# infra/cranl/CONSTRAINTS.md أن المنفذ 80 محجوز ومحقون **غير صحيح** وقد صُحّح.
# القيمة المحقونة وقت التشغيل تتقدّم على ENV هنا على أي حال؛ نطابقها للوضوح.
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

RUN addgroup --system --gid 1001 nodejs \
  && adduser --system --uid 1001 nextjs

# مخرجات standalone في مونوريبو تحمل مسار مساحة العمل داخلها:
#   .next/standalone/apps/landing/server.js  +  .next/standalone/node_modules
COPY --from=builder --chown=nextjs:nodejs /app/apps/landing/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/apps/landing/.next/static ./apps/landing/.next/static
# لا يوجد apps/landing/public في هذا التطبيق — لا سطر COPY له (نتيجة dock-04).

USER nextjs
EXPOSE 3000

CMD ["node", "apps/landing/server.js"]
