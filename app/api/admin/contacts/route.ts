import { MongoClient } from "mongodb"
import { requireAdminApi } from "@/lib/api-auth"
import { requireAdmin } from "@/lib/auth"

const mongoUrl = process.env.MONGODB_URI || ""

export async function GET(request: Request) {
  try {
    const auth = await requireAdminApi("help.manage")
    if (!auth.ok) return auth.response

    if (!mongoUrl) {
      return new Response(JSON.stringify({ error: "Database not configured" }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      })
    }

    const client = new MongoClient(mongoUrl)

    try {
      await client.connect()
      const db = client.db("land2land")
      const collection = db.collection("contacts")

      const contacts = await collection.find({}).sort({ timestamp: -1 }).limit(100).toArray()

      return new Response(JSON.stringify({ contacts }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    } finally {
      await client.close()
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Unauthorized"
    const statusCode = errorMessage === "Unauthorized" ? 401 : 500

    return new Response(JSON.stringify({ error: errorMessage }), {
      status: statusCode,
      headers: { "Content-Type": "application/json" },
    })
  }
}
