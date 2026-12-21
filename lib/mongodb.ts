import { MongoClient, type Db } from "mongodb"

interface MongoCache {
  promise: Promise<{ client: MongoClient; db: Db }> | null
}

// Kept on globalThis so dev hot reloads and warm serverless invocations reuse one pooled connection.
const globalForMongo = globalThis as typeof globalThis & { __land2landMongo?: MongoCache }
const cache: MongoCache = (globalForMongo.__land2landMongo ??= { promise: null })

export function connectToDatabase() {
  const uri = process.env.MONGODB_URI
  if (!uri) {
    return Promise.reject(new Error("MONGODB_URI is not defined in environment variables"))
  }
  if (!uri.startsWith("mongodb://") && !uri.startsWith("mongodb+srv://")) {
    return Promise.reject(new Error("MONGODB_URI must start with 'mongodb://' or 'mongodb+srv://'"))
  }

  if (!cache.promise) {
    const client = new MongoClient(uri, { maxPoolSize: 10, minPoolSize: 1, maxIdleTimeMS: 60_000 })
    cache.promise = client
      .connect()
      .then(() => ({ client, db: client.db(process.env.MONGODB_DB || "land2land") }))
      .catch((error) => {
        cache.promise = null
        throw error
      })
  }
  return cache.promise
}

export async function getDatabase() {
  const { db } = await connectToDatabase()
  return db
}

export async function connectDB() {
  return getDatabase()
}
