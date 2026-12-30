import { fileURLToPath } from "node:url"
import { defineConfig } from "vitest/config"

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL(".", import.meta.url)) },
  },
  test: {
    environment: "node",
    globals: true,
    include: ["lib/otp-auth/**/*.test.ts", "lib/phone.test.ts", "lib/head-tag-validation.test.ts", "lib/rate-limit.test.ts", "lib/subscription-plan-catalog.test.ts", "lib/favorites.test.ts", "lib/push.test.ts", "lib/cron-auth.test.ts", "lib/push-click.test.ts", "lib/lead-followups.test.ts", "lib/admin-permissions.test.ts", "lib/admin-audit.test.ts", "lib/saved-searches.test.ts", "lib/property-compare.test.ts", "lib/site-visits.test.ts", "lib/land-records.test.ts", "lib/social-account-type.test.ts", "lib/app-version.test.ts"],
    exclude: ["node_modules/**", ".next/**"],
  },
})
