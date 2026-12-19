"use client";

import { Dialog } from "@base-ui/react/dialog";

export function AppDialog({
  open,
  title,
  children,
  onClose,
}: {
  open: boolean;
  title: string;
  children: React.ReactNode;
  onClose: () => void;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-40 bg-ink/40" />
        <Dialog.Popup className="fixed inset-x-4 bottom-4 z-50 mx-auto max-w-lg rounded-[16px] bg-bg p-4 shadow-[var(--shadow)] md:bottom-auto md:top-24">
          <Dialog.Title className="font-display text-2xl">{title}</Dialog.Title>
          <div className="mt-3 space-y-3">{children}</div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
