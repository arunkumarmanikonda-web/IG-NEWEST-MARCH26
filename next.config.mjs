import { siteConfig } from "./lib/seo.mjs";
export default {
  poweredByHeader: false,
  serverExternalPackages: ["fflate","pdfjs-dist", "@napi-rs/canvas", "tesseract.js", "tesseract.js-core", "sharp"],
  outputFileTracingIncludes: {
    "/*": ["./lib/archive-worker.mjs", "./lib/identity-ocr.mjs", "./lib/identity-evidence.mjs", "./node_modules/fflate/**"],
    "/api/account/identity-check": ["./node_modules/tesseract.js/src/**", "./node_modules/tesseract.js-core/**", "./node_modules/@tesseract.js-data/eng/4.0.0_best_int/**", "./node_modules/pdfjs-dist/legacy/build/**", "./node_modules/pdfjs-dist/standard_fonts/**", "./node_modules/pdfjs-dist/wasm/**", "./node_modules/@napi-rs/canvas*/**"],
    "/insights/*/edition.pdf": ["./public/logo-white.png", "./public/logo-dark.png", "./public/images/perspectives/press-*.jpg", "./public/images/dining.jpg", "./public/images/city.jpg", "./public/images/arun.jpg", "./public/images/pavan.jpg", "./public/images/amit.png", "./assets/fonts/briefs/**", "./assets/fonts/IG-Card.ttf", "./assets/journal/*"],
    "/opportunities/*/brief.pdf": ["./public/logo-dark.png", "./public/logo-white.png", "./public/images/**", "./assets/fonts/briefs/**", "./node_modules/@napi-rs/canvas*/**"],
    "/api/listings/*/brief.pdf": ["./public/logo-dark.png", "./public/logo-white.png", "./public/images/**", "./assets/fonts/briefs/**", "./node_modules/@napi-rs/canvas*/**"],
    "/admin/content/*/brief.pdf": ["./public/logo-dark.png", "./public/logo-white.png", "./public/images/**", "./assets/fonts/briefs/**", "./node_modules/@napi-rs/canvas*/**"],
    "/api/admin/collections": ["./public/logo-dark.png", "./assets/fonts/IG-Card.ttf", "./node_modules/@napi-rs/canvas*/**"],
    "/api/admin/brand-catalogue": ["./node_modules/pdfjs-dist/legacy/build/**", "./node_modules/pdfjs-dist/standard_fonts/**", "./node_modules/pdfjs-dist/cmaps/**", "./node_modules/pdfjs-dist/wasm/**", "./node_modules/@napi-rs/canvas*/**"],
    "/api/internal/email-worker": ["./public/logo-white.png", "./public/logo-dark.png", "./public/images/arun.jpg", "./public/images/pavan.jpg", "./public/images/amit.png", "./assets/fonts/briefs/**", "./assets/fonts/IG-Card.ttf", "./scripts/private-file-tools.py","./node_modules/pdfjs-dist/legacy/build/**", "./node_modules/pdfjs-dist/standard_fonts/**", "./node_modules/pdfjs-dist/cmaps/**", "./node_modules/pdfjs-dist/wasm/**", "./node_modules/@napi-rs/canvas*/**"],
    "/api/admin/intake": ["./node_modules/pdfjs-dist/legacy/build/**", "./node_modules/pdfjs-dist/wasm/**", "./node_modules/@napi-rs/canvas*/**"],
    "/api/data-room/file": [
      "./node_modules/pdfjs-dist/legacy/build/**",
      "./node_modules/pdfjs-dist/standard_fonts/**",
      "./node_modules/pdfjs-dist/cmaps/**",
      "./node_modules/pdfjs-dist/wasm/**",
      "./node_modules/@napi-rs/canvas*/**",
    ],
  },
  async redirects() {
    return [
      { source: "/portal", destination: "/login", permanent: true },
      { source: "/compare", destination: "/shortlist", permanent: true },
      { source: "/legal/terms", destination: "/terms", permanent: true },
      { source: "/works", destination: "/our-work", permanent: true },
      { source: "/services", destination: "/practices", permanent: true },
      { source: "/listings", destination: "/opportunities", permanent: true },
      {
        source: "/listings/:slug",
        destination: "/opportunities/:slug",
        permanent: true,
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          ...(!siteConfig().indexable
            ? [{ key: "X-Robots-Tag", value: "noindex, nofollow" }]
            : []),
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },
};
