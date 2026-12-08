import Link from "next/link";
import { Wordmark } from "./brand";
import { SITE } from "@/lib/site";

export function SiteFooter() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-10 text-sm text-mist sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <div className="flex items-center gap-4">
          <Wordmark small />
        </div>
        <nav className="flex flex-wrap gap-x-6 gap-y-2">
          <Link href="/terms" className="hover:text-chalk">Terms</Link>
          <Link href="/privacy" className="hover:text-chalk">Privacy</Link>
          <a href={`mailto:${SITE.operator.email}`} className="hover:text-chalk">Contact</a>
          <span className="text-dim">© {new Date().getFullYear()} {SITE.name}</span>
        </nav>
      </div>
    </footer>
  );
}
