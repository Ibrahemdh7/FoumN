"use client";

import { useState, type ReactNode } from "react";
import { useForm } from "react-hook-form";
import { useTranslations } from "next-intl";
import { Button } from "@foumn/ui";
import type { DevProperty } from "@/lib/dev-data";
import { propertySettingsSchema, type PropertySettingsInput } from "@/lib/schemas/property";
import { updatePropertySettings } from "@/lib/actions/property-actions";

interface Section {
  titleKey: string;
  children: ReactNode;
}

/**
 * (host)/properties/[id] — the unit settings form: times, type, access
 * mode, linen mode + sets, kit, primary/backup partner (spec: "الوحدات →
 * وحدة → أوقات، دخول، ملاءات، حقيبة، شريك أساسي/خاص").
 */
export function PropertySettingsForm({ property }: { property: DevProperty }) {
  const t = useTranslations("host.propertyDetail");
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");

  const { register, handleSubmit } = useForm<PropertySettingsInput>({
    defaultValues: {
      propertyId: property.id,
      checkoutTime: property.checkoutTime,
      checkinTime: property.checkinTime,
      unitType: property.unitType,
      accessMode: property.accessMode,
      linenMode: property.linenMode,
      linenSetsOnSite: property.linenSetsOnSite,
      kitTier: property.kitTier,
      primaryPartnerId: property.primaryPartnerName,
      backupPartnerId: property.backupPartnerName ?? "",
    },
  });

  async function onSubmit(values: PropertySettingsInput) {
    const parsed = propertySettingsSchema.safeParse(values);
    if (!parsed.success) {
      setStatus("error");
      return;
    }
    setStatus("saving");
    const result = await updatePropertySettings(parsed.data);
    setStatus(result.ok ? "saved" : "error");
  }

  const sections: Section[] = [
    {
      titleKey: "sectionTimes",
      children: (
        <div className="grid grid-cols-2 gap-3">
          <Field label={t("checkoutTime")}>
            <input
              {...register("checkoutTime")}
              type="time"
              dir="ltr"
              className={inputClass}
            />
          </Field>
          <Field label={t("checkinTime")}>
            <input {...register("checkinTime")} type="time" dir="ltr" className={inputClass} />
          </Field>
        </div>
      ),
    },
    {
      titleKey: "sectionAccess",
      children: (
        <Field label={t("accessMode")}>
          <select {...register("accessMode")} className={inputClass}>
            {(["reception", "lockbox", "smart_lock", "handover"] as const).map((mode) => (
              <option key={mode} value={mode}>
                {t(`accessModeOptions.${mode}`)}
              </option>
            ))}
          </select>
        </Field>
      ),
    },
    {
      titleKey: "sectionLinen",
      children: (
        <div className="grid grid-cols-2 gap-3">
          <Field label={t("linenMode")}>
            <select {...register("linenMode")} className={inputClass}>
              {(["host_stock", "partner_laundry", "none"] as const).map((mode) => (
                <option key={mode} value={mode}>
                  {t(`linenModeOptions.${mode}`)}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t("linenSetsOnSite")}>
            <input
              {...register("linenSetsOnSite")}
              type="number"
              min={0}
              max={50}
              dir="ltr"
              className={inputClass}
            />
          </Field>
        </div>
      ),
    },
    {
      titleKey: "sectionKit",
      children: (
        <Field label={t("kitTier")}>
          <select {...register("kitTier")} className={inputClass}>
            {(["none", "basic", "extended"] as const).map((tier) => (
              <option key={tier} value={tier}>
                {t(`kitTierOptions.${tier}`)}
              </option>
            ))}
          </select>
        </Field>
      ),
    },
    {
      titleKey: "sectionPartner",
      children: (
        <div className="grid grid-cols-2 gap-3">
          <Field label={t("primaryPartner")}>
            <input {...register("primaryPartnerId")} className={inputClass} />
          </Field>
          <Field label={t("backupPartner")}>
            <input {...register("backupPartnerId")} className={inputClass} />
          </Field>
        </div>
      ),
    },
  ];

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-6" noValidate>
      {sections.map((section) => (
        <section key={section.titleKey} className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold text-ink">{t(section.titleKey)}</h2>
          {section.children}
        </section>
      ))}

      <Button type="submit" size="lg" disabled={status === "saving"}>
        {status === "saving" ? t("saving") : t("save")}
      </Button>
      {status === "saved" ? (
        <p role="status" className="text-sm text-status-done-text">
          {t("saved")}
        </p>
      ) : null}
      {status === "error" ? (
        <p role="alert" className="text-sm text-status-failed-text">
          {t("error")}
        </p>
      ) : null}
    </form>
  );
}

const inputClass =
  "min-h-touch rounded-sm border border-line bg-surface px-3 text-start text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent";

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5 text-start">
      <span className="text-xs font-medium text-muted">{label}</span>
      {children}
    </label>
  );
}
