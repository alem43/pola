import Link from "next/link";
import { SITE } from "@/lib/site";

const spring = "transition-transform duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)]";

export function Mark({ size = 22, className = "", animated = false }: { size?: number; className?: string; animated?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className={`overflow-visible ${className}`}>
      <g className={`${spring} group-hover:-translate-x-[1.5px] ${animated ? "animate-split-l" : ""}`}>
        <path d="M11 2a9 9 0 0 0 0 18z" fill="var(--color-violet)" />
      </g>
      <g className={`${spring} group-hover:translate-x-[1.5px] group-hover:translate-y-[0.5px] ${animated ? "animate-split-r" : ""}`}>
        <path d="M13 4a9 9 0 0 1 0 18z" fill="var(--color-lime)" />
      </g>
    </svg>
  );
}

export function Wordmark({ href = "/", small = false }: { href?: string; small?: boolean }) {
  return (
    <Link href={href} className="group inline-flex items-center gap-2 text-chalk" aria-label={`${SITE.name} home`}>
      <Mark size={small ? 18 : 24} animated={!small} />
      <span className={`display ${small ? "text-lg" : "text-2xl"} leading-none`}>{SITE.name}</span>
    </Link>
  );
}
