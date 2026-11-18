import type { MetadataRoute } from "next";

import { absoluteUrl } from "@/config/site";

export default function robots(): MetadataRoute.Robots {
  // Prevent search engines from indexing Vercel Staging / Preview deployments.
  if (process.env["VERCEL_ENV"] === "preview") {
    return {
      rules: [{ userAgent: "*", disallow: "/" }],
    };
  }

  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: ["/api/", "/design-system", "/admin"] },
    ],
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
