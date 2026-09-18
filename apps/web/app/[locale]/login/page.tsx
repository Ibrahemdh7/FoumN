"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button, Card, CardBody, CardHeader } from "@foumn/ui";
import { useRouter } from "@/i18n/navigation";
import { authClient } from "@/lib/auth-client";

/** Saudi mobile numbers, E.164 — "+9665XXXXXXXX". Other GCC numbers can be added post-MVP (single market: Al Madinah). */
const phoneSchema = z.object({
  phone: z
    .string()
    .regex(/^\+9665\d{8}$/, "phoneInvalid"),
});

const otpSchema = z.object({
  code: z.string().length(6, "otpInvalid").regex(/^\d{6}$/, "otpInvalid"),
});

type Step = "phone" | "otp";

/**
 * OTP login — the only sign-in path in FoumN (spec U1: "رقم الجوال OTP من
 * بوابة محلية، بلا كلمة مرور ولا بريد إلزامي"). On success, navigates to
 * "/" and lets src/middleware.ts's role guard route the visitor to their
 * actual home (host/partner/worker/ops) — this page never guesses the role.
 */
export default function LoginPage() {
  const t = useTranslations("auth.login");
  const router = useRouter();
  const [step, setStep] = useState<Step>("phone");
  const [phone, setPhone] = useState("");
  const [serverError, setServerError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const phoneForm = useForm<z.infer<typeof phoneSchema>>({
    defaultValues: { phone: "+966" },
  });

  const otpForm = useForm<z.infer<typeof otpSchema>>({
    defaultValues: { code: "" },
  });

  // Manual zod validation (not @hookform/resolvers — not in CONTRACT.md's
  // pinned stack, so this stays dependency-light rather than adding an
  // unpinned package for one form).
  async function onSendOtp(values: z.infer<typeof phoneSchema>) {
    const parsed = phoneSchema.safeParse(values);
    if (!parsed.success) {
      phoneForm.setError("phone", { message: "phoneInvalid" });
      return;
    }
    setServerError(null);
    setPending(true);
    try {
      const { error } = await authClient.phoneNumber.sendOtp({
        phoneNumber: parsed.data.phone,
      });
      if (error) {
        setServerError(t("errorGeneric"));
        return;
      }
      setPhone(parsed.data.phone);
      setStep("otp");
    } finally {
      setPending(false);
    }
  }

  async function onVerifyOtp(values: z.infer<typeof otpSchema>) {
    const parsed = otpSchema.safeParse(values);
    if (!parsed.success) {
      otpForm.setError("code", { message: "otpInvalid" });
      return;
    }
    setServerError(null);
    setPending(true);
    try {
      const { error } = await authClient.phoneNumber.verify({
        phoneNumber: phone,
        code: parsed.data.code,
      });
      if (error) {
        setServerError(t("errorGeneric"));
        return;
      }
      router.push("/");
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-bg px-4 py-10">
      <Card className="w-full max-w-sm">
        <CardHeader className="flex-col items-start gap-1 border-b-0 pb-0">
          <h1 className="font-display text-lg font-semibold text-ink">{t("title")}</h1>
          <p className="text-sm text-muted">{t("subtitle")}</p>
        </CardHeader>
        <CardBody className="flex flex-col gap-4">
          {step === "phone" ? (
            <form
              className="flex flex-col gap-4"
              onSubmit={phoneForm.handleSubmit(onSendOtp)}
              noValidate
            >
              <label className="flex flex-col gap-1.5 text-start">
                <span className="text-sm font-medium text-ink">{t("phoneLabel")}</span>
                <input
                  {...phoneForm.register("phone")}
                  type="tel"
                  dir="ltr"
                  autoComplete="tel"
                  placeholder={t("phonePlaceholder")}
                  className="min-h-touch rounded-md border border-line bg-surface px-3 text-start text-base text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                />
                {phoneForm.formState.errors.phone ? (
                  <span className="text-xs text-status-failed-text">{t("phoneInvalid")}</span>
                ) : null}
              </label>
              <Button type="submit" size="lg" disabled={pending}>
                {pending ? t("sending") : t("sendOtp")}
              </Button>
            </form>
          ) : (
            <form
              className="flex flex-col gap-4"
              onSubmit={otpForm.handleSubmit(onVerifyOtp)}
              noValidate
            >
              <p className="text-sm text-muted">{t("otpSentTo", { phone })}</p>
              <label className="flex flex-col gap-1.5 text-start">
                <span className="text-sm font-medium text-ink">{t("otpLabel")}</span>
                <input
                  {...otpForm.register("code")}
                  type="text"
                  inputMode="numeric"
                  dir="ltr"
                  maxLength={6}
                  autoComplete="one-time-code"
                  placeholder={t("otpPlaceholder")}
                  className="min-h-touch rounded-md border border-line bg-surface px-3 text-center text-lg tracking-[0.5em] text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                />
                {otpForm.formState.errors.code ? (
                  <span className="text-xs text-status-failed-text">{t("otpInvalid")}</span>
                ) : null}
              </label>
              <Button type="submit" size="lg" disabled={pending}>
                {pending ? t("verifying") : t("verify")}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={pending}
                onClick={() => setStep("phone")}
              >
                {t("changeNumber")}
              </Button>
            </form>
          )}
          {serverError ? (
            <p role="alert" className="text-sm text-status-failed-text">
              {serverError}
            </p>
          ) : null}
        </CardBody>
      </Card>
    </main>
  );
}
