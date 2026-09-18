import { getTranslations } from "next-intl/server";
import { Card, CardBody, CardHeader } from "@foumn/ui";
import { requireRole } from "@/lib/require-role";
import { getHostInvoices } from "@/lib/dev-data";

/** الفواتير — VAT-inclusive invoices, one per billing period (weekly for overage/kits). */
export default async function InvoicesPage() {
  const active = await requireRole("host_owner");
  const t = await getTranslations("host.invoices");

  // TODO(M1): withRole query against `invoices` (+ invoice_lines) for this org.
  const invoices = await getHostInvoices(active.scopeId ?? "dev-org");

  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-xl font-semibold text-ink">{t("title")}</h1>
      <ul className="flex flex-col gap-3">
        {invoices.map((invoice) => (
          <li key={invoice.id}>
            <Card>
              <CardHeader>
                <span className="font-mono text-sm text-ink">{invoice.seq}</span>
                <span className="text-xs font-medium text-accent-text">
                  {t(`status.${invoice.status}`)}
                </span>
              </CardHeader>
              <CardBody className="flex flex-col gap-1 text-sm">
                <span className="text-muted">{invoice.periodLabel}</span>
                <span className="font-mono text-ink">
                  {t("amount", {
                    amount: (invoice.amountHalalas / 100).toFixed(2),
                    vat: (invoice.vatHalalas / 100).toFixed(2),
                  })}
                </span>
              </CardBody>
            </Card>
          </li>
        ))}
      </ul>
    </div>
  );
}
