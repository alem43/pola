"use client";

import Link from "next/link";
import { forwardRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from "react";

type Variant = "primary" | "light" | "outline" | "quiet" | "danger";

const variants: Record<Variant, string> = {
  primary: "bg-violet text-night hover:bg-violet-hi",
  light: "bg-chalk text-night hover:bg-white",
  outline: "border border-edge text-chalk hover:border-chalk",
  quiet: "text-mist hover:text-chalk",
  danger: "border border-coral/50 text-coral hover:bg-coral hover:text-night",
};

const base =
  "group/btn tap inline-flex items-center justify-center gap-2 rounded-full px-6 text-[0.95rem] font-semibold transition duration-150 ease-out active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-40 disabled:active:scale-100";

export function Button({ variant = "primary", className = "", ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return <button type="button" className={`${base} ${variants[variant]} ${className}`} {...props} />;
}

export function ButtonLink({ variant = "primary", className = "", href, children }: { variant?: Variant; className?: string; href: string; children: ReactNode }) {
  return (
    <Link href={href} className={`${base} ${variants[variant]} ${className}`}>
      {children}
    </Link>
  );
}

const field =
  "tap w-full rounded-2xl border border-line bg-field px-4 text-base text-chalk placeholder:text-dim transition-colors focus:border-violet focus:outline-none";

export const TextInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function TextInput({ className = "", ...props }, ref) {
  return <input ref={ref} className={`${field} ${className}`} {...props} />;
});

const CHEVRON = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 8'%3E%3Cpath d='M1 1l5 5 5-5' fill='none' stroke='%23a3a5b0' stroke-width='1.6'/%3E%3C/svg%3E")`;

export function Select({ className = "", children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={`${field} appearance-none bg-[length:12px] bg-[right_1rem_center] bg-no-repeat pr-10 ${className}`} style={{ backgroundImage: CHEVRON }} {...props}>
      {children}
    </select>
  );
}

export function Field({ label, hint, children, htmlFor }: { label: string; hint?: ReactNode; children: ReactNode; htmlFor?: string }) {
  return (
    <div className="space-y-2">
      <label htmlFor={htmlFor} className="label block">
        {label}
      </label>
      {children}
      {hint ? <p className="text-sm text-dim">{hint}</p> : null}
    </div>
  );
}

export function Chip({ on, onClick, children, className = "" }: { on: boolean; onClick: () => void; children: ReactNode; className?: string }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`tap inline-flex items-center gap-2 rounded-full border px-4 text-[0.95rem] font-medium transition duration-150 ease-out active:scale-[0.96] ${
        on ? "border-chalk bg-chalk text-night" : "border-line bg-raised text-chalk hover:border-edge"
      } ${className}`}
    >
      {children}
    </button>
  );
}

export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="grid auto-cols-fr grid-flow-col gap-1 rounded-full bg-raised p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={`min-h-11 rounded-full px-2 text-sm font-semibold transition duration-200 ease-out active:scale-[0.97] ${value === o.value ? "bg-chalk text-night" : "text-mist hover:text-chalk"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function ErrorText({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="rounded-2xl bg-coral/12 px-4 py-3 text-sm text-coral">
      {children}
    </p>
  );
}

export function Note({ children, tone = "warn" }: { children: ReactNode; tone?: "warn" | "info" }) {
  return <div className={`rounded-2xl px-4 py-3 text-sm ${tone === "warn" ? "bg-amber/12 text-amber" : "bg-raised text-mist"}`}>{children}</div>;
}

const AVATAR_COLORS = ["bg-violet", "bg-lime", "bg-coral", "bg-sky", "bg-amber", "bg-pink"];

export function Avatar({ name, index, size = "md" }: { name: string; index: number; size?: "sm" | "md" | "lg" }) {
  const initial = [...name.trim()][0]?.toLocaleUpperCase() ?? "?";
  const dims = size === "sm" ? "h-7 w-7 text-xs" : size === "lg" ? "h-11 w-11 text-base" : "h-9 w-9 text-sm";
  return (
    <span aria-hidden className={`inline-grid shrink-0 place-items-center rounded-full font-bold text-night transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-hover:scale-110 ${dims} ${AVATAR_COLORS[((index % 6) + 6) % 6]}`}>
      {initial}
    </span>
  );
}
