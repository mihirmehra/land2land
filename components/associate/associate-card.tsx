import type { ReactNode } from "react"
import { CalendarDays, Layers, ShieldCheck, ShoppingBag } from "lucide-react"
import { UserAvatar } from "@/components/ui/user-avatar"
import { cn } from "@/lib/utils"

export interface AssociateCardData {
  id: string
  name: string
  profile_picture: string | null
  verified: boolean
  joined: string | null
  total_listings: number
  total_sold: number
}

const HEADER_IMAGE = "/images/associate-card-farmland.webp"

export function formatMemberSince(date: string | null): string | null {
  if (!date) return null
  const parsed = new Date(date)
  if (Number.isNaN(parsed.getTime())) return null
  return parsed.toLocaleDateString("en-IN", { month: "short", year: "numeric" })
}

function StatTile({
  icon,
  label,
  value,
}: {
  icon: ReactNode
  label: string
  value: number
}) {
  return (
    <div className="flex min-w-0 flex-col justify-between gap-2 rounded-2xl bg-[#eaf5e3] px-4 py-3.5">
      <dt className="flex items-center gap-2 text-[13px] font-medium leading-tight text-[#2b2f2a] sm:text-sm">
        <span className="text-[#125007]" aria-hidden="true">
          {icon}
        </span>
        {label}
      </dt>
      <dd className="text-3xl font-bold leading-none text-[#125007] tabular-nums sm:text-[32px]">{value}</dd>
    </div>
  )
}

interface AssociateCardProps {
  associate: AssociateCardData
  /** Optional actions rendered under the statistics, e.g. call/chat buttons. */
  footer?: ReactNode
  className?: string
}

export function AssociateCard({ associate, footer, className }: AssociateCardProps) {
  const memberSince = formatMemberSince(associate.joined)

  return (
    <article
      className={cn(
        "group mx-auto flex h-full w-full max-w-[460px] flex-col overflow-hidden rounded-[20px] border border-[#125007]/15 bg-white shadow-[0_8px_24px_-12px_rgba(18,80,7,0.35)] transition-[transform,box-shadow] duration-300 motion-safe:hover:-translate-y-1 hover:shadow-[0_18px_36px_-14px_rgba(18,80,7,0.45)]",
        className,
      )}
    >
      <div className="relative isolate flex min-h-[256px] flex-col justify-between overflow-hidden px-5 pb-16 pt-5 text-white sm:min-h-[272px] sm:px-6 sm:pt-6">
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-20 bg-[#125007] bg-cover bg-center bg-no-repeat transition-transform duration-500 motion-safe:group-hover:scale-[1.03]"
          style={{ backgroundImage: `url('${HEADER_IMAGE}')` }}
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-[linear-gradient(100deg,rgba(8,42,6,0.88)_0%,rgba(10,52,8,0.62)_48%,rgba(12,60,10,0.22)_100%)]"
        />

        <div className="flex items-start justify-between gap-3">
          <UserAvatar
            name={associate.name}
            src={associate.profile_picture}
            alt={`${associate.name} profile photo`}
            className="h-[84px] w-[84px] border-[3px] border-[#fffdf6] bg-black/30 text-white sm:h-[100px] sm:w-[100px]"
            textClassName="text-2xl sm:text-3xl"
          />
          {associate.verified && (
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#fffdf6] px-3 py-1.5 text-xs font-semibold text-[#125007] shadow-md sm:text-[13px]">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              Verified
            </span>
          )}
        </div>

        <div className="min-w-0">
          <h3 className="line-clamp-2 break-words text-2xl font-bold capitalize leading-tight text-white text-balance sm:text-[26px]">
            {associate.name}
          </h3>
          <p className="mt-2 flex items-center gap-2.5 text-sm text-white sm:text-[15px]">
            <span className="h-0.5 w-7 rounded-full bg-[#f5c518]" aria-hidden="true" />
            Land Associate
          </p>
        </div>

        <svg
          aria-hidden="true"
          viewBox="0 0 480 80"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[64px] w-full sm:h-[72px]"
        >
          <defs>
            <linearGradient id="associate-card-accent" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#9acd32" stopOpacity="0" />
              <stop offset="0.45" stopColor="#9acd32" stopOpacity="0.9" />
              <stop offset="1" stopColor="#f5c518" />
            </linearGradient>
          </defs>
          <path
            d="M0 44 C 90 70, 170 22, 270 34 C 360 45, 410 8, 480 2 L480 14 C 415 24, 365 62, 270 50 C 175 38, 95 86, 0 58 Z"
            fill="url(#associate-card-accent)"
          />
          <path
            d="M0 58 C 95 86, 175 38, 270 50 C 365 62, 415 24, 480 14 L480 80 L0 80 Z"
            fill="#ffffff"
          />
        </svg>
      </div>

      <div className="flex flex-1 flex-col gap-4 bg-white px-5 pb-5 pt-1 sm:px-6 sm:pb-6">
        <p className="flex items-center gap-2.5 text-sm font-medium text-[#2b2f2a] sm:text-[15px]">
          <CalendarDays className="h-5 w-5 shrink-0 text-[#125007]" aria-hidden="true" />
          <span className="min-w-0">
            {memberSince ? `Member since ${memberSince}` : "Member since date unavailable"}
          </span>
        </p>

        <dl className="grid grid-cols-2 gap-3">
          <StatTile icon={<Layers className="h-5 w-5" />} label="Total listings" value={associate.total_listings} />
          <StatTile icon={<ShoppingBag className="h-5 w-5" />} label="Total sold" value={associate.total_sold} />
        </dl>

        {footer ? <div className="mt-auto">{footer}</div> : null}
      </div>
    </article>
  )
}
