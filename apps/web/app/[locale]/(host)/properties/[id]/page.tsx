import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { requireRole } from "@/lib/require-role";
import { getHostProperty } from "@/lib/dev-data";
import { PropertySettingsForm } from "@/components/host/PropertySettingsForm";

export default async function PropertyDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireRole("host_owner");
  const { id } = await params;
  const t = await getTranslations("host.propertyDetail");

  // TODO(M1): withRole query against `properties` by id + org scope.
  const property = await getHostProperty(id);
  if (!property) notFound();

  return (
    <div className="flex flex-col gap-4">
      <header>
        <h1 className="font-display text-xl font-semibold text-ink">
          {t("title", { label: property.label })}
        </h1>
        <p className="text-sm text-muted">{property.district}</p>
      </header>
      <PropertySettingsForm property={property} />
    </div>
  );
}
