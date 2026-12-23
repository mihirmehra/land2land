export const HELP_ROLES = ["associate", "buyer", "builder", "admin"] as const
export type HelpRole = (typeof HELP_ROLES)[number]

export const HELP_ROLE_LABELS: Record<HelpRole, string> = {
  associate: "Associates",
  buyer: "Buyers",
  builder: "Builders",
  admin: "Administrators",
}

export interface HelpFaq {
  q: string
  a: string
}

export interface HelpArticle {
  slug: string
  roles: HelpRole[]
  category: string
  title: string
  summary: string
  steps: string[]
  faqs: HelpFaq[]
  related: string[]
  href?: string
  published: boolean
  order: number
  isCustom: boolean
  isOverride: boolean
  updatedAt?: string
}

export function resolveHelpRole(userType: string | undefined | null): HelpRole | null {
  if (userType === "admin") return "admin"
  if (userType === "associate") return "associate"
  if (userType === "builder") return "builder"
  if (userType === "buyer" || userType === "customer") return "buyer"
  return null
}

export const HELP_DASHBOARD_HREF: Record<HelpRole, string> = {
  associate: "/associate/dashboard",
  buyer: "/buyer",
  builder: "/builder",
  admin: "/admin/dashboard",
}

export const HELP_SUPPORT_HREF: Record<HelpRole, string> = {
  associate: "/associate/tickets",
  admin: "/admin/tickets",
  buyer: "/contact",
  builder: "/contact",
}

type DefaultArticle = Omit<HelpArticle, "published" | "isCustom" | "isOverride" | "updatedAt" | "order" | "faqs" | "related"> & {
  faqs?: HelpFaq[]
  related?: string[]
}

const a = (
  role: HelpRole,
  category: string,
  slug: string,
  title: string,
  summary: string,
  steps: string[],
  extra: { faqs?: HelpFaq[]; related?: string[]; href?: string } = {},
): DefaultArticle => ({ slug, roles: [role], category, title, summary, steps, ...extra })

const ASSOCIATE: DefaultArticle[] = [
  a("associate", "Getting started", "associate-dashboard-overview", "Associate dashboard overview", "Your dashboard is the home for listings, leads, rewards and your plan.", [
    "Open Dashboard from the menu to see your listing counts, recent leads and plan status.",
    "Use the menu to jump to Properties, Leads, Tasks & Points, My Reviews, My Plan, Support Tickets and Profile.",
    "Check the bell icon for notifications about approvals, leads and payments.",
  ], { href: "/associate/dashboard", related: ["associate-profile-verification", "associate-add-property"] }),
  a("associate", "Getting started", "associate-profile-verification", "Profile completion and verification", "A complete profile builds buyer trust and is needed before you can list properties.", [
    "Open Profile from the menu.",
    "Fill in your name, contact details, location and a clear profile photo.",
    "Save the profile. Missing details are highlighted so you can finish them.",
  ], { href: "/associate/profile", faqs: [{ q: "Why is my profile asked to be completed?", a: "Buyers see your profile on listings. Complete details help buyers trust you and help our team verify your account." }] }),
  a("associate", "Properties", "associate-add-property", "Adding a property", "Submit a new land listing for review by our team.", [
    "Open Properties and choose Add Property.",
    "Work through each step of the form: basic details, location, pricing, features, photos and documents.",
    "Upload ownership documents when asked. See the document upload guide for accepted files.",
    "Submit the listing. It shows as Pending review until our team approves it.",
  ], { href: "/associate/properties/new", related: ["associate-upload-documents", "associate-property-status"] }),
  a("associate", "Properties", "associate-edit-property", "Editing a property", "Update the details, price, photos or documents of an existing listing.", [
    "Open Properties and select the pencil icon on the listing.",
    "Change the details you need and save.",
    "Edits to an approved listing may be reviewed again before the changes appear publicly.",
  ], { href: "/associate/properties", related: ["associate-property-approval"] }),
  a("associate", "Properties", "associate-upload-documents", "Uploading land ownership documents", "Add the proof of ownership our team needs to verify your land.", [
    "In the property form, go to the documents step.",
    "Tap an upload box and choose a file from your phone or computer.",
    "Wait for the upload to finish. The file name and a preview appear on the card.",
    "To replace a file, remove it and upload the correct one. Then continue.",
  ], { faqs: [{ q: "Which files can I upload?", a: "Use clear scans or photos in the formats the upload box lists. If an upload fails, check the file size and your connection and try again." }] }),
  a("associate", "Properties", "associate-property-approval", "Property approval and rejection", "Every new listing is reviewed before it goes live.", [
    "After you submit, the listing shows Pending review.",
    "If approved, it goes Live and appears to buyers.",
    "If rejected, open the listing to read the notes from our team, fix the issues and choose Fix & Resubmit.",
  ], { related: ["associate-property-status"] }),
  a("associate", "Properties", "associate-property-status", "Understanding property status", "What Pending, Approved, Rejected and Live mean on your listings.", [
    "Pending review: our team is checking your details and documents. The listing is not public.",
    "Approved or Live: the listing is visible to buyers.",
    "Rejected: changes are needed. The reviewer notes explain what to fix.",
  ], { href: "/associate/properties" }),
  a("associate", "Leads and reviews", "associate-manage-leads", "Managing leads", "See who is interested in your listings and keep track of follow-ups.", [
    "Open Leads from the menu.",
    "Select a lead to view the buyer and the property they asked about.",
    "Update the lead status as you follow up so you always know what is pending.",
  ], { href: "/associate/leads", related: ["associate-respond-enquiries"] }),
  a("associate", "Leads and reviews", "associate-respond-enquiries", "Responding to enquiries", "Quick responses win buyers.", [
    "Open the lead and review the buyer's message.",
    "Contact the buyer using the details shown and answer their questions.",
    "Mark the lead with its latest status after each conversation.",
  ], { href: "/associate/leads" }),
  a("associate", "Leads and reviews", "associate-manage-reviews", "Managing reviews", "Read and respond to feedback on your listings.", [
    "Open My Reviews from the menu.",
    "Read reviews from buyers about you and your properties.",
    "Use the feedback to improve your listings and service.",
  ], { href: "/associate/reviews" }),
  a("associate", "Leads and reviews", "associate-rera", "RERA information", "Add and verify RERA details where they apply to your projects.", [
    "Open the RERA section from your dashboard.",
    "Submit your RERA registration details and any requested proof.",
    "Our team reviews the request. You are notified once it is verified.",
  ], { href: "/agent/rera" }),
  a("associate", "Rewards", "associate-points-rewards", "Points and rewards", "Earn points for completing tasks and redeem them for rewards.", [
    "Open Tasks & Points from the menu.",
    "Pick an available task, complete it and submit the required proof.",
    "Once approved, points are added to your balance. Redeem them from the same page.",
  ], { href: "/associate/rewards" }),
  a("associate", "Plans, credits and invoices", "associate-subscription-plans", "Subscription plans", "Plans set how many listings you can publish and how many showcase credits you receive.", [
    "Open My Plan to see your current plan and what it includes.",
    "Compare the available plans, including their listing quota and showcase credits.",
    "Plan prices and benefits are managed by Land2Land and shown on the page.",
  ], { href: "/associate/subscription", related: ["associate-purchase-upgrade", "associate-listing-quota"] }),
  a("associate", "Plans, credits and invoices", "associate-purchase-upgrade", "Purchasing or upgrading a subscription", "Buy a plan, or move up to a larger one.", [
    "Open My Plan and choose the plan you want.",
    "Select Subscribe or Upgrade and complete the secure payment.",
    "After payment is verified, your plan and credits are activated and an invoice becomes available.",
  ], { href: "/associate/subscription", faqs: [{ q: "My payment went through but the plan did not activate.", a: "Activation happens once the payment is verified, which can take a moment. Refresh My Plan. If it still does not update, raise a support ticket with your payment reference." }] }),
  a("associate", "Plans, credits and invoices", "associate-listing-quota", "Listing quota and usage", "See how many listings your plan allows and how many you have used.", [
    "Open My Plan.",
    "Check the usage summary for listings used and remaining.",
    "Upgrade your plan if you need a larger quota.",
  ], { href: "/associate/subscription" }),
  a("associate", "Plans, credits and invoices", "associate-invoices", "Payment history and downloading invoices", "Every verified plan payment has a PDF invoice.", [
    "Open My Plan and scroll to Invoices.",
    "Find the payment you need in the list.",
    "Select Download to save the PDF. It is a GST tax invoice or a payment receipt, depending on the company's GST setup at the time of payment.",
  ], { href: "/associate/subscription", faqs: [{ q: "Can an invoice change after it is issued?", a: "No. Invoices are saved as they were issued, so later changes to plan prices or company details do not alter past invoices." }] }),
  a("associate", "Digital showcases", "associate-digital-showcase", "Digital showcase pages", "A showcase is a dedicated, shareable page for one of your properties.", [
    "Open Properties. Eligible listings show a Create Digital Showcase action.",
    "Choose it and confirm. The credit cost is shown on the button.",
    "If admin approval is required, the showcase is reviewed first. Otherwise it is published instantly.",
    "Once published you can open it, share it and download its QR code and brochure.",
  ], { href: "/associate/properties", related: ["associate-showcase-credits", "associate-showcase-share"] }),
  a("associate", "Digital showcases", "associate-showcase-credits", "Showcase credits and the credit deduction", "Each showcase page uses credits from your plan. The default cost is 100 credits.", [
    "Your plan grants showcase credits. Your balance is shown above the showcases list.",
    "Creating a showcase deducts the credit cost shown on the button, which is 100 credits by default and can be changed by Land2Land.",
    "If the showcase needs approval, the credits are held until it is reviewed.",
    "If you do not have enough credits, upgrade your plan or contact support.",
  ], { href: "/associate/properties", faqs: [{ q: "Will I be charged twice for the same property?", a: "No. A property can only have one active showcase, so creating it again does not charge you again." }, { q: "Do credits expire?", a: "Credits come with your plan. Check My Plan for your current balance." }] }),
  a("associate", "Digital showcases", "associate-showcase-share", "Copying and sharing showcase URLs", "Share your showcase with buyers on WhatsApp, email or social media.", [
    "Open a published showcase on the Properties page.",
    "Use Copy link to copy its public URL.",
    "Paste it into a message or post to share it.",
  ], { href: "/associate/properties" }),
  a("associate", "Digital showcases", "associate-showcase-qr-brochure", "QR code and PDF brochure downloads", "Take your showcase offline with a QR code and a printable brochure.", [
    "Open a published showcase on the Properties page.",
    "Choose Download QR to save a code that opens the showcase.",
    "Choose Download brochure to get a PDF you can print or send.",
  ], { href: "/associate/properties" }),
  a("associate", "Account", "associate-notifications", "Notifications", "Stay up to date on approvals, leads, payments and showcases.", [
    "Select the bell icon in the top bar.",
    "Open a notification to go straight to the related page.",
    "Mark notifications as read once you have seen them.",
  ]),
  a("associate", "Account", "associate-support-tickets", "Support tickets", "Get help from the Land2Land team.", [
    "Open Support Tickets from the menu.",
    "Create a new ticket, describe the problem and attach screenshots if helpful.",
    "Our team replies on the ticket. You are notified when there is an update.",
  ], { href: "/associate/tickets" }),
  a("associate", "Account", "associate-account-settings", "Account settings", "Update your contact details and profile.", [
    "Open Profile from the menu.",
    "Edit your details and save.",
    "Contact support if you need to change something locked, such as a verified phone number.",
  ], { href: "/associate/profile" }),
]

const BUYER: DefaultArticle[] = [
  a("buyer", "Finding land", "buyer-finding-land", "Finding land", "Browse land listings across locations and types.", [
    "Use the search on the home page or open Properties.",
    "Choose a location, land type or budget.",
    "Open any listing to see its full details.",
  ], { href: "/properties", related: ["buyer-search-filters", "buyer-property-details"] }),
  a("buyer", "Finding land", "buyer-search-filters", "Searching and filtering properties", "Narrow results to what matters to you.", [
    "Open the property search page.",
    "Apply filters such as location, price range, land type and area.",
    "Clear filters at any time to start again.",
  ], { href: "/properties" }),
  a("buyer", "Finding land", "buyer-property-details", "Understanding property details", "What each section of a listing tells you.", [
    "Check price, area and location at the top of the listing.",
    "Read the description, features and nearby amenities.",
    "Look at photos, maps and any documents the seller has shared.",
    "Check the seller or associate profile and reviews.",
  ]),
  a("buyer", "Your account", "buyer-save-favourites", "Saving and favouriting properties", "Keep listings you like in one place.", [
    "Select the heart icon on a listing.",
    "Open Saved Properties from the menu to see everything you saved.",
    "Remove a property by selecting the heart again.",
  ], { href: "/buyer/saved-properties" }),
  a("buyer", "Contacting sellers", "buyer-contact-sellers", "Contacting sellers or associates", "Send an enquiry about a listing.", [
    "Open the listing you are interested in.",
    "Use the contact or enquiry form and send your message.",
    "The seller or associate gets your enquiry and replies to you.",
  ], { related: ["buyer-manage-enquiries"] }),
  a("buyer", "Contacting sellers", "buyer-manage-enquiries", "Managing enquiries", "Track every enquiry you have sent.", [
    "Open Inquiries from the menu.",
    "See each enquiry and its status.",
    "Open one to view the property and any reply.",
  ], { href: "/buyer/inquiries" }),
  a("buyer", "Contacting sellers", "buyer-messages", "Messages and replies", "Chat with sellers and associates.", [
    "Open Messages from the menu.",
    "Choose a conversation to read it and send a reply.",
    "You are notified when a new reply arrives.",
  ], { href: "/buyer/messages" }),
  a("buyer", "Your account", "buyer-profile-settings", "Profile and account settings", "Keep your details up to date.", [
    "Open Profile to edit your name and contact details.",
    "Open Settings to manage your preferences.",
    "Save to apply your changes.",
  ], { href: "/buyer/profile" }),
  a("buyer", "Your account", "buyer-notifications", "Notifications", "Updates about your enquiries and messages.", [
    "Select the bell icon in the top bar.",
    "Open a notification to go to the related enquiry or message.",
  ]),
  a("buyer", "Support", "buyer-report-issue", "Reporting an issue", "Tell us about a problem with a listing or the site.", [
    "Use the report option on the listing, or the contact page.",
    "Describe what is wrong and include as much detail as you can.",
    "Our team reviews every report.",
  ], { href: "/contact" }),
  a("buyer", "Support", "buyer-contact-support", "Contacting support", "Reach the Land2Land team directly.", [
    "Open the contact page.",
    "Send your question with your contact details.",
    "We will reply to you as soon as possible.",
  ], { href: "/contact" }),
]

const BUILDER: DefaultArticle[] = [
  a("builder", "Getting started", "builder-dashboard-overview", "Builder dashboard overview", "Your home for projects, leads and messages.", [
    "Open Dashboard to see your listings and recent activity.",
    "Use the menu to move between Properties, Leads, Messages and Analytics.",
  ], { href: "/builder" }),
  a("builder", "Properties", "builder-manage-properties", "Managing properties", "Add and update the projects you list.", [
    "Open Properties from the menu.",
    "Add a new property or open an existing one to update it.",
    "Save your changes. Updates may be reviewed before they go public.",
  ], { href: "/builder/properties" }),
  a("builder", "Properties", "builder-analytics", "Property performance and analytics", "See how your listings are performing.", [
    "Open Analytics from the menu.",
    "Review views, enquiries and other performance figures for your properties.",
    "Use them to decide which listings to improve.",
  ], { href: "/builder/analytics" }),
  a("builder", "Leads and messages", "builder-leads", "Leads and enquiries", "Follow up on buyers who are interested.", [
    "Open Leads from the menu.",
    "Select a lead to see the buyer and the property.",
    "Follow up and update the lead status.",
  ], { href: "/builder/leads" }),
  a("builder", "Leads and messages", "builder-messages", "Messages", "Chat with buyers.", [
    "Open Messages from the menu.",
    "Choose a conversation and reply.",
  ], { href: "/builder/messages" }),
  a("builder", "Account", "builder-profile-company", "Profile and company details", "Show buyers who you are.", [
    "Open Profile from the menu.",
    "Update your name, company details and logo.",
    "Save your changes.",
  ], { href: "/builder/profile" }),
  a("builder", "Account", "builder-account-settings", "Account settings", "Manage your preferences.", [
    "Open Settings from the menu.",
    "Change your preferences and save.",
  ], { href: "/builder/settings" }),
  a("builder", "Support", "builder-support", "Support", "Get help from the Land2Land team.", [
    "Open the contact page.",
    "Describe your question and send it.",
    "We will reply to you as soon as possible.",
  ], { href: "/contact" }),
]

const ADMIN: DefaultArticle[] = [
  a("admin", "Getting started", "admin-dashboard-overview", "Admin dashboard overview", "A snapshot of platform activity.", [
    "Open Dashboard to see key counts and recent activity.",
    "Use the menu to reach every management area.",
  ], { href: "/admin/dashboard" }),
  a("admin", "Properties", "admin-property-review", "Property approval and rejection", "Review submitted listings before they go live.", [
    "Open Review Queue.",
    "Check the listing details and the ownership documents.",
    "Approve it, or reject it with clear notes so the associate knows what to fix.",
  ], { href: "/admin/properties/review", related: ["admin-property-management"] }),
  a("admin", "Properties", "admin-property-management", "Property management", "Search, edit and manage all listings.", [
    "Open Properties.",
    "Search or filter to find a listing.",
    "Open it to edit details, change its state or remove it.",
  ], { href: "/admin/properties" }),
  a("admin", "People", "admin-user-management", "User management", "Manage every user account.", [
    "Open Users.",
    "Search for a user and open their record.",
    "Update details or change the account state as needed.",
  ], { href: "/admin/users" }),
  a("admin", "People", "admin-associate-management", "Associate management", "Oversee associates and their plans.", [
    "Open Agent Management.",
    "Open an associate to see their profile, plan and activity.",
  ], { href: "/admin/agents" }),
  a("admin", "People", "admin-builder-management", "Builder management", "Oversee builder accounts.", [
    "Open Users and filter for builders, or use Developers for company records.",
    "Open a builder to review and update their record.",
  ], { href: "/admin/users" }),
  a("admin", "Plans, payments and invoices", "admin-plan-management", "Subscription plan management", "Create and edit the plans associates can buy.", [
    "Open Plan Management.",
    "Create a plan or edit an existing one: price, listing quota and showcase credits.",
    "Plans grant 100 showcase credits per showcase page they include.",
    "Existing subscriptions keep what they were sold.",
  ], { href: "/admin/subscription-plans", related: ["admin-credit-management"] }),
  a("admin", "Plans, payments and invoices", "admin-payment-history", "Payment history", "Review every payment and subscription.", [
    "Open Payment Management.",
    "Search and filter payments by status or associate.",
    "Open a payment to see its details.",
  ], { href: "/admin/payments" }),
  a("admin", "Plans, payments and invoices", "admin-invoice-settings", "Invoice and company settings", "Set the business and GST details printed on invoices.", [
    "Open Invoices.",
    "Enter your legal name, address, GSTIN and GST rate. GSTIN and rate must be set together.",
    "Save. Until a GSTIN is set, payments get a payment receipt instead of a GST tax invoice.",
    "Use the issued invoices list to download any invoice PDF.",
  ], { href: "/admin/invoice-settings" }),
  a("admin", "Showcases and credits", "admin-credit-management", "Credit management", "Grant or remove showcase credits for an associate.", [
    "Open Showcase Management and find the associate.",
    "Choose to add or remove credits and enter the number of credits. 100 credits equal one showcase page.",
    "Enter the reason. Every change is logged.",
  ], { href: "/admin/showcases" }),
  a("admin", "Showcases and credits", "admin-showcase-management", "Showcase management", "Review and manage showcase pages.", [
    "Open Showcase Management.",
    "Review pending showcases, then approve, request changes or reject.",
    "Suspend or archive a showcase when needed. Credits are handled automatically.",
  ], { href: "/admin/showcases" }),
  a("admin", "Showcases and credits", "admin-showcase-settings", "Showcase settings", "Control how showcases work.", [
    "Open Showcase Management and find the settings card.",
    "Set the credit cost, whether creation is enabled, which listing statuses are eligible, whether approval is required and whether published showcases can be edited.",
    "Save. Changes apply to new showcases only.",
  ], { href: "/admin/showcases" }),
  a("admin", "Engagement", "admin-rewards", "Rewards and welcome benefits", "Manage tasks, points and redemptions.", [
    "Open Tasks & Submissions to review proof associates submit.",
    "Open Points & Redemptions to approve redemptions.",
  ], { href: "/admin/reward-center" }),
  a("admin", "Engagement", "admin-leads", "Leads and enquiries", "Monitor enquiries across the platform.", [
    "Open Buyer Messages and Contacts.",
    "Review enquiries and make sure they are followed up.",
  ], { href: "/admin/messages" }),
  a("admin", "Engagement", "admin-reviews", "Reviews", "Moderate reviews.", [
    "Open Reviews.",
    "Approve or remove reviews according to your guidelines.",
  ], { href: "/admin/reviews" }),
  a("admin", "Engagement", "admin-rera", "RERA requests", "Verify RERA registrations.", [
    "Open RERA Requests.",
    "Check the submitted details and approve or reject the request.",
  ], { href: "/admin/rera-requests" }),
  a("admin", "Engagement", "admin-tickets", "Support tickets", "Answer support requests.", [
    "Open Support Tickets.",
    "Open a ticket, reply and update its status.",
  ], { href: "/admin/tickets" }),
  a("admin", "Content", "admin-blog", "Blog and news management", "Publish blog posts.", [
    "Open Blog.",
    "Create or edit a post and publish it when ready.",
  ], { href: "/admin/blog" }),
  a("admin", "Content", "admin-homepage", "Homepage sections", "Control what appears on the homepage.", [
    "Open Homepage Sections.",
    "Edit, reorder or hide sections.",
  ], { href: "/admin/homepage-sections" }),
  a("admin", "Content", "admin-seo", "SEO settings", "Manage search metadata.", [
    "Open SEO.",
    "Edit titles and descriptions for key pages.",
  ], { href: "/admin/seo" }),
  a("admin", "Content", "admin-import-export", "Import and export", "Move data in bulk.", [
    "Open Import/Export.",
    "Choose the data set and run an import or export.",
  ], { href: "/admin/import-export" }),
  a("admin", "Content", "admin-help-centre", "Managing Help Centre articles", "Edit the guides every role sees, without changing code.", [
    "Open Help Centre in the admin menu.",
    "Create a guide, or edit a built-in one. Choose which roles can see it and its category.",
    "Write each step on its own line. Add FAQs and related guide slugs if useful.",
    "Use Published to show or hide a guide. Reset restores a built-in guide to its default.",
  ], { href: "/admin/help-articles" }),
]

export const DEFAULT_HELP_ARTICLES: HelpArticle[] = [...ASSOCIATE, ...BUYER, ...BUILDER, ...ADMIN].map((article, index) => ({
  faqs: [],
  related: [],
  ...article,
  published: true,
  order: index,
  isCustom: false,
  isOverride: false,
}))

export function helpArticleVisibleTo(article: HelpArticle, role: HelpRole) {
  return article.published && article.roles.includes(role)
}

export function searchHelpArticles(articles: HelpArticle[], query: string) {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (!terms.length) return articles
  return articles.filter((article) => {
    const haystack = [article.title, article.summary, article.category, ...article.steps, ...article.faqs.flatMap((faq) => [faq.q, faq.a])].join(" ").toLowerCase()
    return terms.every((term) => haystack.includes(term))
  })
}
