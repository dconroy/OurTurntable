import Link from "next/link";
import { ManualAddForm } from "@/features/add/ManualAddForm";
import { features } from "@/core/features";
import { CatalogSearch } from "@/features/add/CatalogSearch";
import { BarcodeShop } from "@/features/add/BarcodeShop";

export default async function AddPage({
  params,
}: {
  params: Promise<{ hid: string }>;
}) {
  const { hid } = await params;
  return (
    <main className="mx-auto max-w-5xl space-y-8">
      <h1 className="font-display text-5xl tracking-tight md:text-6xl">Add a record</h1>
      {features.capture() ? (
        <div className="flex flex-wrap gap-3 border-b border-divider pb-6">
          <Link
            className="inline-flex min-h-11 items-center rounded-full bg-rust px-5 text-base font-medium text-on-rust"
            href={`/h/${hid}/capture`}
          >
            Scan covers
          </Link>
          <Link
            className="inline-flex min-h-11 items-center rounded-full border border-divider bg-surface px-5 text-base"
            href={`/h/${hid}/add#barcode`}
          >
            Scan barcode
          </Link>
        </div>
      ) : null}
      <div className="grid gap-10 md:grid-cols-2 md:gap-16">
        <div className="min-w-0 space-y-8">
          {features.catalog() ? <CatalogSearch householdId={hid} /> : null}
          {features.barcode() ? <BarcodeShop householdId={hid} /> : null}
        </div>
        <section className="min-w-0">
          <h2 className="font-display text-2xl">Enter manually</h2>
          <div className="mt-4">
            <ManualAddForm householdId={hid} />
          </div>
        </section>
      </div>
    </main>
  );
}
