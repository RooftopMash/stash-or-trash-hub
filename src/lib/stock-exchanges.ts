export interface BrandStockListing {
  symbol: string;
  exchange: string;
  exchangeCountry: string;
  exchangeName: string;
  officialExchangeUrl: string;
  yahooFinanceUrl: string;
  tradingViewUrl: string;
  currency: string;
}

const BRAND_STOCK_LISTINGS: Record<string, BrandStockListing> = {
  // South Africa (JSE)
  shoprite: {
    symbol: "SHP.JO",
    exchange: "JSE",
    exchangeCountry: "ZA",
    exchangeName: "Johannesburg Stock Exchange",
    officialExchangeUrl: "https://www.jse.co.za/",
    yahooFinanceUrl: "https://finance.yahoo.com/quote/SHP.JO",
    tradingViewUrl: "https://www.tradingview.com/symbols/JSE-SHP/",
    currency: "ZAc",
  },
  "woolworths-south-africa": {
    symbol: "WHL.JO",
    exchange: "JSE",
    exchangeCountry: "ZA",
    exchangeName: "Johannesburg Stock Exchange",
    officialExchangeUrl: "https://www.jse.co.za/",
    yahooFinanceUrl: "https://finance.yahoo.com/quote/WHL.JO",
    tradingViewUrl: "https://www.tradingview.com/symbols/JSE-WHL/",
    currency: "ZAc",
  },
  woolworths: {
    symbol: "WHL.JO",
    exchange: "JSE",
    exchangeCountry: "ZA",
    exchangeName: "Johannesburg Stock Exchange",
    officialExchangeUrl: "https://www.jse.co.za/",
    yahooFinanceUrl: "https://finance.yahoo.com/quote/WHL.JO",
    tradingViewUrl: "https://www.tradingview.com/symbols/JSE-WHL/",
    currency: "ZAc",
  },
  "pick-n-pay": {
    symbol: "PIK.JO",
    exchange: "JSE",
    exchangeCountry: "ZA",
    exchangeName: "Johannesburg Stock Exchange",
    officialExchangeUrl: "https://www.jse.co.za/",
    yahooFinanceUrl: "https://finance.yahoo.com/quote/PIK.JO",
    tradingViewUrl: "https://www.tradingview.com/symbols/JSE-PIK/",
    currency: "ZAc",
  },
  "capitec-bank": {
    symbol: "CPI.JO",
    exchange: "JSE",
    exchangeCountry: "ZA",
    exchangeName: "Johannesburg Stock Exchange",
    officialExchangeUrl: "https://www.jse.co.za/",
    yahooFinanceUrl: "https://finance.yahoo.com/quote/CPI.JO",
    tradingViewUrl: "https://www.tradingview.com/symbols/JSE-CPI/",
    currency: "ZAc",
  },
  capitec: {
    symbol: "CPI.JO",
    exchange: "JSE",
    exchangeCountry: "ZA",
    exchangeName: "Johannesburg Stock Exchange",
    officialExchangeUrl: "https://www.jse.co.za/",
    yahooFinanceUrl: "https://finance.yahoo.com/quote/CPI.JO",
    tradingViewUrl: "https://www.tradingview.com/symbols/JSE-CPI/",
    currency: "ZAc",
  },
  "standard-bank": {
    symbol: "SBK.JO",
    exchange: "JSE",
    exchangeCountry: "ZA",
    exchangeName: "Johannesburg Stock Exchange",
    officialExchangeUrl: "https://www.jse.co.za/",
    yahooFinanceUrl: "https://finance.yahoo.com/quote/SBK.JO",
    tradingViewUrl: "https://www.tradingview.com/symbols/JSE-SBK/",
    currency: "ZAc",
  },
  "first-national-bank-fnb": {
    symbol: "FSR.JO",
    exchange: "JSE",
    exchangeCountry: "ZA",
    exchangeName: "Johannesburg Stock Exchange (FirstRand)",
    officialExchangeUrl: "https://www.jse.co.za/",
    yahooFinanceUrl: "https://finance.yahoo.com/quote/FSR.JO",
    tradingViewUrl: "https://www.tradingview.com/symbols/JSE-FSR/",
    currency: "ZAc",
  },
  mtn: {
    symbol: "MTN.JO",
    exchange: "JSE",
    exchangeCountry: "ZA",
    exchangeName: "Johannesburg Stock Exchange",
    officialExchangeUrl: "https://www.jse.co.za/",
    yahooFinanceUrl: "https://finance.yahoo.com/quote/MTN.JO",
    tradingViewUrl: "https://www.tradingview.com/symbols/JSE-MTN/",
    currency: "ZAc",
  },
  "mtn-south-africa": {
    symbol: "MTN.JO",
    exchange: "JSE",
    exchangeCountry: "ZA",
    exchangeName: "Johannesburg Stock Exchange",
    officialExchangeUrl: "https://www.jse.co.za/",
    yahooFinanceUrl: "https://finance.yahoo.com/quote/MTN.JO",
    tradingViewUrl: "https://www.tradingview.com/symbols/JSE-MTN/",
    currency: "ZAc",
  },
  vodacom: {
    symbol: "VOD.JO",
    exchange: "JSE",
    exchangeCountry: "ZA",
    exchangeName: "Johannesburg Stock Exchange",
    officialExchangeUrl: "https://www.jse.co.za/",
    yahooFinanceUrl: "https://finance.yahoo.com/quote/VOD.JO",
    tradingViewUrl: "https://www.tradingview.com/symbols/JSE-VOD/",
    currency: "ZAc",
  },
  sasol: {
    symbol: "SOL.JO",
    exchange: "JSE",
    exchangeCountry: "ZA",
    exchangeName: "Johannesburg Stock Exchange",
    officialExchangeUrl: "https://www.jse.co.za/",
    yahooFinanceUrl: "https://finance.yahoo.com/quote/SOL.JO",
    tradingViewUrl: "https://www.tradingview.com/symbols/JSE-SOL/",
    currency: "ZAc",
  },
  discovery: {
    symbol: "DSY.JO",
    exchange: "JSE",
    exchangeCountry: "ZA",
    exchangeName: "Johannesburg Stock Exchange",
    officialExchangeUrl: "https://www.jse.co.za/",
    yahooFinanceUrl: "https://finance.yahoo.com/quote/DSY.JO",
    tradingViewUrl: "https://www.tradingview.com/symbols/JSE-DSY/",
    currency: "ZAc",
  },
  // Global Tech, AI, Search, Social & Sports
  microsoft: {
    symbol: "MSFT",
    exchange: "NASDAQ",
    exchangeCountry: "US",
    exchangeName: "NASDAQ Global Select",
    officialExchangeUrl: "https://www.nasdaq.com/market-activity/stocks/msft",
    yahooFinanceUrl: "https://finance.yahoo.com/quote/MSFT",
    tradingViewUrl: "https://www.tradingview.com/symbols/NASDAQ-MSFT/",
    currency: "USD",
  },
  "microsoft-copilot": {
    symbol: "MSFT",
    exchange: "NASDAQ",
    exchangeCountry: "US",
    exchangeName: "NASDAQ Global Select",
    officialExchangeUrl: "https://www.nasdaq.com/market-activity/stocks/msft",
    yahooFinanceUrl: "https://finance.yahoo.com/quote/MSFT",
    tradingViewUrl: "https://www.tradingview.com/symbols/NASDAQ-MSFT/",
    currency: "USD",
  },
  bing: {
    symbol: "MSFT",
    exchange: "NASDAQ",
    exchangeCountry: "US",
    exchangeName: "NASDAQ Global Select",
    officialExchangeUrl: "https://www.nasdaq.com/market-activity/stocks/msft",
    yahooFinanceUrl: "https://finance.yahoo.com/quote/MSFT",
    tradingViewUrl: "https://www.tradingview.com/symbols/NASDAQ-MSFT/",
    currency: "USD",
  },
  "google-search": {
    symbol: "GOOGL",
    exchange: "NASDAQ",
    exchangeCountry: "US",
    exchangeName: "NASDAQ (Alphabet Inc.)",
    officialExchangeUrl: "https://www.nasdaq.com/market-activity/stocks/googl",
    yahooFinanceUrl: "https://finance.yahoo.com/quote/GOOGL",
    tradingViewUrl: "https://www.tradingview.com/symbols/NASDAQ-GOOGL/",
    currency: "USD",
  },
  "google-gemini": {
    symbol: "GOOGL",
    exchange: "NASDAQ",
    exchangeCountry: "US",
    exchangeName: "NASDAQ (Alphabet Inc.)",
    officialExchangeUrl: "https://www.nasdaq.com/market-activity/stocks/googl",
    yahooFinanceUrl: "https://finance.yahoo.com/quote/GOOGL",
    tradingViewUrl: "https://www.tradingview.com/symbols/NASDAQ-GOOGL/",
    currency: "USD",
  },
  youtube: {
    symbol: "GOOGL",
    exchange: "NASDAQ",
    exchangeCountry: "US",
    exchangeName: "NASDAQ (Alphabet Inc.)",
    officialExchangeUrl: "https://www.nasdaq.com/market-activity/stocks/googl",
    yahooFinanceUrl: "https://finance.yahoo.com/quote/GOOGL",
    tradingViewUrl: "https://www.tradingview.com/symbols/NASDAQ-GOOGL/",
    currency: "USD",
  },
  facebook: {
    symbol: "META",
    exchange: "NASDAQ",
    exchangeCountry: "US",
    exchangeName: "NASDAQ (Meta Platforms)",
    officialExchangeUrl: "https://www.nasdaq.com/market-activity/stocks/meta",
    yahooFinanceUrl: "https://finance.yahoo.com/quote/META",
    tradingViewUrl: "https://www.tradingview.com/symbols/NASDAQ-META/",
    currency: "USD",
  },
  instagram: {
    symbol: "META",
    exchange: "NASDAQ",
    exchangeCountry: "US",
    exchangeName: "NASDAQ (Meta Platforms)",
    officialExchangeUrl: "https://www.nasdaq.com/market-activity/stocks/meta",
    yahooFinanceUrl: "https://finance.yahoo.com/quote/META",
    tradingViewUrl: "https://www.tradingview.com/symbols/NASDAQ-META/",
    currency: "USD",
  },
  whatsapp: {
    symbol: "META",
    exchange: "NASDAQ",
    exchangeCountry: "US",
    exchangeName: "NASDAQ (Meta Platforms)",
    officialExchangeUrl: "https://www.nasdaq.com/market-activity/stocks/meta",
    yahooFinanceUrl: "https://finance.yahoo.com/quote/META",
    tradingViewUrl: "https://www.tradingview.com/symbols/NASDAQ-META/",
    currency: "USD",
  },
  reddit: {
    symbol: "RDDT",
    exchange: "NYSE",
    exchangeCountry: "US",
    exchangeName: "New York Stock Exchange",
    officialExchangeUrl: "https://www.nyse.com/quote/XNYS:RDDT",
    yahooFinanceUrl: "https://finance.yahoo.com/quote/RDDT",
    tradingViewUrl: "https://www.tradingview.com/symbols/NYSE-RDDT/",
    currency: "USD",
  },
  snapchat: {
    symbol: "SNAP",
    exchange: "NYSE",
    exchangeCountry: "US",
    exchangeName: "New York Stock Exchange",
    officialExchangeUrl: "https://www.nyse.com/quote/XNYS:SNAP",
    yahooFinanceUrl: "https://finance.yahoo.com/quote/SNAP",
    tradingViewUrl: "https://www.tradingview.com/symbols/NYSE-SNAP/",
    currency: "USD",
  },
  "coca-cola": {
    symbol: "KO",
    exchange: "NYSE",
    exchangeCountry: "US",
    exchangeName: "New York Stock Exchange",
    officialExchangeUrl: "https://www.nyse.com/quote/XNYS:KO",
    yahooFinanceUrl: "https://finance.yahoo.com/quote/KO",
    tradingViewUrl: "https://www.tradingview.com/symbols/NYSE-KO/",
    currency: "USD",
  },
  nike: {
    symbol: "NKE",
    exchange: "NYSE",
    exchangeCountry: "US",
    exchangeName: "New York Stock Exchange",
    officialExchangeUrl: "https://www.nyse.com/quote/XNYS:NKE",
    yahooFinanceUrl: "https://finance.yahoo.com/quote/NKE",
    tradingViewUrl: "https://www.tradingview.com/symbols/NYSE-NKE/",
    currency: "USD",
  },
  adidas: {
    symbol: "ADS.DE",
    exchange: "XETRA",
    exchangeCountry: "DE",
    exchangeName: "Deutsche Börse XETRA",
    officialExchangeUrl: "https://www.boerse-frankfurt.de/equity/adidas-ag",
    yahooFinanceUrl: "https://finance.yahoo.com/quote/ADS.DE",
    tradingViewUrl: "https://www.tradingview.com/symbols/XETR-ADS/",
    currency: "EUR",
  },
  lvmh: {
    symbol: "MC.PA",
    exchange: "EURONEXT",
    exchangeCountry: "FR",
    exchangeName: "Euronext Paris",
    officialExchangeUrl: "https://live.euronext.com/en/product/equities/FR0000121014-XPAR",
    yahooFinanceUrl: "https://finance.yahoo.com/quote/MC.PA",
    tradingViewUrl: "https://www.tradingview.com/symbols/EURONEXT-MC/",
    currency: "EUR",
  },
  toyota: {
    symbol: "7203.T",
    exchange: "TSE",
    exchangeCountry: "JP",
    exchangeName: "Tokyo Stock Exchange",
    officialExchangeUrl: "https://www.jpx.co.jp/english/",
    yahooFinanceUrl: "https://finance.yahoo.com/quote/7203.T",
    tradingViewUrl: "https://www.tradingview.com/symbols/TSE-7203/",
    currency: "JPY",
  },
  sony: {
    symbol: "6758.T",
    exchange: "TSE",
    exchangeCountry: "JP",
    exchangeName: "Tokyo Stock Exchange",
    officialExchangeUrl: "https://www.jpx.co.jp/english/",
    yahooFinanceUrl: "https://finance.yahoo.com/quote/6758.T",
    tradingViewUrl: "https://www.tradingview.com/symbols/TSE-6758/",
    currency: "JPY",
  },
  samsung: {
    symbol: "005930.KS",
    exchange: "KRX",
    exchangeCountry: "KR",
    exchangeName: "Korea Exchange",
    officialExchangeUrl: "https://global.krx.co.kr/",
    yahooFinanceUrl: "https://finance.yahoo.com/quote/005930.KS",
    tradingViewUrl: "https://www.tradingview.com/symbols/KRX-005930/",
    currency: "KRW",
  },
  spotify: {
    symbol: "SPOT",
    exchange: "NYSE",
    exchangeCountry: "US",
    exchangeName: "New York Stock Exchange",
    officialExchangeUrl: "https://www.nyse.com/quote/XNYS:SPOT",
    yahooFinanceUrl: "https://finance.yahoo.com/quote/SPOT",
    tradingViewUrl: "https://www.tradingview.com/symbols/NYSE-SPOT/",
    currency: "USD",
  },
  shopify: {
    symbol: "SHOP",
    exchange: "NYSE",
    exchangeCountry: "CA",
    exchangeName: "NYSE / TSX",
    officialExchangeUrl: "https://www.nyse.com/quote/XNYS:SHOP",
    yahooFinanceUrl: "https://finance.yahoo.com/quote/SHOP",
    tradingViewUrl: "https://www.tradingview.com/symbols/NYSE-SHOP/",
    currency: "USD",
  },
  "manchester-united": {
    symbol: "MANU",
    exchange: "NYSE",
    exchangeCountry: "GB",
    exchangeName: "New York Stock Exchange (Football Club)",
    officialExchangeUrl: "https://www.nyse.com/quote/XNYS:MANU",
    yahooFinanceUrl: "https://finance.yahoo.com/quote/MANU",
    tradingViewUrl: "https://www.tradingview.com/symbols/NYSE-MANU/",
    currency: "USD",
  },
  "moody-s-investors-service": {
    symbol: "MCO",
    exchange: "NYSE",
    exchangeCountry: "US",
    exchangeName: "New York Stock Exchange (Moody's Corp.)",
    officialExchangeUrl: "https://www.nyse.com/quote/XNYS:MCO",
    yahooFinanceUrl: "https://finance.yahoo.com/quote/MCO",
    tradingViewUrl: "https://www.tradingview.com/symbols/NYSE-MCO/",
    currency: "USD",
  },
  "s-p-global-ratings": {
    symbol: "SPGI",
    exchange: "NYSE",
    exchangeCountry: "US",
    exchangeName: "New York Stock Exchange (S&P Global Inc.)",
    officialExchangeUrl: "https://www.nyse.com/quote/XNYS:SPGI",
    yahooFinanceUrl: "https://finance.yahoo.com/quote/SPGI",
    tradingViewUrl: "https://www.tradingview.com/symbols/NYSE-SPGI/",
    currency: "USD",
  },
  "fitch-ratings": {
    symbol: "TRI",
    exchange: "NYSE",
    exchangeCountry: "US",
    exchangeName: "Hearst / Fitch Group Reference Market Portal",
    officialExchangeUrl: "https://www.fitchratings.com/",
    yahooFinanceUrl: "https://finance.yahoo.com/quote/MCO",
    tradingViewUrl: "https://www.tradingview.com/markets/stocks-usa/",
    currency: "USD",
  },
  safaricom: {
    symbol: "SCOM.NR",
    exchange: "NSE",
    exchangeCountry: "KE",
    exchangeName: "Nairobi Securities Exchange",
    officialExchangeUrl: "https://www.nse.co.ke/",
    yahooFinanceUrl: "https://finance.yahoo.com/quote/SCOM.NR",
    tradingViewUrl: "https://www.tradingview.com/symbols/NSEKE-SCOM/",
    currency: "KES",
  },
  dangote: {
    symbol: "DANGCEM.LG",
    exchange: "NGX",
    exchangeCountry: "NG",
    exchangeName: "Nigerian Exchange Group",
    officialExchangeUrl: "https://ngxgroup.com/",
    yahooFinanceUrl: "https://finance.yahoo.com/quote/DANGCEM.LG",
    tradingViewUrl: "https://www.tradingview.com/symbols/NSENG-DANGCEM/",
    currency: "NGN",
  },
};

export const MAJOR_EXCHANGE_DIRECTORY = [
  { code: "JSE", name: "Johannesburg Stock Exchange", country: "South Africa", url: "https://www.jse.co.za/" },
  { code: "NYSE", name: "New York Stock Exchange", country: "United States", url: "https://www.nyse.com/" },
  { code: "NASDAQ", name: "NASDAQ Global Market", country: "United States", url: "https://www.nasdaq.com/" },
  { code: "LSE", name: "London Stock Exchange", country: "United Kingdom", url: "https://www.londonstockexchange.com/" },
  { code: "NGX", name: "Nigerian Exchange Group", country: "Nigeria", url: "https://ngxgroup.com/" },
  { code: "NSE", name: "Nairobi Securities Exchange", country: "Kenya", url: "https://www.nse.co.ke/" },
  { code: "EURONEXT", name: "Euronext European Markets", country: "Europe", url: "https://live.euronext.com/" },
  { code: "XETRA", name: "Deutsche Börse Frankfurt", country: "Germany", url: "https://www.boerse-frankfurt.de/" },
  { code: "TSE", name: "Tokyo Stock Exchange (JPX)", country: "Japan", url: "https://www.jpx.co.jp/english/" },
  { code: "KRX", name: "Korea Exchange", country: "South Korea", url: "https://global.krx.co.kr/" },
] as const;

export function buildExchangeUrlsForSymbol(symbol: string): BrandStockListing {
  const clean = symbol.trim().toUpperCase();
  const suffix = clean.includes(".") ? clean.split(".").pop() || "" : "";
  let exchange = "GLOBAL";
  let exchangeName = "Global Public Equities Exchange";
  let exchangeCountry = "US";
  let officialExchangeUrl = `https://finance.yahoo.com/quote/${encodeURIComponent(clean)}`;

  if (suffix === "JO") {
    exchange = "JSE";
    exchangeName = "Johannesburg Stock Exchange";
    exchangeCountry = "ZA";
    officialExchangeUrl = "https://www.jse.co.za/";
  } else if (suffix === "L") {
    exchange = "LSE";
    exchangeName = "London Stock Exchange";
    exchangeCountry = "GB";
    officialExchangeUrl = "https://www.londonstockexchange.com/";
  } else if (suffix === "DE") {
    exchange = "XETRA";
    exchangeName = "Deutsche Börse XETRA";
    exchangeCountry = "DE";
    officialExchangeUrl = "https://www.boerse-frankfurt.de/";
  } else if (suffix === "PA") {
    exchange = "EURONEXT";
    exchangeName = "Euronext Paris";
    exchangeCountry = "FR";
    officialExchangeUrl = "https://live.euronext.com/";
  } else if (suffix === "T") {
    exchange = "TSE";
    exchangeName = "Tokyo Stock Exchange";
    exchangeCountry = "JP";
    officialExchangeUrl = "https://www.jpx.co.jp/english/";
  } else if (suffix === "LG") {
    exchange = "NGX";
    exchangeName = "Nigerian Exchange Group";
    exchangeCountry = "NG";
    officialExchangeUrl = "https://ngxgroup.com/";
  } else if (suffix === "NR") {
    exchange = "NSE";
    exchangeName = "Nairobi Securities Exchange";
    exchangeCountry = "KE";
    officialExchangeUrl = "https://www.nse.co.ke/";
  } else {
    exchange = "NYSE / NASDAQ";
    exchangeName = "US Public Equities (NYSE / NASDAQ)";
    officialExchangeUrl = `https://www.nyse.com/quote/${encodeURIComponent(clean)}`;
  }

  return {
    symbol: clean,
    exchange,
    exchangeCountry,
    exchangeName,
    officialExchangeUrl,
    yahooFinanceUrl: `https://finance.yahoo.com/quote/${encodeURIComponent(clean)}`,
    tradingViewUrl: `https://www.tradingview.com/symbols/${encodeURIComponent(clean.replace(/\./g, "-"))}/`,
    currency: suffix === "JO" ? "ZAc" : "USD",
  };
}

export function resolveBrandStockListing(
  brandNameOrSlug?: string | null,
  customSymbol?: string | null,
): BrandStockListing | null {
  if (customSymbol && customSymbol.trim()) {
    return buildExchangeUrlsForSymbol(customSymbol);
  }
  if (!brandNameOrSlug) return null;
  const slug = brandNameOrSlug
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  if (BRAND_STOCK_LISTINGS[slug]) return BRAND_STOCK_LISTINGS[slug];

  const strippedCountry = slug.replace(/-(za|us|gb|de|fr|jp|kr|ng|ke|ca)$/, "");
  if (BRAND_STOCK_LISTINGS[strippedCountry]) return BRAND_STOCK_LISTINGS[strippedCountry];

  const partialMatch = Object.entries(BRAND_STOCK_LISTINGS).find(([key]) =>
    slug.includes(key) || key.includes(slug),
  );
  return partialMatch?.[1] ?? null;
}

const CUSTOM_TICKERS_STORAGE_KEY = "sot-brand-custom-tickers-v1";

export function saveBrandCustomTicker(brandSlug: string, symbol: string) {
  if (typeof window === "undefined") return;
  try {
    const raw = window.localStorage.getItem(CUSTOM_TICKERS_STORAGE_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, string>) : {};
    map[brandSlug.toLowerCase()] = symbol.trim().toUpperCase();
    window.localStorage.setItem(CUSTOM_TICKERS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    /* ignore */
  }
}

export function getBrandCustomTicker(brandSlug: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(CUSTOM_TICKERS_STORAGE_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, string>;
    return map[brandSlug.toLowerCase()] ?? null;
  } catch {
    return null;
  }
}
