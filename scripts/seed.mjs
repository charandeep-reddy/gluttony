import postgres from "postgres";

const sql = postgres(process.env.DATABASE_URL, { max: 1 });

const slugify = (s) =>
  s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

const orNull = (v) => v ?? null;

/** Free Unsplash stock (images.unsplash.com) — food / restaurant themed. */
const img = (id, w = 800, h = 500) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&h=${h}&q=80`;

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
        image: img("photo-1517248135467-4c7edcad34c4"),
        visits: [
          {
            date: "2025-11-08",
            rating: 5,
            review: "Legendary dum biryani, worth every minute of the wait.",
            items: [
              {
                name: "Chicken Dum Biryani",
                price: 280,
                rating: 5,
                review: "Fragrant, spicy, perfect masala rice.",
                image: img("photo-1589302168068-964664d93dc0"),
              },
              {
                name: "Mutton Dum Biryani",
                price: 380,
                rating: 4,
                review: "Good but slightly tough today.",
                image: img("photo-1563379091339-03b21ab4a4f8"),
              },
              {
                name: "Double Ka Meetha",
                price: 120,
                rating: 4,
                review: "Rich, caramelized, the perfect sweet finish.",
                image: img("photo-1571115177098-24ec42ced0ad"),
              },
            ],
          },
          {
            date: "2026-02-14",
            rating: 4,
            review: "Still great, queue is longer than ever.",
            items: [
              {
                name: "Chicken Dum Biryani",
                price: 300,
                rating: 4,
                review: "Just as good as last time, consistent.",
                image: img("photo-1631515243349-e0cb75fb8d3a"),
              },
              {
                name: "Gulab Jamun",
                price: 60,
                rating: 5,
                review: "Warm, pillowy soft, soaked just right.",
                image: img("photo-1666190092159-3171d0e51ba1"),
              },
            ],
          },
        ],
      },
      {
        name: "Paradise Biryani",
        address: "Paradise Circle, Secunderabad",
        mapsUrl: "https://www.google.com/maps?q=17.4399,78.4983",
        image: img("photo-1555396273-367ea4eb4db5"),
        visits: [
          {
            date: "2025-09-21",
            rating: 3,
            review: "Touristy but the biryani is consistent.",
            items: [
              {
                name: "Chicken Biryani",
                price: 260,
                rating: 3,
                review: "Decent but lacks the punch of smaller joints.",
                image: img("photo-1599043513900-ed6fe01d3833"),
              },
              {
                name: "Kebab Platter",
                price: 340,
                rating: 4,
                review: "Tender, well-marinated. The highlight of the meal.",
                image: img("photo-1603360946369-dc9bb6258143"),
              },
            ],
          },
        ],
      },
      {
        name: "Spice Villa",
        address: "Ameerpet",
        mapsUrl: "https://www.google.com/maps?q=17.434,78.4428",
        image: img("photo-1414235077428-338989a2e8c0"),
        visits: [
          {
            date: "2026-07-20",
            rating: 5,
            review: "Hidden gem, generous portions.",
            items: [
              {
                name: "Paneer Tikka",
                price: 240,
                rating: 5,
                review: "Charred edges, soft inside, spice balance is spot on.",
                image: img("photo-1567188040759-fb8a883dc6d8"),
              },
              {
                name: "Butter Naan",
                price: 45,
                rating: 4,
                review: "Fluffy and buttery, perfect for the tikka.",
                image: img("photo-1626074353765-517a681e40be"),
              },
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
        image: img("photo-1514933651103-005eec06c04b"),
        visits: [
          {
            date: "2026-05-12",
            rating: 4,
            review: "Great local biryani spot.",
            items: [
              {
                name: "Chicken Biryani",
                price: 250,
                rating: 4,
                review: "Fragrant rice, generous chicken, hits the spot.",
                image: img("photo-1585937421612-70a008356fbe"),
              },
              {
                name: "Mutton Biryani",
                price: 350,
                rating: 5,
                review: "Slow-cooked perfection, meat falls off the bone.",
                image: img("photo-1645177628172-a94c1f96e6db"),
              },
            ],
          },
          {
            date: "2026-06-03",
            rating: 3,
            review: "Crowded on weekends, service was slow.",
            items: [
              {
                name: "Chicken Biryani",
                price: 220,
                rating: 3,
                review: "A bit dry today, still decent.",
                image: img("photo-1563379091339-03b21ab4a4f8", 800, 500),
              },
              {
                name: "Sweet Lassi",
                price: 60,
                rating: 5,
                review: "Thick, creamy, the best thing about this visit.",
                image: img("photo-1623065422902-30a2d299bbe4"),
              },
            ],
          },
        ],
      },
      {
        name: "Sri Lakshmi Mess",
        address: "Railway Station Road",
        mapsUrl: "https://www.google.com/maps?q=14.676,77.5943",
        image: img("photo-1559339352-11d035aa65de"),
        visits: [
          {
            date: "2026-03-18",
            rating: 4,
            review: "Home-style meals, unlimited thali is a steal.",
            items: [
              {
                name: "Veg Thali",
                price: 150,
                rating: 4,
                review: "Unlimited servings, every curry hits the spot.",
                image: img("photo-1567337710282-00832b945355"),
              },
              {
                name: "Curd Rice",
                price: 80,
                rating: 5,
                review: "Perfectly tempered, a light, soothing finish.",
                image: img("photo-1601050690597-df0568f70950"),
              },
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
        image: img("photo-1517248135467-4c7edcad34c4", 800, 500),
        visits: [
          {
            date: "2026-01-25",
            rating: 5,
            review: "The rava idli is world class. Go early.",
            items: [
              {
                name: "Rava Idli",
                price: 120,
                rating: 5,
                review: "Fluffy, steaming hot, dipped in ghee. Unreal.",
                image: img("photo-1589301760014-d929f3979dbc"),
              },
              {
                name: "Kesari Bath",
                price: 90,
                rating: 4,
                review: "Sweet, fragrant with saffron, just the right amount.",
                image: img("photo-1488477181946-6428a0291777"),
              },
              {
                name: "Filter Coffee",
                price: 40,
                rating: 5,
                review: "The gold standard for South Indian filter coffee.",
                image: img("photo-1495474472287-4d71bcdd2085"),
              },
            ],
          },
        ],
      },
      {
        name: "Vidyarthi Bhavan",
        address: "Gandhi Bazaar, Basavanagudi",
        mapsUrl: "https://www.google.com/maps?q=12.9448,77.5747",
        image: img("photo-1552566626-52f8b828add9"),
        visits: [
          {
            date: "2025-12-02",
            rating: 4,
            review: "Crispy benne dosa, chaotic but worth it.",
            items: [
              {
                name: "Benne Masala Dosa",
                price: 85,
                rating: 4,
                review: "Crispy golden shell, soft potato inside. Worth the hype.",
                image: img("photo-1668236543090-82eba5ee2976"),
              },
              {
                name: "Idli Vada",
                price: 70,
                rating: 3,
                review: "The idli is pillowy; the vada is just okay.",
                image: img("photo-1630383249896-424e482df505"),
              },
            ],
          },
        ],
      },
      {
        name: "Empire Restaurant",
        address: "MG Road",
        mapsUrl: "https://www.google.com/maps?q=12.9716,77.5946",
        image: img("photo-1466978913421-dad2ebd01d17"),
        visits: [
          {
            date: "2026-04-30",
            rating: 4,
            review: "Solid late-night biryani.",
            items: [
              {
                name: "Chicken Biryani",
                price: 240,
                rating: 4,
                review: "Consistent, reliable, perfect after 11 PM.",
                image: img("photo-1589302168068-964664d93dc0", 800, 500),
              },
              {
                name: "Mutton Seekh Kebab",
                price: 300,
                rating: 4,
                review: "Spicy, chargrilled, pairs perfectly with the biryani.",
                image: img("photo-1599487488170-d11ec9c172f3"),
              },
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
      values (${place.name}, ${slugify(place.name)}, ${place.image}, ${place.address}, ${c.id}, ${place.mapsUrl})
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
          values (${v.id}, ${item.name}, ${orNull(item.image)}, ${item.price}, ${orNull(item.review)}, ${item.rating})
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
