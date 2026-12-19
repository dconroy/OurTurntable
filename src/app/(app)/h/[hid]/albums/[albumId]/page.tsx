import { Suspense } from "react";
import { AlbumDetail } from "@/features/album/AlbumDetail";

export default async function AlbumPage({
  params,
}: {
  params: Promise<{ hid: string; albumId: string }>;
}) {
  const { hid, albumId } = await params;
  return (
    <Suspense>
      <AlbumDetail householdId={hid} albumId={albumId} />
    </Suspense>
  );
}
