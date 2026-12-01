import type { FastifyInstance } from 'fastify'
import type { ChildDashboardResponse } from '@mgs/contracts'
import { resolveSession } from '../auth'
import { childAccess, childView } from '../authorization'
import { stringParam } from '../http'
import type { Deps } from '../auth'
import { progressView, type ProgressRow } from '../signing'
import { evaluateMilestones, MILESTONE_RULE_VERSION } from '../milestones'
import { forbidden } from '../errors'

type GoalRow = { slot: number; text: string; version: number; updated_at: string }
type InboxRow = {
  id: string
  type: string
  child_id: string
  ref_type: string
  ref_id: string
  created_at: string
  read_at: string | null
}

export function registerDashboardRoutes(app: FastifyInstance, deps: Deps) {
  app.get('/v1/children/:id/dashboard', async req => {
    const ctx = await resolveSession(deps.db, req, deps.now())
    return deps.db.transaction(async tx => {
      const access = await childAccess(tx, ctx, stringParam((req.params as { id: string }).id, 'child id'))
      if (access.coach && !access.guardian) {
        throw forbidden('The child practice board is only available to the child and their parent.', 'dashboard_restricted')
      }
      const child = access.child
      const viewer = childView(access, ctx)
      const viewerAccess: 'guardian' | 'child' = access.viaChildSession ? 'child' : 'guardian'
      const viewerDob = access.guardian || access.viaChildSession ? child.dob : undefined
      const [goals, progress, updates] = await Promise.all([
        tx.query<GoalRow>(
          `SELECT slot, text, version, updated_at FROM goals WHERE child_id = $1 ORDER BY slot`,
          [child.id],
        ),
        tx.query<ProgressRow & { username: string | null }>(
          `SELECT sp.*, a.username FROM skill_progress sp
             LEFT JOIN accounts a ON a.id = sp.signed_by
            WHERE sp.child_id = $1`,
          [child.id],
        ),
        tx.query<InboxRow>(
          `SELECT id, type, child_id, ref_type, ref_id, created_at, read_at
             FROM inbox_items
            WHERE child_recipient_id = $1
            ORDER BY created_at DESC
            LIMIT 8`,
          [child.id],
        ),
      ])

      const body: ChildDashboardResponse = {
        child: {
          id: viewer.id,
          displayCode: viewer.displayCode,
          firstName: viewer.firstName,
          lastInitial: viewer.lastInitial,
          ...(viewerDob ? { dob: viewerDob } : {}),
          avatarKey: viewer.avatarKey,
          mode: viewer.mode,
          pendingMode: viewer.pendingMode,
          division: viewer.division,
          curriculumKey: viewer.curriculumKey,
          access: viewerAccess,
        },
        focus: goals.rows[0] ? {
          slot: Number(goals.rows[0].slot),
          text: goals.rows[0].text,
          version: Number(goals.rows[0].version),
          updatedAt: goals.rows[0].updated_at,
        } : null,
        goals: goals.rows.map(row => ({
          slot: Number(row.slot),
          text: row.text,
          version: Number(row.version),
          updatedAt: row.updated_at,
        })),
        progress: {
          mode: child.mode,
          pendingMode: child.pending_mode,
          division: child.division,
          curriculumKey: child.curriculum_key,
          entries: progress.rows.map(row => progressView(row, row.username)),
        },
        updates: updates.rows.map(row => ({
          id: row.id,
          type: row.type,
          childId: row.child_id,
          refType: row.ref_type,
          refId: row.ref_id,
          createdAt: row.created_at,
          readAt: row.read_at,
        })),
        milestones: evaluateMilestones(progress.rows.map(row => ({
          skillKey: row.skill_key,
          stage: row.stage,
          signedBy: row.signed_by,
          signedAt: row.signed_at,
          legacy: Number(row.legacy) === 1,
          sourceMode: row.source_mode,
        })), child.mode),
        milestoneRuleVersion: MILESTONE_RULE_VERSION,
      }
      return body
    }, { isolationLevel: 'repeatable read' })
  })
}
