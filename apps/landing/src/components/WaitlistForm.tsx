"use client";

import { useId, useState, type FormEvent, type InputHTMLAttributes } from "react";
import { useSearchParams } from "next/navigation";
import { waitlist } from "@/content";
import { waitlistSchema, type WaitlistRole } from "@/lib/waitlist-schema";

type Status = "idle" | "submitting" | "success" | "error";

/** Reads `?role=partner` from the URL (set by the hero's secondary CTA —
 * see src/components/Hero.tsx) to preselect the role radio, so "أنا شركة
 * تنظيف" actually lands the visitor on the right toggle instead of just
 * scrolling to a blank form. */
export function WaitlistForm() {
  const searchParams = useSearchParams();
  const initialRole: WaitlistRole = searchParams.get("role") === "partner" ? "partner" : "host";

  const [status, setStatus] = useState<Status>("idle");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const formId = useId();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const data = Object.fromEntries(new FormData(event.currentTarget));
    const parsed = waitlistSchema.safeParse(data);

    if (!parsed.success) {
      const errors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (typeof key === "string" && !errors[key]) errors[key] = issue.message;
      }
      setFieldErrors(errors);
      setStatus("error");
      return;
    }

    setFieldErrors({});
    setStatus("submitting");

    try {
      const response = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });

      if (!response.ok) throw new Error("request_failed");
      setStatus("success");
    } catch {
      setStatus("error");
    }
  }

  if (status === "success") {
    return (
      <div className="rounded-3xl border border-status-done bg-status-done-soft p-8 text-center">
        <h3 className="font-display text-xl font-bold text-status-done-text">
          {waitlist.success.title}
        </h3>
        <p className="mt-2 text-sm text-status-done-text">{waitlist.success.body}</p>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="grid gap-4 rounded-3xl border border-line bg-surface p-6 sm:p-8"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          formId={formId}
          name="name"
          label={waitlist.form.name.label}
          placeholder={waitlist.form.name.placeholder}
          error={fieldErrors.name}
          autoComplete="name"
        />
        <Field
          formId={formId}
          name="phone"
          label={waitlist.form.phone.label}
          placeholder={waitlist.form.phone.placeholder}
          error={fieldErrors.phone}
          type="tel"
          autoComplete="tel"
          inputMode="tel"
        />
        <Field
          formId={formId}
          name="city"
          label={waitlist.form.city.label}
          placeholder={waitlist.form.city.placeholder}
          error={fieldErrors.city}
          autoComplete="address-level2"
        />
        <Field
          formId={formId}
          name="units"
          label={waitlist.form.units.label}
          placeholder={waitlist.form.units.placeholder}
          error={fieldErrors.units}
          type="number"
          inputMode="numeric"
          min={1}
          max={999}
        />
      </div>

      <fieldset>
        <legend className="mb-2 block text-sm font-medium text-ink">
          {waitlist.form.role.label}
        </legend>
        <div className="flex gap-3">
          <RoleOption
            formId={formId}
            value="host"
            label={waitlist.form.role.host}
            defaultChecked={initialRole === "host"}
          />
          <RoleOption
            formId={formId}
            value="partner"
            label={waitlist.form.role.partner}
            defaultChecked={initialRole === "partner"}
          />
        </div>
        {fieldErrors.role ? (
          <p className="mt-1.5 text-xs text-status-failed">{fieldErrors.role}</p>
        ) : null}
      </fieldset>

      <button
        type="submit"
        disabled={status === "submitting"}
        className="mt-2 flex min-h-touch items-center justify-center rounded-full bg-accent px-6 text-base font-semibold text-accent-ink transition-opacity hover:opacity-90 disabled:opacity-60"
      >
        {status === "submitting" ? waitlist.form.submitting : waitlist.form.submit}
      </button>

      {status === "error" && Object.keys(fieldErrors).length === 0 ? (
        <p role="alert" className="text-sm text-status-failed">
          {waitlist.error.title} — {waitlist.error.body}
        </p>
      ) : null}
    </form>
  );
}

function Field({
  formId,
  name,
  label,
  placeholder,
  error,
  type = "text",
  ...rest
}: {
  formId: string;
  name: string;
  label: string;
  placeholder: string;
  error?: string;
  type?: string;
} & Omit<InputHTMLAttributes<HTMLInputElement>, "id" | "name" | "type" | "placeholder">) {
  const inputId = `${formId}-${name}`;
  return (
    <div>
      <label htmlFor={inputId} className="mb-1.5 block text-sm font-medium text-ink">
        {label}
      </label>
      <input
        id={inputId}
        name={name}
        type={type}
        placeholder={placeholder}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${inputId}-error` : undefined}
        className="min-h-touch w-full rounded-xl border border-line bg-bg px-3.5 text-base text-ink placeholder:text-muted focus-visible:border-accent"
        {...rest}
      />
      {error ? (
        <p id={`${inputId}-error`} className="mt-1.5 text-xs text-status-failed">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function RoleOption({
  formId,
  value,
  label,
  defaultChecked,
}: {
  formId: string;
  value: WaitlistRole;
  label: string;
  defaultChecked: boolean;
}) {
  const inputId = `${formId}-role-${value}`;
  return (
    <label
      htmlFor={inputId}
      className="flex min-h-touch flex-1 cursor-pointer items-center justify-center rounded-xl border border-line px-4 text-sm font-medium text-ink has-[:checked]:border-accent has-[:checked]:bg-accent-soft has-[:checked]:text-accent-text"
    >
      <input
        id={inputId}
        type="radio"
        name="role"
        value={value}
        defaultChecked={defaultChecked}
        className="sr-only"
      />
      {label}
    </label>
  );
}
