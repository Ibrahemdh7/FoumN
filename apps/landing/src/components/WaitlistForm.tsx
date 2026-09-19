"use client";

import { useId, useState, type FormEvent, type InputHTMLAttributes } from "react";
import { useSearchParams } from "next/navigation";
import { cn } from "@foumn/ui";
import { waitlist } from "@/content";
import type { IconName } from "@/content/icons";
import { waitlistSchema, type WaitlistRole } from "@/lib/waitlist-schema";
import { IconTile, InlineIcon } from "./ui/IconTile";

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
      <div
        role="status"
        className="flex flex-col items-center rounded-2xl border border-status-done bg-status-done-soft p-8 text-center"
      >
        <span className="flex size-16 items-center justify-center rounded-full bg-surface text-status-done shadow-md">
          <InlineIcon icon={waitlist.success.icon} size={40} />
        </span>
        <h3 className="mt-4 font-display text-xl font-bold text-status-done-text">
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
      className="grid gap-4 rounded-2xl border border-line bg-bg p-6 shadow-md sm:p-8"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          formId={formId}
          name="name"
          icon={waitlist.form.name.icon}
          label={waitlist.form.name.label}
          placeholder={waitlist.form.name.placeholder}
          error={fieldErrors.name}
          autoComplete="name"
        />
        <Field
          formId={formId}
          name="phone"
          icon={waitlist.form.phone.icon}
          label={waitlist.form.phone.label}
          placeholder={waitlist.form.phone.placeholder}
          error={fieldErrors.phone}
          type="tel"
          autoComplete="tel"
          inputMode="tel"
          dir="ltr"
          className="text-start"
        />
        <Field
          formId={formId}
          name="city"
          icon={waitlist.form.city.icon}
          label={waitlist.form.city.label}
          placeholder={waitlist.form.city.placeholder}
          error={fieldErrors.city}
          autoComplete="address-level2"
        />
        <Field
          formId={formId}
          name="units"
          icon={waitlist.form.units.icon}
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
        <div className="grid grid-cols-2 gap-3">
          <RoleOption
            formId={formId}
            value="host"
            icon={waitlist.form.role.host.icon}
            label={waitlist.form.role.host.label}
            defaultChecked={initialRole === "host"}
          />
          <RoleOption
            formId={formId}
            value="partner"
            icon={waitlist.form.role.partner.icon}
            label={waitlist.form.role.partner.label}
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
        className="mt-2 inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-accent px-6 text-base font-semibold text-accent-ink shadow-md transition-[background-color,box-shadow] hover:bg-accent-text hover:shadow-lg disabled:opacity-60"
      >
        {status === "submitting" ? waitlist.form.submitting : waitlist.form.submit}
        <InlineIcon icon={waitlist.form.submitIcon} size={18} />
      </button>

      <p className="flex items-center justify-center gap-1.5 text-xs text-muted">
        <InlineIcon icon="Lock" size={14} />
        {waitlist.form.privacyNote}
      </p>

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
  icon,
  label,
  placeholder,
  error,
  type = "text",
  className,
  ...rest
}: {
  formId: string;
  name: string;
  icon: IconName;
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
      <div className="relative">
        <span className="pointer-events-none absolute inset-y-0 start-3.5 flex items-center text-muted">
          <InlineIcon icon={icon} size={18} />
        </span>
        <input
          id={inputId}
          name={name}
          type={type}
          placeholder={placeholder}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${inputId}-error` : undefined}
          className={cn(
            "min-h-12 w-full rounded-xl border border-line bg-surface pe-3.5 ps-11 text-base text-ink shadow-sm transition-[border-color,box-shadow] placeholder:text-muted/70 focus-visible:border-accent focus-visible:shadow-md",
            error && "border-status-failed",
            className,
          )}
          {...rest}
        />
      </div>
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
  icon,
  label,
  defaultChecked,
}: {
  formId: string;
  value: WaitlistRole;
  icon: IconName;
  label: string;
  defaultChecked: boolean;
}) {
  const inputId = `${formId}-role-${value}`;
  return (
    <label
      htmlFor={inputId}
      className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-line bg-surface pe-3 ps-2 text-sm font-medium text-ink shadow-sm transition-colors has-[:checked]:border-accent has-[:checked]:bg-accent-soft has-[:checked]:text-accent-text has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent"
    >
      <input
        id={inputId}
        type="radio"
        name="role"
        value={value}
        defaultChecked={defaultChecked}
        className="sr-only"
      />
      <IconTile icon={icon} size="sm" />
      {label}
    </label>
  );
}
