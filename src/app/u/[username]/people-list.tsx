import Link from "next/link";
import { profileHref } from "@/lib/links";
import { EmptyState } from "@/components/empty-state";

export type PeopleRow = {
  username: string;
  displayName: string;
  isPro: boolean;
};

export function PeopleList({
  people,
  emptyTitle,
  emptyDescription,
}: {
  people: PeopleRow[];
  emptyTitle: string;
  emptyDescription: string;
}) {
  if (people.length === 0) {
    return <EmptyState title={emptyTitle} description={emptyDescription} />;
  }

  return (
    <ul className="space-y-2">
      {people.map((person) => (
        <li key={person.username}>
          <Link
            href={profileHref(person.username)}
            className="tile tile-lift flex items-center gap-3 p-3.5 sm:p-4"
          >
            <span
              className="flex size-10 shrink-0 items-center justify-center rounded-full bg-secondary font-heading text-sm font-semibold text-secondary-foreground"
              aria-hidden
            >
              {(person.displayName || person.username).slice(0, 1).toUpperCase()}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-heading text-base font-semibold">
                {person.displayName}
              </span>
              <span className="meta block truncate">@{person.username}</span>
            </span>
            {person.isPro && <span className="chip-accent shrink-0">Pro</span>}
          </Link>
        </li>
      ))}
    </ul>
  );
}
