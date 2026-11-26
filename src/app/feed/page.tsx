import Link from "next/link";
import { getPublicFeed, getSavedPlaceIds } from "@/db/feed";
import { getUser } from "@/lib/auth";
import { PostCard } from "@/components/post-card";
import { EmptyState } from "@/components/empty-state";

export const metadata = {
  title: "Latest — Gluttony",
  description: "Places shared by local creators, with directions and a way to plan with friends.",
};

export default async function FeedPage() {
  const [posts, user] = await Promise.all([getPublicFeed(30), getUser()]);
  const saved = user ? await getSavedPlaceIds(user.id, posts.map((p) => p.place.id)) : new Set<number>();

  return (
    <main className="shell max-w-2xl">
      <header className="mb-6">
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">Latest</h1>
        <p className="lede mt-3 max-w-md">Places shared by local creators. Open one to get directions or plan with friends.</p>
      </header>
      {posts.length === 0 ? (
        <EmptyState
          title="No posts yet"
          description="Posts from invited local creators will appear here. In the meantime, browse the places."
          action={{ href: "/places", label: "Explore places" }}
        />
      ) : (
        <ul className="space-y-6">
          {posts.map((post, i) => (
            <li key={post.visit.id}>
              <PostCard post={post} saved={saved.has(post.place.id)} signedOut={!user} priority={i === 0} />
            </li>
          ))}
        </ul>
      )}
      <p className="meta mt-8">
        <Link href="/places" className="text-primary hover:underline">Browse all places</Link>
      </p>
    </main>
  );
}
