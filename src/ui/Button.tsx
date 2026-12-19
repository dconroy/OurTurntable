import type { ButtonHTMLAttributes } from "react";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost";
};

export function Button({ variant = "primary", className = "", ...props }: Props) {
  const styles =
    variant === "primary"
      ? "bg-rust text-on-rust"
      : variant === "secondary"
        ? "bg-surface text-ink border border-input-border"
        : "bg-transparent text-ink";
  return (
    <button
      className={`inline-flex min-h-11 items-center justify-center rounded-[10px] px-4 text-[17px] disabled:opacity-60 ${styles} ${className}`}
      {...props}
    />
  );
}
