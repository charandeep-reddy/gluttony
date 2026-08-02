import { index, integer, pgTable, real, serial, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";

export const cities = pgTable("cities", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  slug: text("slug").notNull().unique(),
  state: text("state"),
});

export const places = pgTable("places", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull(),
  image: text("image"),
  address: text("address").notNull(),
  cityId: integer("city_id").references(() => cities.id, { onDelete: "cascade" }).notNull(),
  latitude: real("latitude").notNull(),
  longitude: real("longitude").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => [
  uniqueIndex("places_city_id_slug_unique").on(table.cityId, table.slug),
  index("places_city_id_idx").on(table.cityId),
]);

export const visits = pgTable('visits', {
  id: serial('id').primaryKey(),
  placeId: integer('place_id').references(() => places.id, { onDelete: 'cascade' }).notNull(),
  date: timestamp('date').notNull(),
  review: text('review'),
  rating: integer('rating').notNull().default(0),
  createdAt: timestamp('created_at').notNull().defaultNow(),
}, (table) => [
  index('visits_place_id_idx').on(table.placeId),
]);

export const items = pgTable('items', {
  id: serial('id').primaryKey(),
  visitId: integer('visit_id').references(() => visits.id, { onDelete: 'cascade' }).notNull(),
  name: text('name').notNull(),
  image: text('image'),
  price: integer('price'),
  review: text('review'),
  rating: integer('rating',).notNull().default(0),
  createdAt: timestamp('created_at').notNull().defaultNow(),
}, (table) => [
  index('items_visit_id_idx').on(table.visitId),
]);