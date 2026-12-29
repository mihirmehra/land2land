import type { Db, ObjectId } from "mongodb"

/**
 * Writes to the existing admin_activity_logs collection using the same field
 * shape as recordAgentAdminActivity. Tag markup itself is never stored in the
 * log; only the metadata that changed.
 */
export async function recordHeadTagActivity(
  db: Db,
  input: {
    actorId: ObjectId
    action: "head_tag.created" | "head_tag.updated" | "head_tag.deleted"
    targetId: string
    before?: Record<string, unknown>
    after?: Record<string, unknown>
  },
) {
  try {
    await db.collection("admin_activity_logs").insertOne({
      actor_id: input.actorId,
      entity_type: "head_tag",
      entity_id: input.targetId,
      action: input.action,
      note: "",
      before: input.before ?? null,
      after: input.after ?? null,
      created_at: new Date(),
    })
  } catch (error) {
    console.error("Failed to record head tag activity:", error instanceof Error ? error.message : "unknown error")
  }
}
