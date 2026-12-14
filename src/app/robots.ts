import type { MetadataRoute } from "next";
import { getCanonicalSiteUrl } from "@/lib/types";

export default function robots(): MetadataRoute.Robots {
  const base = getCanonicalSiteUrl();
  return {
    rules: [{ userAgent: "*", allow: ["/", "/gift/"], disallow: ["/admin", "/api/"] }],
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
