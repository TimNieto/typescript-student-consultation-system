export const RETENTION_SECONDS = 30 * 86400

export async function purgeExpiredRequests(env: Env) {
  await env.DB.prepare(`
    DELETE FROM consultations
    WHERE deleted_at IS NOT NULL
      AND deleted_at <= unixepoch() - ?
  `).bind(RETENTION_SECONDS).run()
}
