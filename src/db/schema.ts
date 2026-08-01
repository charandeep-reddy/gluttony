import { integer, pgTable, real, serial, text, timestamp } from "drizzle-orm/pg-core";

export const places = pgTable('places', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  image: text('image'),
  address: text('address').notNull(),
  city: text('city').notNull(),
  latitude: real('latitude').notNull(),
  longitude: real('longitude').notNull(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const visits = pgTable('visits', {
  id: serial('id').primaryKey(),
  placeId: integer('place_id').references(() => places.id, { onDelete: 'cascade' }).notNull(),
  date: timestamp('date').notNull(),
  review: text('review'),
  rating: integer('rating').notNull().default(0),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const items = pgTable('items', {
  id: serial('id').primaryKey(),
  visitId: integer('visit_id').references(() => visits.id, { onDelete: 'cascade' }).notNull(),
  name: text('name').notNull(),
  image: text('image'),
  price: integer('price'),
  review: text('review'),
  rating: integer('rating',).notNull().default(0),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});