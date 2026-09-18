#!/usr/bin/env node
/**
 * يولّد أسرار حزمة Supabase المستضافة ذاتياً:
 * JWT_SECRET و ANON_KEY و SERVICE_ROLE_KEY و POSTGRES_PASSWORD
 * و SEND_SMS_HOOK_SECRET.
 *
 * ANON_KEY و SERVICE_ROLE_KEY ليسا مفتاحين عشوائيين — هما رمزا JWT
 * موقّعان بـ JWT_SECRET بحمولة { role, iss: "supabase", iat, exp }.
 * لذلك لا يمكن توليدهما بمعزل عن السر.
 *
 * التشغيل:  node scripts/generate-keys.mjs
 */
import { createHmac, randomBytes } from "node:crypto";

const b64url = (input) =>
  Buffer.from(input).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

function signJwt(payload, secret) {
  const header = b64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const body = b64url(JSON.stringify(payload));
  const signature = createHmac("sha256", secret)
    .update(`${header}.${body}`)
    .digest("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  return `${header}.${body}.${signature}`;
}

const jwtSecret = randomBytes(32).toString("base64url"); // ~43 محرفاً
const issuedAt = Math.floor(Date.now() / 1000);
const expiresAt = issuedAt + 60 * 60 * 24 * 365 * 10; // 10 سنوات، كما في الحزمة الرسمية

const anonKey = signJwt({ role: "anon", iss: "supabase", iat: issuedAt, exp: expiresAt }, jwtSecret);
const serviceKey = signJwt(
  { role: "service_role", iss: "supabase", iat: issuedAt, exp: expiresAt },
  jwtSecret,
);

console.log(`# ولّدها generate-keys.mjs — انسخها إلى .env
JWT_SECRET="${jwtSecret}"
ANON_KEY="${anonKey}"
SERVICE_ROLE_KEY="${serviceKey}"
POSTGRES_PASSWORD="${randomBytes(24).toString("base64url")}"
SEND_SMS_HOOK_SECRET="v1,whsec_${randomBytes(32).toString("base64")}"

# ⚠️ SERVICE_ROLE_KEY يتجاوز RLS كاملاً — خادمي فقط، لا يصل المتصفح أبداً.`);
