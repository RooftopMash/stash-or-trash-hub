export interface NationalBusinessRegistry {
  countryCode: string;
  countryName: string;
  registryCode: string;
  registryName: string;
  portalUrl: string;
  lookupHint: string;
}

export const NATIONAL_BUSINESS_REGISTRIES: NationalBusinessRegistry[] = [
  {
    countryCode: "ZA",
    countryName: "South Africa",
    registryCode: "CIPC",
    registryName: "Companies and Intellectual Property Commission (CIPC)",
    portalUrl: "https://eservices.cipc.co.za/",
    lookupHint: "Verify Enterprise Registration Number (YYYY/NNNNNN/07)",
  },
  {
    countryCode: "GB",
    countryName: "United Kingdom",
    registryCode: "Companies House",
    registryName: "UK Companies House Official Register",
    portalUrl: "https://find-and-update.company-information.service.gov.uk/",
    lookupHint: "Verify 8-digit Company Number & Directors",
  },
  {
    countryCode: "US",
    countryName: "United States",
    registryCode: "SEC EDGAR",
    registryName: "U.S. SEC EDGAR & State Registry",
    portalUrl: "https://www.sec.gov/edgar/searchedgar/companysearch",
    lookupHint: "Verify CIK, 10-K filings & ticker governance",
  },
  {
    countryCode: "NG",
    countryName: "Nigeria",
    registryCode: "CAC",
    registryName: "Corporate Affairs Commission (CAC Nigeria)",
    portalUrl: "https://search.cac.gov.ng/",
    lookupHint: "Verify RC / BN Registration Number",
  },
  {
    countryCode: "KE",
    countryName: "Kenya",
    registryCode: "BRS",
    registryName: "Business Registration Service (BRS Kenya)",
    portalUrl: "https://brs.go.ke/",
    lookupHint: "Verify PVT / CPR Registration Code",
  },
  {
    countryCode: "DE",
    countryName: "Germany / EU",
    registryCode: "Handelsregister / BRIS",
    registryName: "Unternehmensregister & EU Business Registers",
    portalUrl: "https://www.unternehmensregister.de/",
    lookupHint: "Verify HRB / HRA Commercial Register Number",
  },
  {
    countryCode: "IN",
    countryName: "India",
    registryCode: "MCA",
    registryName: "Ministry of Corporate Affairs (MCA21)",
    portalUrl: "https://www.mca.gov.in/mcafoportal/viewCompanyMasterData.do",
    lookupHint: "Verify 21-digit Corporate Identification Number (CIN)",
  },
  {
    countryCode: "AU",
    countryName: "Australia",
    registryCode: "ASIC",
    registryName: "Australian Securities & Investments Commission (ASIC)",
    portalUrl: "https://connectonline.asic.gov.au/",
    lookupHint: "Verify ACN / ABN corporate registration",
  },
];

export function resolveBusinessRegistry(countryCode?: string | null): NationalBusinessRegistry {
  const code = (countryCode || "ZA").trim().toUpperCase();
  const alias = code === "UK" ? "GB" : code === "USA" ? "US" : code;
  return (
    NATIONAL_BUSINESS_REGISTRIES.find((r) => r.countryCode === alias) || {
      countryCode: alias || "GLOBAL",
      countryName: alias || "International",
      registryCode: "GLEIF / LEI",
      registryName: "Global Legal Entity Identifier Foundation (GLEIF)",
      portalUrl: "https://search.gleif.org/",
      lookupHint: "Verify 20-character ISO 17442 Legal Entity Identifier (LEI)",
    }
  );
}
