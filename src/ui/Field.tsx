import type { InputHTMLAttributes, TextareaHTMLAttributes } from "react";

export function Field({
  label,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  const id = props.id ?? props.name;
  return (
    <label className="block space-y-1" htmlFor={id}>
      <span className="text-[15px] text-muted">{label}</span>
      <input
        id={id}
        className="min-h-11 w-full rounded-[10px] border border-input-border bg-bg px-3 text-ink"
        {...props}
      />
    </label>
  );
}

export function Area({
  label,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string }) {
  const id = props.id ?? props.name;
  return (
    <label className="block space-y-1" htmlFor={id}>
      <span className="text-[15px] text-muted">{label}</span>
      <textarea
        id={id}
        className="min-h-28 w-full rounded-[10px] border border-input-border bg-bg px-3 py-2 text-ink"
        {...props}
      />
    </label>
  );
}
