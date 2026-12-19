import Link from "next/link";
import { ManualAddForm } from "@/features/add/ManualAddForm";
import { features } from "@/core/features";
import { CatalogSearch } from "@/features/add/CatalogSearch";
import { BarcodeShop } from "@/features/add/BarcodeShop";

export default async function AddPage({ params }: { params: Promise<{ hid: string }> }) {
  const { hid } = await params;
  return (
    <div className="space-y-8">
      <h1 className="font-display text-3xl">Add a record</h1>
      {features.capture() ? (
        <div className="flex flex-col gap-2">
          <Link className="min-h-11 underline" href={`/h/${hid}/capture`}>
            Scan covers
          </Link>
          <Link className="min-h-11 underline" href={`/h/${hid}/add#barcode`}>
            Scan barcode
          </Link>
        </div>
      ) : null}
      {features.catalog() ? <CatalogSearch householdId={hid} /> : null}
      {features.barcode() ? <BarcodeShop householdId={hid} /> : null}
      <section>
        <h2 className="font-display text-2xl">Search or enter manually</h2>
        <div className="mt-4">
          <ManualAddForm householdId={hid} />
        </div>
      </section>
    </div>
  );
}
