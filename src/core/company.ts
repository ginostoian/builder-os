/** The company that runs Builder OS, exactly as on the Companies House register (checked 29 December 2026). */
export const COMPANY = {
  name: "The Wisehome Group Limited",
  number: "14659197",
  registeredOffice: "26 Kenilworth Gardens, Loughton, England, IG10 3AF",
  vatNumber: "GB 441 566 202",
} as const;

/** UK companies must give these details on their website and in business emails. */
export const COMPANY_LINE = `Builder OS is a trading name of ${COMPANY.name}, registered in England and Wales (${COMPANY.number}), ${COMPANY.registeredOffice}.`;
