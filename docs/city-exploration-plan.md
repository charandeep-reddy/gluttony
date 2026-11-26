# City exploration: next release plan

## Current foundations

Cities and places are public catalog records. A place already belongs to a city and has a name, address, optional image and Maps URL. Visits are journal entries with public or close-friends visibility; rating zero and an empty note are supported, and dishes are optional. Saved places have their own visibility setting. Rooms accept catalog places and free-text choices; guests are identified by a browser cookie. These are code findings, not a production acceptance test.

## Safe catalog extension

Use a reviewed additive Drizzle migration: nullable description and coordinates on places, plus a place-category relation and a controlled category table. Leave existing places uncategorized until reviewed; never infer their category from their journal history. Add optional sourced details (hours, price, source URL and checked date) only when there is a workflow to maintain them. Store creator attribution, original-content permission and sponsorship disclosure explicitly before showing any such labels. Validate URLs and coordinates. Keep the existing IDs, routes, images and food associations intact. Design editing and correction requests alongside these fields, including who can approve them.

Before applying any migration, identify the actual target and migration journal, take and verify a restorable backup, and test the generated SQL on a restored copy. The old Supabase publication migration fails on a fresh Neon database; neither run the full history blindly nor stamp migrations without reconciling the real schema. No schema or data migration has been applied by this work.

## Visits and privacy

Keep journal entries and their existing visibility semantics. Improve the preselected visit form into a short, explicitly self-reported flow with a clear visibility choice; do not silently make old or new notes public. A unique-place count must use distinct place IDs for the current user, separate from the number of visit entries. Any guest persistence needs an explicit product decision about local storage, sign-in transfer and deletion before implementation. Verify personalized data and RSC responses are never stored in shared caches, in addition to checking the existing network-only navigation service-worker policy.

## Content and launch

Inventory actual Anantapur records and image permissions. Review descriptions, categories, directions, source dates and any creator or paid placement before publication. Provide a correction channel and a review process. Do not imply endorsement or a partnership. A guessing game can use a separately managed, approved clue, choices and linked catalog place after the core journey has been tested; do not generate fictional clues.

Test on a disposable database restored from an authorized, sanitized copy: guest browsing, sign-in, save visibility, a minimal visit, guest and signed-in room creation with a preselected place, free-text choices, sharing, guest voting, winner directions, return visits and offline/private-cache behavior. Test a real Android wrapper separately if one exists outside this repository. Confirm realtime proxy isolation, secret configuration and storage permissions, and run lint and build before launch. Never run the destructive seed script against existing data.
