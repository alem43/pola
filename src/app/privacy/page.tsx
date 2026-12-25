import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/legal";
import { SITE } from "@/lib/site";

export const metadata: Metadata = { title: "Privacy policy" };

export default function Privacy() {
  const { operator } = SITE;
  return (
    <LegalPage title="Privacy">
      <p className="text-lg text-chalk">The short version:</p>
      <ul>
        <li>No accounts, no tracking cookies, no ads. We don&rsquo;t sell or rent anyone&rsquo;s data.</li>
        <li>We store what people type into a group, so the group can see it.</li>
        <li>Receipt photos are read once and thrown away. We never store them.</li>
        <li>Anyone with a group&rsquo;s link can delete that group from its People page, or ask us to.</li>
      </ul>

      <h2>1. Who is responsible</h2>
      <p>
        {operator.name}, {operator.address}, is the controller of personal data processed through {SITE.name}. Contact:{" "}
        <a href={`mailto:${operator.email}`}>{operator.email}</a>.
      </p>

      <h2>2. What we process and why</h2>
      <p>
        <strong>Group content.</strong> Group names, the names or nicknames of people in a group, expenses (titles, amounts, currencies,
        dates, who paid, how it was split), recorded payments, items from scanned receipts, and the activity log of who changed what. We
        process this to provide the service you asked for (GDPR Art. 6(1)(b)). For people who were added to a group by someone else, we rely
        on the group&rsquo;s legitimate interest in keeping a shared record of shared costs (Art. 6(1)(f)).
      </p>
      <p>
        <strong>Technical data.</strong> Our hosting provider processes IP addresses and browser details in short-lived server logs to keep the
        service running and secure. To stop abuse, we keep a keyed, one-way hash of your IP address. Hashes older than 24 hours are deleted
        the next time anyone uses {SITE.name}. We can&rsquo;t turn it
        back into the address. Basis: legitimate interest in security (Art. 6(1)(f)).
      </p>
      <p>
        <strong>Usage statistics.</strong> We don&rsquo;t run analytics or tracking scripts. We count things like the number of groups and
        expenses directly from our own database, without looking at what&rsquo;s in them.
      </p>
      <p>
        <strong>Payments.</strong> Trip Pass purchases are handled by Polar Software, Inc. as merchant of record, with Stripe as payment
        processor. They collect your payment details and email address under their own privacy policies. We receive an order reference and the
        group it&rsquo;s for, and nothing else is stored on our side.
      </p>
      <p>
        <strong>Receipt photos.</strong> When someone scans a receipt, the photo is sent to Anthropic&rsquo;s API to read the lines on it. We
        hold it in memory only for that request and never write it to storage. Anthropic acts as our service provider. Under its commercial
        terms, it does not use the photo to train models and may keep it for a limited period for safety and abuse monitoring.
      </p>
      <p>
        <strong>On your device.</strong> Your browser&rsquo;s local storage keeps which person you picked in each group, the groups
        you&rsquo;ve opened, and a copy of each group for offline viewing. Session storage remembers, until you close the tab, that the
        &ldquo;all settled&rdquo; animation has already played. This is needed for the app to work, isn&rsquo;t used for tracking,
        and isn&rsquo;t sent to us beyond the normal requests the app makes. You can clear it with &ldquo;Remove from this device&rdquo; in a
        group&rsquo;s menu, or in your browser settings.
      </p>

      <h2>3. Who else is involved</h2>
      <ul>
        <li><strong>Netlify, Inc.</strong>: hosting and server logs (United States).</li>
        <li><strong>Neon</strong>: our database (United States, Ohio).</li>
        <li><strong>Polar Software, Inc.</strong> and <strong>Stripe</strong>: Trip Pass payments.</li>
        <li><strong>Anthropic, PBC</strong>: reading receipt photos, only when someone scans one.</li>
        <li>
          <strong>Frankfurter</strong>: exchange rates. We only send currency codes and dates, never anything about you.
        </li>
      </ul>
      <p>
        Some of these companies are in the United States. Where data goes there, we rely on the EU-US Data Privacy Framework for certified
        companies, or on the European Commission&rsquo;s standard contractual clauses.
      </p>

      <h2>4. How long we keep things</h2>
      <ul>
        <li>Group content stays as long as the group exists. Deleted expenses are kept so they can be restored, until the group is deleted.</li>
        <li>Groups with no activity for 24 months may be deleted.</li>
        <li>Hashed IP addresses used for rate limiting: deleted once they are older than 24 hours, at the next request anyone makes.</li>
        <li>Server logs: as long as our hosting provider keeps them, typically days, not months.</li>
      </ul>

      <h2>5. Your rights</h2>
      <p>
        You can ask us for access to, correction of, or deletion of personal data about you, ask us to restrict or stop processing it, or ask
        for a copy in a portable format. Every group can also export its data as CSV from its menu. Because there are no accounts, send the
        group link with your request so we know which group it&rsquo;s about. We reply within one month.
      </p>
      <p>
        You can also complain to a data protection authority: in Bosnia and Herzegovina, the Personal Data Protection Agency; in the EU, the
        authority in the country where you live.
      </p>

      <h2>6. Security</h2>
      <p>
        Group links contain a 21-character random code that can&rsquo;t realistically be guessed. Group pages are hidden from search engines and
        never pass the link to other sites. All traffic is encrypted, inputs are validated, and writes are rate-limited. The weak point is the
        link itself: anyone you give it to can see the group. Share it accordingly.
      </p>

      <h2>7. Children</h2>
      <p>{SITE.name} isn&rsquo;t meant for anyone under 16.</p>

      <h2>8. Changes</h2>
      <p>If this policy changes, we&rsquo;ll update the date at the top. If a change matters, we&rsquo;ll say so on the home page first.</p>

      <p className="pt-6">
        See also the <Link href="/terms">terms</Link>.
      </p>
    </LegalPage>
  );
}
