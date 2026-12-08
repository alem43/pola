import { Wordmark } from "@/components/brand";
import { ButtonLink } from "@/components/ui";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-5 pt-6">
      <Wordmark />
      <p className="num mt-16 text-sm text-violet">404</p>
      <h1 className="display mt-2 text-5xl">Nothing at this address</h1>
      <p className="mt-4 text-lg text-mist">If someone sent you a group link, it may have been cut off when it was pasted.</p>
      <ButtonLink href="/" variant="outline" className="mt-8">Home</ButtonLink>
    </div>
  );
}
