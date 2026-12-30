"use client"

import { useEffect, useId, useState } from "react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import type { SocialUserType } from "@/lib/social-account-type"

const OPTIONS: { value: SocialUserType; title: string; description: string }[] = [
  { value: "customer", title: "Buyer", description: "Browse, save and enquire about land." },
  { value: "associate", title: "Associate", description: "List and manage properties for sale." },
]

interface SocialAccountTypeDialogProps {
  open: boolean
  providerLabel: "Google" | "Apple"
  initialType?: SocialUserType
  onConfirm: (userType: SocialUserType) => void
  onCancel: () => void
}

export default function SocialAccountTypeDialog({
  open,
  providerLabel,
  initialType,
  onConfirm,
  onCancel,
}: SocialAccountTypeDialogProps) {
  const [selected, setSelected] = useState<SocialUserType | null>(initialType ?? null)
  const groupName = useId()

  useEffect(() => {
    if (open) setSelected(initialType ?? null)
  }, [open, initialType])

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onCancel()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Choose your account type</DialogTitle>
          <DialogDescription>
            Continue with {providerLabel} as a Buyer or an Associate. Existing accounts keep their original type.
          </DialogDescription>
        </DialogHeader>

        <fieldset className="space-y-2">
          <legend className="sr-only">Account type</legend>
          {OPTIONS.map((option) => (
            <label
              key={option.value}
              className="flex cursor-pointer items-start gap-3 rounded-lg border border-border p-3 text-left transition-colors has-[:checked]:border-primary has-[:checked]:bg-primary/5 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring"
            >
              <input
                type="radio"
                name={groupName}
                value={option.value}
                checked={selected === option.value}
                onChange={() => setSelected(option.value)}
                className="mt-1 size-4 accent-[var(--primary)]"
              />
              <span className="flex flex-col">
                <span className="text-sm font-semibold text-foreground">{option.title}</span>
                <span className="text-xs text-muted-foreground">{option.description}</span>
              </span>
            </label>
          ))}
        </fieldset>

        <DialogFooter className="gap-2 sm:gap-2">
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="button" disabled={!selected} onClick={() => selected && onConfirm(selected)}>
            Continue with {providerLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
