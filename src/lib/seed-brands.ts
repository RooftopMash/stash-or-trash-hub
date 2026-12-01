import type { Brand } from "@/lib/brands";

const entries = [
  ["KOO", "Tinned Fruit", "Agriculture & Food Production"],
  ["KOO", "Tinned/Canned Beans", "Agriculture & Food Production"],
  ["KOO", "Tinned Vegetables", "Agriculture & Food Production"],
  ["Black Cat", "Peanut Butter & Spreads", "Consumer Goods"],
  ["Jungle Oats", "Breakfast Cereals & Oats", "Consumer Goods"],
  ["Doom", "Insecticides & Repellents", "Consumer Goods"],
  ["Fatti's & Moni's", "Pasta", "Agriculture & Food Production"],
  ["All Gold", "Jams & Marmalade", "Agriculture & Food Production"],
  ["Energade", "Sports Drinks", "Sports & Recreation"],
  ["Bathu", "Sneakers & Footwear", "Fashion & Apparel"],
  ["Drip Footwear", "Sneakers & Footwear", "Fashion & Apparel"],
  ["Veldskoen", "Footwear", "Fashion & Apparel"],
  ["GALXBOY", "Streetwear & Apparel", "Fashion & Apparel"],
  ["TSHEPO Denim", "Denim & Apparel", "Fashion & Apparel"],
  ["S.P.C.C", "Streetwear & Apparel", "Fashion & Apparel"],
  ["Freedom of Movement", "Apparel", "Fashion & Apparel"],
  ["Loxion Kulca", "Streetwear & Apparel", "Fashion & Apparel"],
  ["MaXhosa Africa", "High Fashion & Designer", "Luxury & Premium"],
  ["Rich Mnisi", "High Fashion & Designer", "Luxury & Premium"],
  ["Thebe Magugu", "High Fashion & Designer", "Luxury & Premium"],
  ["Pichulik", "Jewellery & Accessories", "Fashion & Apparel"],
  ["Kirsten Goss", "Jewellery & Accessories", "Fashion & Apparel"],
  ["Bellaghy Leather", "Leather Accessories", "Fashion & Apparel"],
  ["First Ascent", "Technical Outerwear & Gear", "Sports & Recreation"],
  ["Cape Union Mart", "Outdoor Gear & Lifestyle", "Retail & E-commerce"],
  ["Hi-Tec SA", "Outdoor Footwear & Gear", "Sports & Recreation"],
  ["African Nature", "Safari & Lifestyle", "Travel, Tourism & Hospitality"],
  ["Jonsson Workwear", "Workwear", "Consumer Goods"],
  ["OTG Active", "Activewear & Fitness", "Sports & Recreation"],
  ["Viva Athletics", "Activewear & Fitness", "Sports & Recreation"],
  ["Mrs Ball's", "Chutney & Pantry", "Agriculture & Food Production"],
  ["Tastic", "Rice & Pantry Staples", "Agriculture & Food Production"],
  ["Beacon", "Snacks & Sweets", "Consumer Goods"],
  ["Sally Williams", "Snacks & Sweets", "Consumer Goods"],
  ["NikNaks", "Snacks & Sweets", "Consumer Goods"],
  ["Chappies", "Confectionery", "Consumer Goods"],
  ["Clover", "Dairy & Proteins", "Agriculture & Food Production"],
  ["Fair Cape", "Dairy", "Agriculture & Food Production"],
  ["Eskort", "Meat & Proteins", "Agriculture & Food Production"],
  ["Oros", "Soft Drinks & Juices", "Agriculture & Food Production"],
  ["Ceres", "Soft Drinks & Juices", "Agriculture & Food Production"],
  ["BOS Iced Tea", "Soft Drinks & Juices", "Agriculture & Food Production"],
  ["Amarula", "Spirits & Liqueurs", "Consumer Goods"],
  ["Inverroche Gin", "Spirits & Liqueurs", "Consumer Goods"],
  ["Musgrave Gin", "Spirits & Liqueurs", "Consumer Goods"],
  ["KWV", "Wine & Spirits", "Consumer Goods"],
  ["Castle Lager", "Beer", "Consumer Goods"],
  ["Savanna Cider", "Cider", "Consumer Goods"],
  ["Devil's Peak Beer", "Craft Beer", "Consumer Goods"],
  ["Africology", "Skincare & Body", "Beauty & Personal Care"],
  ["Portia M", "Skincare & Haircare", "Beauty & Personal Care"],
  ["Woolworths Beauty", "Beauty Retail", "Beauty & Personal Care"],
  ["Inuka", "Beauty & Personal Care", "Beauty & Personal Care"],
  ["Native Child", "Haircare", "Beauty & Personal Care"],
  ["AfroBotanics", "Haircare", "Beauty & Personal Care"],
  ["Ardmore", "Decor & Textiles", "Home, Furniture & Living"],
  ["Skinny laMinx", "Decor & Textiles", "Home, Furniture & Living"],
  ["Mash T Design", "Home Design", "Home, Furniture & Living"],
  ["Rain", "Home Fragrance & Bath", "Home, Furniture & Living"],
  ["Charlotte Rhys", "Home Fragrance & Bath", "Home, Furniture & Living"],
  ["Flickering Grace", "Home Fragrance & Bath", "Home, Furniture & Living"],
] as const;

function slugifySeed(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

const digitalPlatformEntries: Array<
  readonly [string, string, string, string, string, number]
> = [
  // AI Platforms
  ["OpenAI ChatGPT", "Conversational AI assistant & reasoning platform", "AI & Search Platforms", "US", "https://chatgpt.com", 84],
  ["Google Gemini", "Multimodal AI assistant & search intelligence", "AI & Search Platforms", "US", "https://gemini.google.com", 86],
  ["Anthropic Claude", "Safety-focused AI assistant for writing & engineering", "AI & Search Platforms", "US", "https://claude.ai", 88],
  ["Perplexity AI", "Live citation-backed AI answer & search engine", "AI & Search Platforms", "US", "https://perplexity.ai", 85],
  ["Microsoft Copilot", "Productivity & enterprise AI companion", "AI & Search Platforms", "US", "https://copilot.microsoft.com", 79],
  ["xAI Grok", "Real-time conversational AI platform", "AI & Search Platforms", "US", "https://grok.com", 72],
  ["DeepSeek", "Open-weights reasoning & coding AI model platform", "AI & Search Platforms", "CN", "https://deepseek.com", 78],
  ["Hugging Face", "Open AI models, datasets & ML hub", "AI & Search Platforms", "FR", "https://huggingface.co", 89],
  // Search Engines
  ["Google Search", "Global web search engine & knowledge index", "AI & Search Platforms", "US", "https://google.com", 82],
  ["DuckDuckGo", "Privacy-first web search engine", "AI & Search Platforms", "US", "https://duckduckgo.com", 87],
  ["Bing", "Microsoft web search & visual discovery engine", "AI & Search Platforms", "US", "https://bing.com", 74],
  ["Brave Search", "Independent privacy search engine", "AI & Search Platforms", "US", "https://search.brave.com", 84],
  ["Ecosia", "Tree-planting eco-friendly search engine", "AI & Search Platforms", "DE", "https://ecosia.org", 86],
  // Social Media & Messaging
  ["YouTube", "Global video sharing, streaming & creator platform", "Social Media & Messaging", "US", "https://youtube.com", 81],
  ["WhatsApp", "Encrypted global messaging & voice/video calls", "Social Media & Messaging", "US", "https://whatsapp.com", 83],
  ["Instagram", "Photo, Reels & creator social network", "Social Media & Messaging", "US", "https://instagram.com", 73],
  ["TikTok", "Short-form mobile video & live social platform", "Social Media & Messaging", "SG", "https://tiktok.com", 71],
  ["Facebook", "Global social networking & community groups", "Social Media & Messaging", "US", "https://facebook.com", 65],
  ["X (Twitter)", "Real-time microblogging & public town square", "Social Media & Messaging", "US", "https://x.com", 64],
  ["LinkedIn", "Professional network & career marketplace", "Social Media & Messaging", "US", "https://linkedin.com", 78],
  ["Reddit", "Community-moderated forums & discussions", "Social Media & Messaging", "US", "https://reddit.com", 80],
  ["Discord", "Voice, video & community chat servers", "Social Media & Messaging", "US", "https://discord.com", 82],
  ["Telegram", "Fast cloud messaging & broadcast channels", "Social Media & Messaging", "AE", "https://telegram.org", 80],
  // Traditional Credit & Sovereign Rating Agencies (Auditable on SOrT)
  ["Moody's Investors Service", "Global sovereign & corporate credit rating agency (NYSE: MCO) — audited on SOrT for source transparency & neutrality", "Business & Professional Services", "US", "https://moodys.com", 46],
  ["S&P Global Ratings", "Credit ratings, market indices & sovereign assessments (NYSE: SPGI) — audited on SOrT for methodology fairness", "Business & Professional Services", "US", "https://spglobal.com", 44],
  ["Fitch Ratings", "International sovereign & corporate credit rating agency — audited on SOrT for bias & source openness", "Business & Professional Services", "GB", "https://fitchratings.com", 49],
  // Men's & Women's Sports Teams & Parity Leagues
  ["Springboks (SA Men Rugby)", "South Africa national men's rugby union team — four-time World Cup champions", "Sports & Recreation", "ZA", "https://springboks.rugby", 92],
  ["Springbok Women (SA Rugby)", "South Africa national women's rugby union team — competing globally for women's rugby excellence", "Sports & Recreation", "ZA", "https://springboks.rugby", 86],
  ["Banyana Banyana (SA Women)", "South Africa women's national football team — WAFCON Champions", "Sports & Recreation", "ZA", "https://safa.net", 88],
  ["Bafana Bafana (SA Men)", "South Africa men's national football team", "Sports & Recreation", "ZA", "https://safa.net", 76],
  ["Mamelodi Sundowns (Men & Women)", "South African & CAF Champions League powerhouse across men's and women's football", "Sports & Recreation", "ZA", "https://sundownsfc.co.za", 87],
  ["Kaizer Chiefs", "Iconic South African football club founded in Soweto", "Sports & Recreation", "ZA", "https://kaizerchiefs.com", 79],
  ["Orlando Pirates", "Historic South African Premier Division football club", "Sports & Recreation", "ZA", "https://orlandopiratesfc.com", 80],
  ["Proteas Men Cricket", "South Africa national men's cricket team", "Sports & Recreation", "ZA", "https://cricket.co.za", 81],
  ["Proteas Women Cricket", "South Africa national women's cricket team — World Cup finalists", "Sports & Recreation", "ZA", "https://cricket.co.za", 87],
  ["Manchester United", "Global English football club (NYSE: MANU)", "Sports & Recreation", "GB", "https://manutd.com", 72],
  ["Arsenal FC (Men & Women)", "North London Premier League & WSL football club", "Sports & Recreation", "GB", "https://arsenal.com", 84],
  ["FC Barcelona & Femení", "Global football club & dominant UEFA Women's Champions League side", "Sports & Recreation", "ES", "https://fcbarcelona.com", 85],
  ["Real Madrid CF", "European football club & global sports brand", "Sports & Recreation", "ES", "https://realmadrid.com", 86],
];

const internationalEntries = [
  ["Dangote", "Conglomerate", "Business & Finance", "NG"], ["Jumia", "E-commerce", "Retail & E-commerce", "NG"], ["Safaricom", "Telecommunications", "Technology & Telecom", "KE"], ["M-PESA", "Mobile payments", "Technology & Telecom", "KE"], ["MTN", "Telecommunications", "Technology & Telecom", "GH"], ["Ethiopian Airlines", "Airline", "Travel, Tourism & Hospitality", "ET"], ["Emirates", "Airline", "Travel, Tourism & Hospitality", "AE"], ["Tata", "Conglomerate", "Business & Finance", "IN"], ["Infosys", "Technology services", "Technology & Telecom", "IN"], ["Toyota", "Automotive", "Automotive & Mobility", "JP"], ["Sony", "Electronics", "Technology & Telecom", "JP"], ["Samsung", "Electronics", "Technology & Telecom", "KR"], ["Alibaba", "E-commerce", "Retail & E-commerce", "CN"], ["L'Oréal", "Beauty", "Beauty & Personal Care", "FR"], ["IKEA", "Furniture", "Home, Furniture & Living", "SE"], ["Adidas", "Sportswear", "Fashion & Apparel", "DE"], ["LEGO", "Toys", "Consumer Goods", "DK"], ["Spotify", "Music streaming", "Media & Entertainment", "SE"], ["Natura", "Beauty", "Beauty & Personal Care", "BR"], ["Mercado Libre", "E-commerce", "Retail & E-commerce", "AR"], ["Coca-Cola", "Beverages", "Agriculture & Food Production", "US"], ["Microsoft", "Software", "Technology & Telecom", "US"], ["Shopify", "E-commerce software", "Technology & Telecom", "CA"], ["Canva", "Design software", "Technology & Telecom", "AU"], ["Zara", "Fashion retail", "Fashion & Apparel", "ES"], ["Nestlé", "Food & Beverage", "Agriculture & Food Production", "CH"], ["LVMH", "Luxury goods", "Luxury & Premium", "FR"], ["Heineken", "Beverages", "Consumer Goods", "NL"], ["Mercadona", "Supermarkets", "Retail & E-commerce", "ES"], ["Beko", "Home appliances", "Home, Furniture & Living", "TR"],
  ["MobiPay", "Mobile payments", "Technology & Telecom", "TZ"], ["Vodacom Tanzania", "Telecommunications", "Technology & Telecom", "TZ"], ["Zamtel", "Telecommunications", "Technology & Telecom", "ZM"], ["Shoprite Zambia", "Retail", "Retail & E-commerce", "ZM"], ["MTC Namibia", "Telecommunications", "Technology & Telecom", "NA"], ["First National Bank Namibia", "Banking", "Business & Finance", "NA"], ["AIB", "Banking", "Business & Finance", "IE"], ["Ryanair", "Airline", "Travel, Tourism & Hospitality", "IE"], ["H&M", "Fashion retail", "Fashion & Apparel", "SE"], ["Ericsson", "Telecommunications", "Technology & Telecom", "SE"], ["ABB", "Engineering", "Industrial & Manufacturing", "CH"], ["UBS", "Banking", "Business & Finance", "CH"], ["Sasol", "Energy and chemicals", "Energy & Utilities", "ZA"], ["Safaricom Ethiopia", "Telecommunications", "Technology & Telecom", "ET"], ["KCB Group", "Banking", "Business & Finance", "KE"], ["Airtel Africa", "Telecommunications", "Technology & Telecom", "UG"], ["Sonatel", "Telecommunications", "Technology & Telecom", "SN"], ["Maroc Telecom", "Telecommunications", "Technology & Telecom", "MA"], ["Gulf Air", "Airline", "Travel, Tourism & Hospitality", "BH"], ["Qatar Airways", "Airline", "Travel, Tourism & Hospitality", "QA"], ["Etisalat", "Telecommunications", "Technology & Telecom", "AE"], ["Grab", "Mobility and delivery", "Technology & Telecom", "SG"], ["Gojek", "Mobility and delivery", "Technology & Telecom", "ID"], ["Kia", "Automotive", "Automotive & Mobility", "KR"], ["Lotte", "Conglomerate", "Consumer Goods", "KR"], ["Panasonic", "Electronics", "Technology & Telecom", "JP"], ["Rakuten", "E-commerce", "Retail & E-commerce", "JP"], ["BharatPe", "Payments", "Technology & Telecom", "IN"], ["Wipro", "Technology services", "Technology & Telecom", "IN"], ["DHL", "Logistics", "Transport & Logistics", "DE"], ["Siemens", "Engineering", "Industrial & Manufacturing", "DE"], ["Danone", "Food & Beverage", "Agriculture & Food Production", "FR"], ["Carrefour", "Retail", "Retail & E-commerce", "FR"], ["Volvo", "Automotive", "Automotive & Mobility", "SE"], ["Maersk", "Shipping and logistics", "Transport & Logistics", "DK"], ["Klarna", "Payments", "Technology & Telecom", "SE"], ["Patagonia", "Outdoor apparel", "Fashion & Apparel", "US"], ["Nike", "Sportswear", "Fashion & Apparel", "US"], ["Tim Hortons", "Food service", "Travel, Tourism & Hospitality", "CA"], ["Qantas", "Airline", "Travel, Tourism & Hospitality", "AU"], ["Woolworths Australia", "Retail", "Retail & E-commerce", "AU"], ["Falabella", "Retail", "Retail & E-commerce", "CL"], ["Bancolombia", "Banking", "Business & Finance", "CO"], ["YPF", "Energy", "Energy & Utilities", "AR"], ["Havaianas", "Footwear", "Fashion & Apparel", "BR"], ["Pemex", "Energy", "Energy & Utilities", "MX"], ["Kcell", "Telecommunications", "Technology & Telecom", "KZ"], ["LOT Polish Airlines", "Airline", "Travel, Tourism & Hospitality", "PL"], ["Allegro", "E-commerce", "Retail & E-commerce", "PL"], ["Norsk Hydro", "Materials", "Industrial & Manufacturing", "NO"], ["Equinor", "Energy", "Energy & Utilities", "NO"], ["Telia", "Telecommunications", "Technology & Telecom", "SE"],
] as const;

export const INTERNATIONAL_SEED_BRANDS: Brand[] = [
  ...digitalPlatformEntries.map(([name, descriptor, category, country, website, trustScore], index) => {
    const domain = website.replace(/^https?:\/\//, "");
    const favicon = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`;
    return {
      id: `seed-digital-${index + 1}`,
      owner_id: "seed-catalog",
      name,
      slug: slugifySeed(name),
      description: `${descriptor}. Rate & rank globally or by your local country on SOrT.`,
      logo_url: favicon,
      website,
      category,
      country,
      verified: true,
      trust_score: trustScore,
      created_at: "2026-09-09T00:00:00.000Z",
      signedLogoUrl: favicon,
      ownerName: "SOrT Global Web Atlas",
      isAutoSourced: true,
      claimStatus: "unclaimed" as const,
    };
  }),
  ...internationalEntries.map(([name, descriptor, category, country], index) => ({
    id: `seed-global-${index + 1}`, owner_id: "seed-catalog", name, slug: `${slugifySeed(name)}-${country.toLowerCase()}`, description: `${descriptor} brand from ${country}. Community verification is still open.`, logo_url: null, website: null, category, country, verified: false, trust_score: 0, created_at: "2026-09-09T00:00:00.000Z", signedLogoUrl: null, ownerName: "SOT catalog",
  })),
];

export const SOUTH_AFRICAN_SEED_BRANDS: Brand[] = entries.map(
  ([name, descriptor, category], index) => ({
    id: `seed-za-${index + 1}`,
    owner_id: "seed-catalog",
    name,
    slug: `${slugifySeed(name)}-za`,
    description: `${descriptor} brand catalogued for South Africa. Community verification is still open.`,
    logo_url: null,
    website: null,
    category,
    country: "ZA",
    verified: false,
    trust_score: 0,
    created_at: "2026-09-09T00:00:00.000Z",
    signedLogoUrl: null,
    ownerName: "SOT catalog",
  }),
);
