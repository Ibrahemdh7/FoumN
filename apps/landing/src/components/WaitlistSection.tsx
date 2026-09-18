import { Suspense } from "react";
import { waitlist } from "@/content";
import { SectionHeading } from "./Problem";
import { WaitlistForm } from "./WaitlistForm";

export function WaitlistSection() {
  return (
    <section
      id="waitlist"
      aria-labelledby="waitlist-heading"
      className="border-b border-line bg-surface"
    >
      <div className="mx-auto max-w-xl px-4 py-16 sm:py-20">
        <div className="text-center">
          <SectionHeading
            id="waitlist-heading"
            heading={waitlist.heading}
            subheading={waitlist.subheading}
          />
        </div>

        <div className="mt-8">
          {/* WaitlistForm reads ?role= via useSearchParams (Hero's "أنا
              شركة تنظيف" CTA), which requires a Suspense boundary so the
              rest of this static page isn't forced dynamic by it. */}
          <Suspense fallback={<FormSkeleton />}>
            <WaitlistForm />
          </Suspense>
        </div>
      </div>
    </section>
  );
}

function FormSkeleton() {
  return (
    <div className="grid gap-4 rounded-3xl border border-line bg-surface p-6 sm:p-8" aria-hidden>
      <div className="grid gap-4 sm:grid-cols-2">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="h-touch animate-pulse rounded-xl bg-surface-2" />
        ))}
      </div>
      <div className="h-touch animate-pulse rounded-xl bg-surface-2" />
      <div className="h-touch animate-pulse rounded-full bg-surface-2" />
    </div>
  );
}
