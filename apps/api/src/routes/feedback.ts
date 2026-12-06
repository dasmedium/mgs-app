import type { FastifyInstance } from 'fastify'
import { deleteGoalSchema, deleteNoteSchema, goalSchema, noteSchema } from '@mgs/contracts'
import { validProgressKeys } from '@mgs/gymnastics'
import type { Deps } from '../auth'
import { resolveSession } from '../auth'
import {
  addInbox, childAccess, requireAdultAccess, verifyPin,
} from '../authorization'
import { AppError, conflict, notFound } from '../errors'
import { parse, slotParam, stringParam } from '../http'
import { newId } from '../ids'

type GoalRow = { id: string; child_id: string; slot: number; text: string; created_by: string; created_at: string; updated_at: string; version: number }
type NoteRow = {
  id: string; child_id: string; skill_key: string; body: string; author_account_id: string;
  last_edited_by: string | null; created_at: string; updated_at: string; version: number;
  author_username: string; editor_username: string | null; source_mode: 'rec' | 'competitive' | null;
}

const goalView = (row: GoalRow) => ({
  slot: Number(row.slot),
  text: row.text,
  version: Number(row.version),
  updatedAt: row.updated_at,
})

const noteView = (row: NoteRow, legacy: boolean, mode: 'rec' | 'competitive', childViewer = false) => ({
  skillKey: row.skill_key,
  body: row.body,
  legacy,
  sourceMode: row.source_mode,
  author: { username: childViewer ? 'Coach note' : row.author_username, avatarKey: childViewer ? 'role-coach-note' : row.author_account_id },
  lastEditedBy: childViewer ? null : row.editor_username ? { username: row.editor_username, avatarKey: row.last_edited_by! } : null,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
  version: Number(row.version),
  canEdit: !childViewer && mode === 'competitive' && !legacy,
  canDelete: !childViewer && mode === 'competitive' && !legacy,
})

// A note is only "legacy" once the profile has moved to Competitive and the note
// still carries Rec provenance (or its skill no longer exists in the curriculum).
// Notes authored during Rec mode remain editable while the profile is in Rec.
const isLegacyNote = (row: NoteRow, mode: 'rec' | 'competitive') =>
  (row.source_mode === 'rec' && mode === 'competitive') || !validProgressKeys(mode).has(row.skill_key)

function validateSkillKey(mode: 'rec' | 'competitive', key: string) {
  if (!validProgressKeys(mode).has(key)) throw new AppError(422, 'unknown_skill', 'That skill is not part of this curriculum.')
}

export function registerFeedbackRoutes(app: FastifyInstance, deps: Deps) {
  app.get('/v1/children/:id/goals', async req => {
    const ctx = await resolveSession(deps.db, req, deps.now())
    const access = await childAccess(deps.db, ctx, stringParam((req.params as { id: string }).id, 'child id'))
    const rows = await deps.db.query<GoalRow>(`SELECT * FROM goals WHERE child_id = $1 ORDER BY slot`, [access.child.id])
    return { goals: rows.rows.map(goalView) }
  })

  app.put('/v1/children/:id/goals/:slot', async req => {
    const ctx = await resolveSession(deps.db, req, deps.now())
    requireAdultAccess(ctx)
    const params = req.params as { id: string; slot: string }
    const access = await childAccess(deps.db, ctx, stringParam(params.id, 'child id'))
    if (!access.guardian && !access.coach) throw notFound('That child profile was not found.')
    const slot = slotParam(params.slot)
    const input = parse(goalSchema, req.body)
    const existing = await deps.db.query<GoalRow>(`SELECT * FROM goals WHERE child_id = $1 AND slot = $2`, [access.child.id, slot])
    const current = existing.rows[0]
    if (input.version !== undefined && (!current || Number(current.version) !== input.version)) {
      throw conflict('version_conflict', 'That goal changed on another device. Refresh and try again.')
    }
    const now = deps.now().toISOString()
    await deps.db.transaction(async tx => {
      if (current) {
        await tx.query(
          `UPDATE goals SET text = $3, updated_at = $4, version = version + 1 WHERE child_id = $1 AND slot = $2`,
          [access.child.id, slot, input.text, now],
        )
      } else {
        await tx.query(
          `INSERT INTO goals (id, child_id, slot, text, created_by, created_at, updated_at, version)
           VALUES ($1, $2, $3, $4, $5, $6, $6, 1)`,
          [newId(), access.child.id, slot, input.text, ctx.account.id, now],
        )
      }
      await addInbox(tx, {
        childRecipientId: access.child.id,
        childId: access.child.id,
        type: 'goal_changed',
        refType: 'goal',
        refId: String(slot),
        now,
      })
    })
    const saved = await deps.db.query<GoalRow>(`SELECT * FROM goals WHERE child_id = $1 AND slot = $2`, [access.child.id, slot])
    return { goal: goalView(saved.rows[0]) }
  })

  app.delete('/v1/children/:id/goals/:slot', async req => {
    const ctx = await resolveSession(deps.db, req, deps.now())
    requireAdultAccess(ctx)
    const params = req.params as { id: string; slot: string }
    const access = await childAccess(deps.db, ctx, stringParam(params.id, 'child id'))
    if (!access.guardian && !access.coach) throw notFound('That child profile was not found.')
    const slot = slotParam(params.slot)
    const input = parse(deleteGoalSchema, req.body ?? {})
    const existing = await deps.db.query<GoalRow>(`SELECT * FROM goals WHERE child_id = $1 AND slot = $2`, [access.child.id, slot])
    const current = existing.rows[0]
    if (!current) throw notFound('That goal was not found.')
    if (input.version !== undefined && Number(current.version) !== input.version) {
      throw conflict('version_conflict', 'That goal changed on another device. Refresh and try again.')
    }
    await deps.db.transaction(async tx => {
      const deleted = input.version === undefined
        ? await tx.query(`DELETE FROM goals WHERE child_id = $1 AND slot = $2`, [access.child.id, slot])
        : await tx.query(`DELETE FROM goals WHERE child_id = $1 AND slot = $2 AND version = $3`, [access.child.id, slot, input.version])
      if (!deleted.rowCount) throw conflict('version_conflict', 'That goal changed on another device. Refresh and try again.')
      await addInbox(tx, {
        childRecipientId: access.child.id,
        childId: access.child.id,
        type: 'goal_changed',
        refType: 'goal',
        refId: String(slot),
        now: deps.now().toISOString(),
      })
    })
    return { deleted: true }
  })

  app.get('/v1/children/:id/notes', async req => {
    const ctx = await resolveSession(deps.db, req, deps.now())
    const access = await childAccess(deps.db, ctx, stringParam((req.params as { id: string }).id, 'child id'))
    const rows = await deps.db.query<NoteRow>(
      `SELECT n.*, author.username AS author_username, editor.username AS editor_username
         FROM skill_notes n
         JOIN accounts author ON author.id = n.author_account_id
         LEFT JOIN accounts editor ON editor.id = n.last_edited_by
        WHERE n.child_id = $1
        ORDER BY n.updated_at DESC`,
      [access.child.id],
    )
    return {
      notes: rows.rows.map(row => noteView(
        row,
        isLegacyNote(row, access.child.mode),
        access.child.mode,
        access.viaChildSession,
      )),
    }
  })

  app.put('/v1/children/:id/skills/:skillKey/note', async req => {
    const ctx = await resolveSession(deps.db, req, deps.now())
    requireAdultAccess(ctx)
    const params = req.params as { id: string; skillKey: string }
    const access = await childAccess(deps.db, ctx, stringParam(params.id, 'child id'))
    if (!access.guardian && !access.coach) throw notFound('That child profile was not found.')
    if (access.child.mode === 'rec') {
      throw conflict('rec_notes_read_only', 'Skill notes are read-only while this profile is in Rec mode.')
    }
    const skillKey = stringParam(params.skillKey, 'skill key')
    validateSkillKey(access.child.mode, skillKey)
    const input = parse(noteSchema, req.body)
    const existingResult = await deps.db.query<NoteRow>(
      `SELECT n.*, author.username AS author_username, editor.username AS editor_username
         FROM skill_notes n JOIN accounts author ON author.id = n.author_account_id
         LEFT JOIN accounts editor ON editor.id = n.last_edited_by
        WHERE n.child_id = $1 AND n.skill_key = $2`,
      [access.child.id, skillKey],
    )
    const existing = existingResult.rows[0]
    if (existing?.source_mode === 'rec' && access.child.mode === 'competitive') {
      throw conflict('legacy_note', 'Legacy Rec notes are read-only after Competitive activation.')
    }
    const now = deps.now().toISOString()
    if (existing) {
      if (!input.pin) throw new AppError(403, 'pin_required', 'Enter your PIN to edit or replace this skill note.')
      if (input.version === undefined) throw new AppError(400, 'version_required', 'Refresh the note before editing it.')
      if (Number(existing.version) !== input.version) throw conflict('version_conflict', 'That note changed on another device. Refresh and try again.')
      await verifyPin(deps, ctx.account.id, input.pin)
      await deps.db.transaction(async tx => {
        if (input.mode === 'replace') {
          await tx.query(
            `UPDATE skill_notes SET body = $3, author_account_id = $4, last_edited_by = $4, updated_at = $5, version = version + 1
              WHERE child_id = $1 AND skill_key = $2`,
            [access.child.id, skillKey, input.body, ctx.account.id, now],
          )
        } else {
          await tx.query(
            `UPDATE skill_notes SET body = $3, last_edited_by = $4, updated_at = $5, version = version + 1
              WHERE child_id = $1 AND skill_key = $2`,
            [access.child.id, skillKey, input.body, ctx.account.id, now],
          )
        }
        await addInbox(tx, {
          childRecipientId: access.child.id,
          childId: access.child.id,
          type: 'skill_note',
          refType: 'skill',
          refId: skillKey,
          now,
        })
      })
    } else {
      await deps.db.transaction(async tx => {
        await tx.query(
          `INSERT INTO skill_notes (id, child_id, skill_key, body, author_account_id, source_mode, created_at, updated_at, version)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $7, 1)`,
          [newId(), access.child.id, skillKey, input.body, ctx.account.id, access.child.mode, now],
        )
        await addInbox(tx, {
          childRecipientId: access.child.id,
          childId: access.child.id,
          type: 'skill_note',
          refType: 'skill',
          refId: skillKey,
          now,
        })
      })
    }
    const saved = await deps.db.query<NoteRow>(
      `SELECT n.*, author.username AS author_username, editor.username AS editor_username
         FROM skill_notes n JOIN accounts author ON author.id = n.author_account_id
         LEFT JOIN accounts editor ON editor.id = n.last_edited_by
        WHERE n.child_id = $1 AND n.skill_key = $2`,
      [access.child.id, skillKey],
    )
    return { note: noteView(saved.rows[0], isLegacyNote(saved.rows[0], access.child.mode), access.child.mode) }
  })

  app.delete('/v1/children/:id/skills/:skillKey/note', async req => {
    const ctx = await resolveSession(deps.db, req, deps.now())
    requireAdultAccess(ctx)
    const params = req.params as { id: string; skillKey: string }
    const access = await childAccess(deps.db, ctx, stringParam(params.id, 'child id'))
    if (access.child.mode === 'rec') {
      throw conflict('rec_notes_read_only', 'Skill notes are read-only while this profile is in Rec mode.')
    }
    const skillKey = stringParam(params.skillKey, 'skill key')
    const input = parse(deleteNoteSchema, req.body)
    const existing = await deps.db.query<NoteRow>(`SELECT * FROM skill_notes WHERE child_id = $1 AND skill_key = $2`, [access.child.id, skillKey])
    const note = existing.rows[0]
    if (!note) throw notFound('That skill note was not found.')
    if (note.source_mode === 'rec' && access.child.mode === 'competitive') {
      throw conflict('legacy_note', 'Legacy Rec notes are read-only after Competitive activation.')
    }
    if (input.version !== undefined && Number(note.version) !== input.version) {
      throw conflict('version_conflict', 'That note changed on another device. Refresh and try again.')
    }
    await verifyPin(deps, ctx.account.id, input.pin)
    const now = deps.now().toISOString()
    await deps.db.transaction(async tx => {
      await tx.query(`DELETE FROM skill_notes WHERE child_id = $1 AND skill_key = $2`, [access.child.id, skillKey])
      await addInbox(tx, {
        childRecipientId: access.child.id,
        childId: access.child.id,
        type: 'skill_note_removed',
        refType: 'skill',
        refId: skillKey,
        now,
      })
    })
    return { deleted: true }
  })
}
