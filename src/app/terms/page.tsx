import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/legal";
import { PASS, SITE } from "@/lib/site";

export const metadata: Metadata = { title: "Terms of service" };

export default function Terms() {
  const { operator } = SITE;
  return (
    <LegalPage title="Terms">
      <p>
        These terms cover your use of {SITE.name}. They&rsquo;re written to be read. If something is unclear, email{" "}
        <a href={`mailto:${operator.email}`}>{operator.email}</a> and ask.
      </p>

      <h2>1. Who runs {SITE.name}</h2>
      <p>
        {SITE.name} is run by {operator.name}, {operator.address} (&ldquo;we&rdquo;, &ldquo;us&rdquo;). You can reach us at{" "}
        <a href={`mailto:${operator.email}`}>{operator.email}</a>.
      </p>

      <h2>2. What {SITE.name} does, and doesn&rsquo;t</h2>
      <p>
        {SITE.name} is a tool for writing down shared costs and working out who owes whom. It does not hold, send or receive money between
        people, and nothing in it is financial, tax or legal advice. Balances are only as accurate as what people enter. Check them before you
        pay anyone.
      </p>

      <h2>3. Groups and links</h2>
      <ul>
        <li>There are no accounts. A group is reached through its link, and <strong>anyone with the link can see and change the group</strong>.</li>
        <li>You decide who gets the link. Share it only with people in the group, and don&rsquo;t post it publicly.</li>
        <li>Every change is recorded in the group&rsquo;s activity log, and deleted expenses can be restored by anyone in the group.</li>
        <li>You need to be at least 16 to use {SITE.name}, or older if the law where you live requires it.</li>
      </ul>

      <h2>4. What you put in a group</h2>
      <p>
        You keep whatever rights you have in what you enter. You let us store and process it to run the service for your group. Only add
        information you&rsquo;re comfortable sharing with everyone who has the link. For other people, a first name or nickname is enough.
      </p>

      <h2>5. Acceptable use</h2>
      <p>Don&rsquo;t use {SITE.name} to:</p>
      <ul>
        <li>break the law, or store content that is illegal, hateful, or harasses anyone;</li>
        <li>try to access groups you weren&rsquo;t given a link to, or guess links;</li>
        <li>overload, scrape, or probe the service, or create groups in bulk with scripts;</li>
        <li>resell or repackage the service without our written permission.</li>
      </ul>
      <p>
        If you find a security problem, please tell us at <a href={`mailto:${operator.email}`}>{operator.email}</a> before telling anyone
        else. We&rsquo;ll fix it and thank you. We may remove content or block access that breaks these rules.
      </p>

      <h2>6. Exchange rates</h2>
      <p>
        When an expense is in a different currency, we suggest a reference rate for that day from published central bank data. The
        convertible mark (BAM) uses its fixed euro peg. Reference rates can differ from what your bank or card actually charged. You can type
        your own rate, and the rate saved with an expense doesn&rsquo;t change later.
      </p>

      <h2 id="trip-pass">7. Trip Pass</h2>
      <ul>
        <li>Trip Pass is an optional, one-off purchase for a single group. Everything else in {SITE.name} is free.</li>
        <li>
          It switches on receipt scanning for that group for {PASS.days} days from purchase, up to {PASS.scans} scans, for everyone in the
          group. Buying another pass while one is active adds {PASS.days} days to the end date and resets the scan count to {PASS.scans}.
        </li>
        <li>
          The price is shown before you pay, including any tax that applies. Payment is handled by Polar Software, Inc., which sells the pass
          to you as merchant of record. Polar&rsquo;s{" "}
          <a href="https://polar.sh/legal/checkout-buyer-terms" rel="noopener noreferrer" target="_blank">buyer terms</a> apply to the payment
          itself. We never see your card details.
        </li>
        <li>
          Receipt scanning is automated and can misread things. You review every item before it&rsquo;s saved, and you&rsquo;re responsible
          for what you save.
        </li>
        <li>
          <strong>Refunds.</strong> If you haven&rsquo;t used any scans, you can get a full refund within 14 days of buying. Email us the
          receipt Polar sent you. If scanning didn&rsquo;t work because of a problem on our side, we&rsquo;ll refund you even after you&rsquo;ve
          used it.
        </li>
        <li>
          <strong>If you live in the EU or UK</strong>, you have a 14-day right to withdraw from the purchase. Trip Pass is a digital service
          that starts as soon as you pay. By making your first scan, you ask us to perform the service straight away and accept that you lose
          the right to withdraw once you&rsquo;ve used it. Until then you can withdraw for a full refund.
        </li>
      </ul>

      <h2>8. Keeping the lights on</h2>
      <p>
        We work to keep {SITE.name} running and your data safe, but we provide it &ldquo;as is&rdquo;, without guarantees that it will always
        be available or error-free. We may change or remove features. If we ever plan to shut the service down, we&rsquo;ll give at least 30
        days&rsquo; notice on the site so groups can export their data (CSV export is in every group&rsquo;s menu).
      </p>

      <h2>9. Deleting a group</h2>
      <p>
        Groups stay until they&rsquo;re deleted. To delete one, email us the group link from any address. Having the link is how we know the
        request is about that group. We may delete groups that have had no activity for 24 months.
      </p>

      <h2>10. Liability</h2>
      <p>
        We&rsquo;re not responsible for disagreements between people in a group, for amounts entered wrongly, or for indirect losses. If we
        are found liable for something, our total liability to you is limited to what you paid us in the 12 months before the claim. Nothing
        in these terms limits liability that the law doesn&rsquo;t allow us to limit, or takes away rights you have as a consumer under the
        law of the country you live in.
      </p>

      <h2>11. Law and disputes</h2>
      <p>
        These terms are governed by the law of Bosnia and Herzegovina. If you&rsquo;re a consumer living elsewhere, you keep the protection of
        the mandatory consumer laws of your country and can bring a claim in your local courts. Please talk to us first. Most things can be
        sorted out by email.
      </p>

      <h2>12. Changes</h2>
      <p>
        If we change these terms, we&rsquo;ll update the date at the top. For changes that matter, we&rsquo;ll also say so on the home page
        before they take effect. Continuing to use {SITE.name} after that means you accept the new terms.
      </p>

      <p className="pt-6">
        See also the <Link href="/privacy">privacy policy</Link>.
      </p>
    </LegalPage>
  );
}
