import {
  boolean,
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
    date: timestamp("date").notNull(),
    review: text("review"),
    rating: integer("rating").notNull().default(0),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [index("visits_place_id_idx").on(table.placeId)],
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

export const pollRooms = pgTable(
  "poll_rooms",
  {
    id: serial("id").primaryKey(),
    code: text("code").notNull(),
    title: text("title").notNull(),
    hostUserId: text("host_user_id").notNull(),
    status: text("status").notNull().default("open"),
    showVoters: boolean("show_voters").notNull().default(false),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("poll_rooms_code_unique").on(table.code),
    index("poll_rooms_host_user_id_idx").on(table.hostUserId),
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
    placeId: integer("place_id")
      .references(() => places.id, { onDelete: "cascade" })
      .notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("poll_options_room_place_unique").on(table.roomId, table.placeId),
    index("poll_options_room_id_idx").on(table.roomId),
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
