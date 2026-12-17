"use client"

import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

type WelcomeBenefitDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  awarded?: boolean
  amount?: number
}

export function WelcomeBenefitDialog({ open, onOpenChange, awarded = false, amount = 5 }: WelcomeBenefitDialogProps) {
  const router = useRouter()

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <p className="text-sm font-semibold text-primary">Land2Land associate benefit</p>
          <DialogTitle className="text-balance text-2xl">
            {awarded ? "Congratulations!" : "Welcome to Land2Land!"}
          </DialogTitle>
          <DialogDescription className="text-pretty leading-relaxed">
            {awarded
              ? `Your associate profile is complete. Your ${amount} free listing credits are ready to use.`
              : `Your first ${amount} land listings are on us! Complete your associate profile to unlock five free listing credits and start publishing your land opportunities.`}
          </DialogDescription>
          {!awarded && (
            <div className="mt-2 flex flex-col gap-2" aria-label="Profile completion progress">
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium text-foreground">Profile completion</span>
                <span className="text-muted-foreground">0%</span>
              </div>
              <div
                role="progressbar"
                aria-label="Profile completion"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={0}
                className="h-2 overflow-hidden rounded-full bg-muted"
              >
                <div className="h-full w-0 bg-primary" />
              </div>
            </div>
          )}
        </DialogHeader>
        <div className="rounded-lg border border-border bg-muted/40 p-4">
          <p className="font-medium text-foreground">{awarded ? `${amount} Free Listings Unlocked` : "What to do next"}</p>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            {awarded
              ? "Use the credits when you submit eligible property listings. Your available balance is shown in your associate dashboard."
              : "Add your full name and a valid mobile number, then complete the one-time phone verification. No payment is required."}
          </p>
        </div>
        <DialogFooter>
          <Button
            type="button"
            className="w-full sm:w-auto"
            onClick={() => {
              onOpenChange(false)
              router.push(awarded ? "/associate/properties/new" : "/associate/login?next=%2Fassociate%2Fprofile")
            }}
          >
            {awarded ? "Publish a listing" : "Complete my profile"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
