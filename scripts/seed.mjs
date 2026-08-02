import postgres from "postgres";

const sql = postgres(process.env.DATABASE_URL, { max: 1 });

const slugify = (s) =>
  s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

const orNull = (v) => v ?? null;

const cities = [
  { name: "Hyderabad", state: "Telangana" },
  { name: "Anantapur", state: "Andhra Pradesh" },
  { name: "Bengaluru", state: "Karnataka" },
];

const data = [
  {
    city: "Hyderabad",
    places: [
      {
        name: "Bawarchi",
        address: "RTC X Roads, Chikkadpally",
        mapsUrl: "https://www.google.com/maps?q=17.4105,78.4846",
        visits: [
          {
            date: "2025-11-08",
            rating: 5,
            review: "Legendary dum biryani, worth every minute of the wait.",
            items: [
              { name: "Chicken Dum Biryani", price: 280, rating: 5, review: "Fragrant, spicy, perfect masala rice." },
              { name: "Mutton Dum Biryani", price: 380, rating: 4, review: "Good but slightly tough today." },
              { name: "Double Ka Meetha", price: 120, rating: 4, review: "Rich, caramelized, the perfect sweet finish." },
            ],
          },
          {
            date: "2026-02-14",
            rating: 4,
            review: "Still great, queue is longer than ever.",
            items: [
              { name: "Chicken Dum Biryani", price: 300, rating: 4, review: "Just as good as last time, consistent." },
              { name: "Gulab Jamun", price: 60, rating: 5, review: "Warm, pillowy soft, soaked just right." },
            ],
          },
        ],
      },
      {
        name: "Paradise Biryani",
        address: "Paradise Circle, Secunderabad",
        mapsUrl: "https://www.google.com/maps?q=17.4399,78.4983",
        visits: [
          {
            date: "2025-09-21",
            rating: 3,
            review: "Touristy but the biryani is consistent.",
            items: [
              { name: "Chicken Biryani", price: 260, rating: 3, review: "Decent but lacks the punch of smaller joints." },
              { name: "Kebab Platter", price: 340, rating: 4, review: "Tender, well-marinated. The highlight of the meal." },
            ],
          },
        ],
      },
      {
        name: "Spice Villa",
        address: "Ameerpet",
        mapsUrl: "https://www.google.com/maps?q=17.434,78.4428",
        visits: [
          {
            date: "2026-07-20",
            rating: 5,
            review: "Hidden gem, generous portions.",
            items: [
              { name: "Paneer Tikka", price: 240, rating: 5, review: "Charred edges, soft inside, spice balance is spot on." },
              { name: "Butter Naan", price: 45, rating: 4, review: "Fluffy and buttery, perfect for the tikka." },
            ],
          },
        ],
      },
    ],
  },
  {
    city: "Anantapur",
    places: [
      {
        name: "Hotel Paradise",
        address: "MG Road",
        mapsUrl: "https://www.google.com/maps?q=14.6819,77.6006",
        visits: [
          {
            date: "2026-05-12",
            rating: 4,
            review: "Great local biryani spot.",
            items: [
              { name: "Chicken Biryani", price: 250, rating: 4, review: "Fragrant rice, generous chicken, hits the spot." },
              { name: "Mutton Biryani", price: 350, rating: 5, review: "Slow-cooked perfection, meat falls off the bone." },
            ],
          },
          {
            date: "2026-06-03",
            rating: 3,
            review: "Crowded on weekends, service was slow.",
            items: [
              { name: "Chicken Biryani", price: 220, rating: 3, review: "A bit dry today, still decent." },
              { name: "Sweet Lassi", price: 60, rating: 5, review: "Thick, creamy, the best thing about this visit." },
            ],
          },
        ],
      },
      {
        name: "Sri Lakshmi Mess",
        address: "Railway Station Road",
        mapsUrl: "https://www.google.com/maps?q=14.676,77.5943",
        visits: [
          {
            date: "2026-03-18",
            rating: 4,
            review: "Home-style meals, unlimited thali is a steal.",
            items: [
              { name: "Veg Thali", price: 150, rating: 4, review: "Unlimited servings, every curry hits the spot." },
              { name: "Curd Rice", price: 80, rating: 5, review: "Perfectly tempered, a light, soothing finish." },
            ],
          },
        ],
      },
    ],
  },
  {
    city: "Bengaluru",
    places: [
      {
        name: "MTR",
        address: "Lalbagh Road, Basavanagudi",
        mapsUrl: "https://www.google.com/maps?q=12.9516,77.5804",
        visits: [
          {
            date: "2026-01-25",
            rating: 5,
            review: "The rava idli is world class. Go early.",
            items: [
              { name: "Rava Idli", price: 120, rating: 5, review: "Fluffy, steaming hot, dipped in ghee. Unreal." },
              { name: "Kesari Bath", price: 90, rating: 4, review: "Sweet, fragrant with saffron, just the right amount." },
              { name: "Filter Coffee", price: 40, rating: 5, review: "The gold standard for South Indian filter coffee." },
            ],
          },
        ],
      },
      {
        name: "Vidyarthi Bhavan",
        address: "Gandhi Bazaar, Basavanagudi",
        mapsUrl: "https://www.google.com/maps?q=12.9448,77.5747",
        visits: [
          {
            date: "2025-12-02",
            rating: 4,
            review: "Crispy benne dosa, chaotic but worth it.",
            items: [
              { name: "Benne Masala Dosa", price: 85, rating: 4, review: "Crispy golden shell, soft potato inside. Worth the hype." },
              { name: "Idli Vada", price: 70, rating: 3, review: "The idli is pillowy; the vada is just okay." },
            ],
          },
        ],
      },
      {
        name: "Empire Restaurant",
        address: "MG Road",
        mapsUrl: "https://www.google.com/maps?q=12.9716,77.5946",
        visits: [
          {
            date: "2026-04-30",
            rating: 4,
            review: "Solid late-night biryani.",
            items: [
              { name: "Chicken Biryani", price: 240, rating: 4, review: "Consistent, reliable, perfect after 11 PM." },
              { name: "Mutton Seekh Kebab", price: 300, rating: 4, review: "Spicy, chargrilled, pairs perfectly with the biryani." },
            ],
          },
        ],
      },
    ],
  },
];

await sql`truncate items, visits, places, cities restart identity cascade`;

const cityIds = {};
for (const c of cities) {
  const [row] = await sql`
    insert into cities (name, slug, state)
    values (${c.name}, ${slugify(c.name)}, ${c.state})
    returning id, slug
  `;
  cityIds[c.name] = row;
}

for (const { city, places } of data) {
  const c = cityIds[city];
  for (const place of places) {
    const [p] = await sql`
      insert into places (name, slug, image, address, city_id, maps_url)
      values (${place.name}, ${slugify(place.name)}, null, ${place.address}, ${c.id}, ${place.mapsUrl})
      returning id
    `;
    for (const visit of place.visits) {
      const [v] = await sql`
        insert into visits (place_id, date, review, rating)
        values (${p.id}, ${visit.date}, ${orNull(visit.review)}, ${visit.rating})
        returning id
      `;
      for (const item of visit.items) {
        await sql`
          insert into items (visit_id, name, image, price, review, rating)
          values (${v.id}, ${item.name}, null, ${item.price}, ${orNull(item.review)}, ${item.rating})
        `;
      }
    }
  }
}

const counts = await sql`
  select
    (select count(*)::int from cities) as cities,
    (select count(*)::int from places) as places,
    (select count(*)::int from visits) as visits,
    (select count(*)::int from items) as items
`;
console.log("seeded:", counts[0]);

await sql.end();
