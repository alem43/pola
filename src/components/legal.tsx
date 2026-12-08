import type { ReactNode } from "react";
import { Wordmark } from "./brand";
import { SiteFooter } from "./site-footer";
import { SITE } from "@/lib/site";

export function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <>
      <div className="mx-auto max-w-2xl px-5 pb-24 pt-5 sm:px-8 sm:pt-7">
        <Wordmark />
        <h1 className="display mt-14 text-6xl">{title}</h1>
        <p className="label mt-4">Last updated {SITE.legalUpdated}</p>
        <div className="legal mt-10 space-y-5 text-[1.05rem] leading-relaxed text-mist [&_a]:text-violet [&_a]:underline [&_a]:underline-offset-2 [&_h2]:mt-12 [&_h2]:border-t [&_h2]:border-line [&_h2]:font-display [&_h2]:tracking-tight [&_h2]:pt-5 [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-chalk [&_li]:ml-5 [&_li]:list-disc [&_li]:pl-1 [&_strong]:text-chalk [&_ul]:space-y-2">
          {children}
        </div>
      </div>
      <SiteFooter />
    </>
  );
}
