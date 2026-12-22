export type LandPolicyGuide = {
  slug: string
  title: string
  summary: string
  overview: string
  checklist: string[]
  records: string[]
}

export const INDIAN_STATES = [
  { name: "Maharashtra", slug: "maharashtra", image: "/images/state-guides/maharashtra.png" },
  { name: "Karnataka", slug: "karnataka", image: "/images/state-guides/karnataka.png" },
  { name: "Telangana", slug: "telangana", image: "/images/state-guides/telangana.png" },
  { name: "Gujarat", slug: "gujarat", image: "/images/state-guides/gujarat.png" },
  { name: "Tamil Nadu", slug: "tamil-nadu", image: "/images/state-guides/tamil-nadu.png" },
  { name: "Haryana", slug: "haryana", image: "/images/state-guides/haryana.png" },
  { name: "Bihar", slug: "bihar", image: "/images/state-guides/bihar-mahabodhi.png" },
  { name: "Punjab", slug: "punjab", image: "/images/state-guides/punjab.png" },

  { name: "Uttar Pradesh", slug: "uttar-pradesh", image: "/images/state-guides/uttar-pradesh.png" },
  { name: "Rajasthan", slug: "rajasthan", image: "/images/state-guides/rajasthan.png" },
] as const

export const LAND_POLICY_GUIDES: LandPolicyGuide[] = [
  {
    slug: "agricultural-land-eligibility",
    title: "Agricultural land eligibility",
    summary: "What to check before purchasing agricultural land in this state.",
    overview: "Rules for buying agricultural land can depend on the state, the buyer’s status, the land classification, and local restrictions. Treat eligibility as a document-checking step, not an assumption based on a listing description.",
    checklist: [
      "Confirm the parcel’s recorded land classification and whether the proposed buyer is eligible under current state rules.",
      "Check whether any ceiling, tenancy, tribal, assigned-land, or protected-area restriction applies to this parcel.",
      "Ask the local revenue authority which permissions or declarations are required before signing or registering a transfer.",
      "Have an independent local property lawyer review the title chain and the specific survey or khasra numbers.",
    ],
    records: ["Current record of rights / land extract", "Survey or cadastral map", "Mutation history and title documents", "Written permission or eligibility confirmation, when applicable"],
  },
  {
    slug: "land-records-title-checks",
    title: "Land records & title checks",
    summary: "A practical checklist for comparing land records with the sale documents.",
    overview: "Online land records are useful for preliminary due diligence, but they may not by themselves establish clear and marketable title. Match the parcel identifiers across official records, maps, and registered instruments, then verify the originals locally.",
    checklist: [
      "Match the owner’s name, survey / khasra number, area, boundaries, and village across every document.",
      "Review the title chain, encumbrances, court disputes, acquisition notices, and any recorded restrictions.",
      "Compare the official map with the physical boundaries through a licensed surveyor or local authority.",
      "Check that pending mutations and historical transfers are explained and supported by registered documents.",
    ],
    records: ["Record of rights / land extract", "Cadastral or village map", "Registered deeds and encumbrance search", "Mutation orders and tax receipts"],
  },
  {
    slug: "land-use-conversion",
    title: "Land-use conversion",
    summary: "Understand the approvals to verify before changing a parcel’s permitted use.",
    overview: "A change from agricultural or other recorded use may require permission under state and local planning rules. The applicable process can also depend on the master plan, zoning, parcel location, and the intended development.",
    checklist: [
      "Verify the current recorded use and the parcel’s zoning or master-plan designation.",
      "Ask the competent planning or revenue authority whether conversion is allowed for the intended use.",
      "Confirm the application route, fees, supporting documents, and any infrastructure or environmental clearances.",
      "Obtain written conversion approval and update the relevant land and municipal records before development.",
    ],
    records: ["Current land extract and parcel map", "Applicable master plan / zoning record", "Conversion application and written order", "Related planning and environmental permissions"],
  },
  {
    slug: "registration-mutation-stamp-duty",
    title: "Registration, mutation & charges",
    summary: "Steps to verify around a transfer, registration, and post-sale record updates.",
    overview: "Registration formalities, stamp duty, fees, and mutation procedures are set by the relevant state and can change. Confirm the current official rates and process for the exact transaction type and location before making payment.",
    checklist: [
      "Confirm the current stamp duty, registration fee, and valuation basis using the state registration department.",
      "Check identity, authorization, witness, and document requirements for every party to the transaction.",
      "Register the instrument with the competent office and retain the official receipt and registered copy.",
      "Apply for mutation after registration and follow up until the new entry appears in the land records.",
    ],
    records: ["Draft and executed transfer instrument", "Official valuation / rate reference", "Registration receipt and certified deed", "Mutation application and updated land extract"],
  },
  {
    slug: "tenancy-ceiling-protected-land",
    title: "Tenancy, ceiling & protected land",
    summary: "Screen for restrictions that may affect who can hold or transfer a parcel.",
    overview: "Tenancy, land-ceiling, tribal, forest, assigned-land, and other protective provisions vary across states and sometimes by district or land category. A clean-looking online extract is not a substitute for checking whether a special statute or order restricts transfer.",
    checklist: [
      "Identify whether the parcel is recorded as tribal, forest, assigned, ceiling-surplus, tenancy-affected, or otherwise protected.",
      "Check for tenancy rights, occupancy claims, government grants, and conditions attached to earlier allotments.",
      "Confirm whether transfer to the proposed buyer requires prior approval or is prohibited.",
      "Obtain a written title opinion from a lawyer familiar with the local land laws before paying an advance.",
    ],
    records: ["Historical land extracts and title chain", "Grant / allotment and tenancy orders", "Revenue or court orders affecting the parcel", "Written authority clearance where required"],
  },
]

export const STATE_LAND_PORTALS: Record<string, { name: string; url: string; records: string }> = {
  haryana: { name: "Jamabandi Haryana", url: "https://jamabandi.nic.in/", records: "Jamabandi, mutation entries, and cadastral maps" },
  punjab: { name: "Punjab Land Records", url: "https://jamabandi.punjab.gov.in/", records: "Jamabandi, Fard, mutation entries, and cadastral maps" },
  bihar: { name: "Bihar Bhumi", url: "https://biharbhumi.bihar.gov.in/", records: "Jamabandi, mutation applications, and revenue records" },
  "uttar-pradesh": { name: "UP Bhulekh", url: "https://upbhulekh.gov.in/", records: "Khatauni, Khasra, mutation records, and Bhu Naksha" },
  rajasthan: { name: "Apna Khata Rajasthan", url: "https://apnakhata.rajasthan.gov.in/", records: "Jamabandi, Girdawari, mutation records, and cadastral maps" },
  "madhya-pradesh": { name: "MP Bhulekh", url: "https://mpbhulekh.gov.in/", records: "Khasra, Khatauni / B-1, mutation records, and land maps" },
  maharashtra: { name: "Mahabhulekh", url: "https://bhulekh.mahabhumi.gov.in/", records: "7/12 extract, 8A extract, Ferfar, and property card" },
}

export function getStateBySlug(slug: string) {
  return INDIAN_STATES.find((state) => state.slug === slug)
}

export function getPolicyBySlug(slug: string) {
  return LAND_POLICY_GUIDES.find((policy) => policy.slug === slug)
}
