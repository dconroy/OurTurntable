"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Wordmark } from "@/ui/Wordmark";

const paths = {
  Library: "M3 4v16M8 4v16M13 4v16M17 5l4 14",
  Add: "M12 5v14M5 12h14",
  Review: "M4 4h16v16H4z M8 12l3 3 5-6",
  Household: "M3 10l9-7 9 7v11h-6v-7H9v7H3z",
};

export function Navigation({ hid, review }: { hid: string; review: boolean }) {
  const path = usePathname();
  const home = `/h/${hid}`;
  const links = [
    { label: "Library", href: home },
    { label: "Add", href: `${home}/add` },
    { label: "Review", href: `${home}/review` },
    { label: "Household", href: `${home}/household` },
  ] as const;
  return (
    <header className="fixed inset-x-0 bottom-0 z-30 border-t border-divider bg-bg/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-lg md:sticky md:top-0 md:bottom-auto md:border-t-0 md:border-b md:pb-0">
      <div className="mx-auto flex max-w-7xl items-center justify-between md:h-[72px] md:px-8">
        <Link href={home} className="hidden min-h-11 items-center md:flex">
          <Wordmark />
        </Link>
        <nav
          aria-label="Collection"
          className="flex w-full items-center md:w-auto md:gap-1"
        >
          {links.map(({ label, href }) => {
            if (label === "Review" && !review) return null;
            const add = label === "Add";
            const active =
              path === href ||
              (add && path === `${home}/capture`) ||
              (label === "Library" && path.startsWith(`${home}/albums/`));
            return (
              <Link
                key={label}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-16 flex-1 flex-col items-center justify-center gap-1 text-xs font-medium md:min-h-11 md:flex-auto md:flex-row md:gap-2 md:rounded-full md:px-3 md:text-sm ${
                  active
                    ? "font-semibold text-rust md:bg-surface"
                    : "text-muted hover:text-ink"
                } ${add ? "md:order-last md:ml-3 md:bg-rust md:text-on-rust md:hover:opacity-90" : ""}`}
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={active ? 2.3 : 1.7}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className={`size-6 md:size-5 ${add ? "rounded-full bg-rust text-on-rust" : ""}`}
                >
                  <path d={paths[label]} />
                </svg>
                <span className="whitespace-nowrap">
                  {label}
                  {add && <span className="hidden md:inline"> record</span>}
                </span>
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
