import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/admin/",
          "/profile",
          "/onboarding",
          "/login",
          "/search",
          "/pick",
          "/rooms",
          "/~offline",
        ],
      },
    ],
    sitemap: "https://gluttony.psydevx.app/sitemap.xml",
  };
}
