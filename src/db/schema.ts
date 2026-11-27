import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  pgTable,
  serial,
  smallint,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const cities = pgTable("cities", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  slug: text("slug").notNull().unique(),
  state: text("state"),
});

export const places = pgTable(
  "places",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    image: text("image"),
    address: text("address").notNull(),
    cityId: integer("city_id")
      .references(() => cities.id, { onDelete: "cascade" })
      .notNull(),
    mapsUrl: text("maps_url"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("places_city_id_slug_unique").on(table.cityId, table.slug),
    index("places_city_id_idx").on(table.cityId),
  ],
);

export const visits = pgTable(
  "visits",
  {
    id: serial("id").primaryKey(),
    placeId: integer("place_id")
      .references(() => places.id, { onDelete: "cascade" })
      .notNull(),
    userId: text("user_id"),
    /** public | close_friends — legacy circle/private migrated to close_friends */
    visibility: text("visibility").notNull().default("public"),
    date: timestamp("date").notNull(),
    review: text("review"),
    /** Optional photo for a post (public URL in the `images` bucket). Null for every existing visit. */
    image: text("image"),
    rating: integer("rating").notNull().default(0),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [
    index("visits_place_id_idx").on(table.placeId),
    index("visits_user_id_idx").on(table.userId),
    index("visits_visibility_idx").on(table.visibility),
    index("visits_user_id_date_idx").on(table.userId, table.date),
    index("visits_place_id_visibility_date_idx").on(
      table.placeId,
      table.visibility,
      table.date,
    ),
  ],
);

export const items = pgTable(
  "items",
  {
    id: serial("id").primaryKey(),
    visitId: integer("visit_id")
      .references(() => visits.id, { onDelete: "cascade" })
      .notNull(),
    name: text("name").notNull(),
    image: text("image"),
    price: integer("price"),
    review: text("review"),
    rating: integer("rating").notNull().default(0),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [index("items_visit_id_idx").on(table.visitId)],
);

/*
 * Better Auth tables (self-hosted). Property keys must match Better Auth's own
 * field names exactly — `drizzleAdapter` looks columns up as `schema[model][field]`
 * — so they stay camelCase while the physical columns follow this file's
 * snake_case convention. Physical table names are `auth_*`-prefixed: Better Auth's
 * defaults (`user`, `session`) are SQL reserved words, and the model→table mapping
 * is declared explicitly in `src/lib/better-auth/server.ts`.
 *
 * Deliberately no FK from `profiles.user_id` to `auth_user.id`: this migration
 * created empty auth tables, so pre-existing profiles rows reference user ids that
 * no longer exist and would fail the constraint. `deleteMyAccountCore` deletes app
 * rows explicitly instead of relying on cascade.
 */
export const authUsers = pgTable("auth_user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const authSessions = pgTable(
  "auth_session",
  {
    id: text("id").primaryKey(),
    token: text("token").notNull().unique(),
    expiresAt: timestamp("expires_at").notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .references(() => authUsers.id, { onDelete: "cascade" })
      .notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => [index("auth_session_user_id_idx").on(table.userId)],
);

export const authAccounts = pgTable(
  "auth_account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .references(() => authUsers.id, { onDelete: "cascade" })
      .notNull(),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at"),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => [index("auth_account_user_id_idx").on(table.userId)],
);

export const authVerifications = pgTable(
  "auth_verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => [index("auth_verification_identifier_idx").on(table.identifier)],
);

/** Signing keys for the `jwt` plugin — backs /api/auth/jwks for native clients. */
export const authJwks = pgTable("auth_jwks", {
  id: text("id").primaryKey(),
  publicKey: text("public_key").notNull(),
  privateKey: text("private_key").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  // Better Auth 1.7 key rotation / multi-algorithm support. Nullable: rows from
  // 1.6 have no alg (read as the configured default, EdDSA) and never expire.
  expiresAt: timestamp("expires_at"),
  alg: text("alg"),
  crv: text("crv"),
});

export const profiles = pgTable(
  "profiles",
  {
    userId: text("user_id").primaryKey(),
    username: text("username").notNull(),
    displayName: text("display_name").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [uniqueIndex("profiles_username_unique").on(table.username)],
);

/** Taste follows: public journal signal — does not unlock close_friends visits */
export const follows = pgTable(
  "follows",
  {
    id: serial("id").primaryKey(),
    followerUserId: text("follower_user_id")
      .references(() => profiles.userId, { onDelete: "cascade" })
      .notNull(),
    followingUserId: text("following_user_id")
      .references(() => profiles.userId, { onDelete: "cascade" })
      .notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("follows_follower_following_unique").on(
      table.followerUserId,
      table.followingUserId,
    ),
    index("follows_follower_user_id_idx").on(table.followerUserId),
    index("follows_following_user_id_idx").on(table.followingUserId),
  ],
);

/** Owner-curated Close Friends list — gates close_friends visit visibility */
export const closeFriends = pgTable(
  "close_friends",
  {
    id: serial("id").primaryKey(),
    ownerUserId: text("owner_user_id")
      .references(() => profiles.userId, { onDelete: "cascade" })
      .notNull(),
    friendUserId: text("friend_user_id")
      .references(() => profiles.userId, { onDelete: "cascade" })
      .notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("close_friends_owner_friend_unique").on(
      table.ownerUserId,
      table.friendUserId,
    ),
    index("close_friends_owner_user_id_idx").on(table.ownerUserId),
    index("close_friends_friend_user_id_idx").on(table.friendUserId),
  ],
);

/** Visit next — places to visit later; public | close_friends visibility */
export const savedPlaces = pgTable(
  "saved_places",
  {
    id: serial("id").primaryKey(),
    userId: text("user_id")
      .references(() => profiles.userId, { onDelete: "cascade" })
      .notNull(),
    placeId: integer("place_id")
      .references(() => places.id, { onDelete: "cascade" })
      .notNull(),
    visibility: text("visibility").notNull().default("public"),
    note: text("note"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("saved_places_user_place_unique").on(table.userId, table.placeId),
    index("saved_places_user_id_idx").on(table.userId),
    index("saved_places_place_id_idx").on(table.placeId),
    index("saved_places_user_id_visibility_idx").on(table.userId, table.visibility),
  ],
);

/** Want to try — dishes to order later; public | close_friends visibility */
export const savedItems = pgTable(
  "saved_items",
  {
    id: serial("id").primaryKey(),
    userId: text("user_id")
      .references(() => profiles.userId, { onDelete: "cascade" })
      .notNull(),
    itemId: integer("item_id")
      .references(() => items.id, { onDelete: "cascade" })
      .notNull(),
    visibility: text("visibility").notNull().default("public"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("saved_items_user_item_unique").on(table.userId, table.itemId),
    index("saved_items_user_id_idx").on(table.userId),
    index("saved_items_item_id_idx").on(table.itemId),
    index("saved_items_user_id_visibility_idx").on(table.userId, table.visibility),
  ],
);

/** Lightweight first-party activation / funnel events */
export const productEvents = pgTable(
  "product_events",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    userId: text("user_id"),
    guestKey: text("guest_key"),
    properties: text("properties"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [
    index("product_events_name_idx").on(table.name),
    index("product_events_user_id_idx").on(table.userId),
    index("product_events_created_at_idx").on(table.createdAt),
  ],
);

export const pollRooms = pgTable(
  "poll_rooms",
  {
    id: serial("id").primaryKey(),
    code: text("code").notNull(),
    title: text("title").notNull(),
    // A room is hosted by EITHER a signed-in user or an anonymous guest (their
    // `poll_voter` cookie key) — never both, never neither. Guest hosting is
    // what lets a shared room link convert a stranger into a host without a
    // signup wall; `claimGuestRooms()` swaps the key for a user id on sign-in.
    hostUserId: text("host_user_id"),
    hostGuestKey: text("host_guest_key"),
    status: text("status").notNull().default("open"),
    showVoters: boolean("show_voters").notNull().default(false),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("poll_rooms_code_unique").on(table.code),
    index("poll_rooms_host_user_id_idx").on(table.hostUserId),
    index("poll_rooms_host_guest_key_idx").on(table.hostGuestKey),
    check(
      "poll_rooms_host_one_of",
      sql`(${table.hostUserId} is null) <> (${table.hostGuestKey} is null)`,
    ),
  ],
);

export const pollMembers = pgTable(
  "poll_members",
  {
    id: serial("id").primaryKey(),
    roomId: integer("room_id")
      .references(() => pollRooms.id, { onDelete: "cascade" })
      .notNull(),
    userId: text("user_id").notNull(),
    role: text("role").notNull().default("member"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("poll_members_room_user_unique").on(table.roomId, table.userId),
    index("poll_members_user_id_idx").on(table.userId),
  ],
);

export const pollOptions = pgTable(
  "poll_options",
  {
    id: serial("id").primaryKey(),
    roomId: integer("room_id")
      .references(() => pollRooms.id, { onDelete: "cascade" })
      .notNull(),
    // An option is EITHER a journal place or a free-text label ("Biryani",
    // "whatever's open") — never both. Free-text is what makes a room usable
    // before the catalog has anything in it, which is most first-time rooms.
    placeId: integer("place_id").references(() => places.id, { onDelete: "cascade" }),
    label: text("label"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [
    // Postgres treats NULLs as distinct in a unique index, so these constrain
    // only the rows of their own kind — place options can't repeat a place,
    // label options can't repeat a label, and the two never collide.
    uniqueIndex("poll_options_room_place_unique").on(table.roomId, table.placeId),
    uniqueIndex("poll_options_room_label_unique").on(table.roomId, table.label),
    index("poll_options_room_id_idx").on(table.roomId),
    check(
      "poll_options_place_or_label",
      sql`(${table.placeId} is null) <> (${table.label} is null)`,
    ),
  ],
);

export const pollVotes = pgTable(
  "poll_votes",
  {
    id: serial("id").primaryKey(),
    optionId: integer("option_id")
      .references(() => pollOptions.id, { onDelete: "cascade" })
      .notNull(),
    voterKey: text("voter_key").notNull(),
    displayName: text("display_name").notNull(),
    value: smallint("value").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("poll_votes_option_voter_unique").on(table.optionId, table.voterKey),
    index("poll_votes_option_id_idx").on(table.optionId),
  ],
);

export const inviteGroups = pgTable(
  "invite_groups",
  {
    id: serial("id").primaryKey(),
    ownerUserId: text("owner_user_id")
      .references(() => profiles.userId, { onDelete: "cascade" })
      .notNull(),
    name: text("name").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("invite_groups_owner_name_unique").on(table.ownerUserId, table.name),
    index("invite_groups_owner_user_id_idx").on(table.ownerUserId),
  ],
);

export const inviteGroupMembers = pgTable(
  "invite_group_members",
  {
    id: serial("id").primaryKey(),
    groupId: integer("group_id")
      .references(() => inviteGroups.id, { onDelete: "cascade" })
      .notNull(),
    memberUserId: text("member_user_id")
      .references(() => profiles.userId, { onDelete: "cascade" })
      .notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("invite_group_members_group_member_unique").on(
      table.groupId,
      table.memberUserId,
    ),
    index("invite_group_members_member_user_id_idx").on(table.memberUserId),
  ],
);
