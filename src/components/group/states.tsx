import { Wordmark } from "../brand";
import { ButtonLink } from "../ui";

export function GroupLoading() {
  return (
    <div className="mx-auto max-w-xl px-5 pt-6" aria-busy="true">
      <div className="h-6 w-24 animate-pulse bg-raised" />
      <div className="mt-10 h-44 animate-pulse bg-raised" />
      <div className="mt-8 space-y-3">
        {[0, 1, 2].map((i) => <div key={i} className="h-14 animate-pulse bg-raised" />)}
      </div>
    </div>
  );
}

export function GroupMissing({ offline = false }: { offline?: boolean }) {
  return (
    <div className="mx-auto max-w-xl px-5 pt-6">
      <Wordmark />
      <h1 className="display mt-16 text-5xl">{offline ? "Can't reach the group" : "No group here"}</h1>
      <p className="mt-4 text-lg text-mist">
        {offline
          ? "You're offline and this device hasn't opened this group before. Try again once you have a connection."
          : "The link might be incomplete, or the group was deleted. Ask whoever sent it to share it again."}
      </p>
      <ButtonLink href="/" variant="outline" className="mt-8">Go to the home page</ButtonLink>
    </div>
  );
}
