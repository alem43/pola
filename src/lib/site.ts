export const SITE = {
  name: "Pola",
  tagline: "Split it. Settle it. Pola-pola.",
  description:
    "A shared ledger for trips, flats and dinners. One link for the whole group. No app, no accounts, no limit on expenses.",
  // Legal details shown on /terms and /privacy. Fill these in before launch.
  operator: {
    name: "[Your full legal name]",
    address: "[Street and number, postcode, city], Bosnia and Herzegovina",
    email: "hello@[your-domain]",
  },
  legalUpdated: "8 December 2026",
} as const;

export const PASS = {
  price: "€2.99",
  days: 30,
  scans: 50,
} as const;
