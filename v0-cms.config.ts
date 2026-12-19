import { z } from "zod"
import { defaultSchema, defineCollection, defineConfig } from "v0-cms/config"

export default defineConfig({
  collections: {
    guides: defineCollection({
      label: "State Land Guides",
      schema: defaultSchema.extend({
        seoTitle: z.string().optional(),
        state: z.enum([
          "bihar",
          "gujarat",
          "haryana",
          "karnataka",
          "maharashtra",
          "punjab",
          "rajasthan",
          "tamil-nadu",
          "telangana",
          "uttar-pradesh",
        ]).default("haryana"),
      }),
    }),
  },
})
