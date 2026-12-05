import type { Db } from './db'
import { curriculumFor, skillForProgressKey, progressKey, validProgressKeys } from '@mgs/gymnastics'
import { newId } from './ids'

export type Migration = { version: number; statements: string[] }

export const migrations: Migration[] = [
  {
    version: 1,
    statements: [
      `CREATE TABLE IF NOT EXISTS schema_migrations (
        version integer PRIMARY KEY,
        applied_at text NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS accounts (
        id text PRIMARY KEY,
        email text NOT NULL UNIQUE,
        password_hash text NOT NULL,
        username text NOT NULL UNIQUE,
        first_name text NOT NULL,
        last_initial text NOT NULL,
        dob text NOT NULL,
        display_code text NOT NULL UNIQUE,
        created_at text NOT NULL,
        disabled_at text
      )`,
      `CREATE TABLE IF NOT EXISTS account_roles (
        account_id text NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
        role text NOT NULL,
        PRIMARY KEY (account_id, role)
      )`,
      `CREATE TABLE IF NOT EXISTS pin_credentials (
        account_id text PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
        verifier text NOT NULL,
        failed_attempts integer NOT NULL DEFAULT 0,
        locked_until text,
        updated_at text NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS child_profiles (
        id text PRIMARY KEY,
        owner_account_id text NOT NULL REFERENCES accounts(id),
        first_name text NOT NULL,
        last_initial text NOT NULL,
        dob text NOT NULL,
        display_code text NOT NULL UNIQUE,
        avatar_key text NOT NULL,
        mode text NOT NULL CHECK (mode IN ('rec', 'competitive')),
        pending_mode text CHECK (pending_mode IS NULL OR pending_mode IN ('rec', 'competitive')),
        division text NOT NULL CHECK (division IN ('boys', 'girls', 'all')),
        curriculum_key text NOT NULL,
        created_at text NOT NULL,
        archived_at text
      )`,
      `CREATE TABLE IF NOT EXISTS guardian_links (
        child_id text NOT NULL REFERENCES child_profiles(id) ON DELETE CASCADE,
        account_id text NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
        created_at text NOT NULL,
        PRIMARY KEY (child_id, account_id)
      )`,
      `CREATE TABLE IF NOT EXISTS sessions (
        id text PRIMARY KEY,
        account_id text NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
        child_profile_id text REFERENCES child_profiles(id) ON DELETE CASCADE,
        token_hash text NOT NULL UNIQUE,
        created_at text NOT NULL,
        expires_at text NOT NULL,
        revoked_at text
      )`,
      `CREATE TABLE IF NOT EXISTS coach_invitations (
        id text PRIMARY KEY,
        child_id text NOT NULL REFERENCES child_profiles(id) ON DELETE CASCADE,
        created_by text NOT NULL REFERENCES accounts(id),
        token_hash text NOT NULL UNIQUE,
        target_email text,
        created_at text NOT NULL,
        expires_at text NOT NULL,
        redeemed_at text,
        redeemed_by text REFERENCES accounts(id),
        revoked_at text
      )`,
      `CREATE TABLE IF NOT EXISTS coach_links (
        child_id text NOT NULL REFERENCES child_profiles(id) ON DELETE CASCADE,
        coach_account_id text NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
        status text NOT NULL CHECK (status IN ('pending', 'active', 'revoked')),
        private_description text NOT NULL DEFAULT '',
        invited_by text REFERENCES accounts(id),
        created_at text NOT NULL,
        confirmed_at text,
        revoked_at text,
        PRIMARY KEY (child_id, coach_account_id)
      )`,
      `CREATE TABLE IF NOT EXISTS profile_events (
        id text PRIMARY KEY,
        child_id text NOT NULL REFERENCES child_profiles(id) ON DELETE CASCADE,
        type text NOT NULL,
        actor_account_id text REFERENCES accounts(id),
        detail text,
        occurred_at text NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS skill_progress (
        id text PRIMARY KEY,
        child_id text NOT NULL REFERENCES child_profiles(id) ON DELETE CASCADE,
        skill_key text NOT NULL,
        stage text NOT NULL CHECK (stage IN ('learn', 'prac', 'comp')),
        signed_by text REFERENCES accounts(id),
        signed_at text,
        legacy integer NOT NULL DEFAULT 0,
        version integer NOT NULL DEFAULT 1,
        updated_at text NOT NULL,
        UNIQUE (child_id, skill_key)
      )`,
      `CREATE TABLE IF NOT EXISTS progress_events (
        id text PRIMARY KEY,
        child_id text NOT NULL REFERENCES child_profiles(id) ON DELETE CASCADE,
        skill_key text NOT NULL,
        from_stage text,
        to_stage text,
        actor_account_id text REFERENCES accounts(id),
        actor_child_id text REFERENCES child_profiles(id),
        method text NOT NULL,
        occurred_at text NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS approval_requests (
        id text PRIMARY KEY,
        child_id text NOT NULL REFERENCES child_profiles(id) ON DELETE CASCADE,
        skill_key text NOT NULL,
        target_account_id text NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
        status text NOT NULL CHECK (status IN ('pending', 'approved', 'rejected', 'withdrawn', 'superseded')),
        created_at text NOT NULL,
        decided_at text,
        decided_by text REFERENCES accounts(id)
      )`,
      `CREATE TABLE IF NOT EXISTS goals (
        id text PRIMARY KEY,
        child_id text NOT NULL REFERENCES child_profiles(id) ON DELETE CASCADE,
        slot integer NOT NULL CHECK (slot BETWEEN 1 AND 3),
        text text NOT NULL,
        created_by text NOT NULL REFERENCES accounts(id),
        created_at text NOT NULL,
        updated_at text NOT NULL,
        version integer NOT NULL DEFAULT 1,
        UNIQUE (child_id, slot)
      )`,
      `CREATE TABLE IF NOT EXISTS skill_notes (
        id text PRIMARY KEY,
        child_id text NOT NULL REFERENCES child_profiles(id) ON DELETE CASCADE,
        skill_key text NOT NULL,
        body text NOT NULL,
        author_account_id text NOT NULL REFERENCES accounts(id),
        last_edited_by text REFERENCES accounts(id),
        created_at text NOT NULL,
        updated_at text NOT NULL,
        version integer NOT NULL DEFAULT 1,
        UNIQUE (child_id, skill_key)
      )`,
      `CREATE TABLE IF NOT EXISTS coach_categories (
        id text PRIMARY KEY,
        coach_account_id text NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
        name text NOT NULL,
        is_default integer NOT NULL DEFAULT 0,
        created_at text NOT NULL,
        UNIQUE (coach_account_id, name)
      )`,
      `CREATE TABLE IF NOT EXISTS coach_groups (
        id text PRIMARY KEY,
        category_id text NOT NULL REFERENCES coach_categories(id) ON DELETE CASCADE,
        name text NOT NULL,
        created_at text NOT NULL,
        UNIQUE (category_id, name)
      )`,
      `CREATE TABLE IF NOT EXISTS coach_group_members (
        group_id text NOT NULL REFERENCES coach_groups(id) ON DELETE CASCADE,
        child_id text NOT NULL REFERENCES child_profiles(id) ON DELETE CASCADE,
        created_at text NOT NULL,
        PRIMARY KEY (group_id, child_id)
      )`,
      `CREATE TABLE IF NOT EXISTS inbox_items (
        id text PRIMARY KEY,
        adult_recipient_id text REFERENCES accounts(id) ON DELETE CASCADE,
        child_recipient_id text REFERENCES child_profiles(id) ON DELETE CASCADE,
        child_id text NOT NULL REFERENCES child_profiles(id) ON DELETE CASCADE,
        type text NOT NULL,
        ref_type text NOT NULL,
        ref_id text NOT NULL,
        created_at text NOT NULL,
        read_at text,
        CHECK ((adult_recipient_id IS NULL) <> (child_recipient_id IS NULL))
      )`,
      `CREATE TABLE IF NOT EXISTS idempotency_keys (
        account_id text NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
        key text NOT NULL,
        route text NOT NULL,
        state text NOT NULL CHECK (state IN ('in_progress', 'completed')),
        status_code integer,
        response_body text,
        created_at text NOT NULL,
        PRIMARY KEY (account_id, key, route)
      )`,
      `CREATE INDEX IF NOT EXISTS sessions_token_idx ON sessions (token_hash)`,
      `CREATE INDEX IF NOT EXISTS child_owner_idx ON child_profiles (owner_account_id)`,
      `CREATE INDEX IF NOT EXISTS guardian_account_idx ON guardian_links (account_id)`,
      `CREATE INDEX IF NOT EXISTS coach_links_account_idx ON coach_links (coach_account_id)`,
      `CREATE INDEX IF NOT EXISTS progress_child_idx ON skill_progress (child_id)`,
      `CREATE INDEX IF NOT EXISTS approval_target_idx ON approval_requests (target_account_id, status)`,
      `CREATE INDEX IF NOT EXISTS approval_child_idx ON approval_requests (child_id, status)`,
      `CREATE INDEX IF NOT EXISTS inbox_adult_idx ON inbox_items (adult_recipient_id, created_at)`,
      `CREATE INDEX IF NOT EXISTS inbox_child_idx ON inbox_items (child_recipient_id, created_at)`,
    ],
  },
  {
    version: 2,
    statements: [
      `ALTER TABLE idempotency_keys ADD COLUMN request_hash text`,
    ],
  },
  {
    version: 3,
    statements: [
      `ALTER TABLE skill_progress ADD COLUMN source_mode text`,
      `ALTER TABLE skill_notes ADD COLUMN source_mode text`,
    ],
  },
  {
    version: 4,
    statements: [
      `CREATE TABLE IF NOT EXISTS coach_group_invitations (
        id text PRIMARY KEY,
        group_id text NOT NULL REFERENCES coach_groups(id) ON DELETE CASCADE,
        coach_account_id text NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
        token_hash text NOT NULL UNIQUE,
        created_at text NOT NULL,
        expires_at text NOT NULL,
        redeemed_at text,
        redeemed_by text REFERENCES accounts(id),
        revoked_at text
      )`,
      `CREATE INDEX IF NOT EXISTS coach_group_invitations_coach_idx ON coach_group_invitations (coach_account_id, created_at)`,
    ],
  },
  {
    version: 5,
    statements: [
      `ALTER TABLE coach_groups ADD COLUMN mode text NOT NULL DEFAULT 'rec'`,
    ],
  },
  {
    version: 6,
    statements: [
      `ALTER TABLE coach_groups ADD CONSTRAINT coach_groups_mode_check CHECK (mode IN ('rec', 'competitive'))`,
    ],
  },
  {
    version: 7,
    statements: [
      `CREATE TABLE IF NOT EXISTS mode_transition_snapshots (
        id text PRIMARY KEY,
        child_id text NOT NULL REFERENCES child_profiles(id) ON DELETE CASCADE,
        from_mode text NOT NULL CHECK (from_mode IN ('rec', 'competitive')),
        to_mode text NOT NULL CHECK (to_mode IN ('rec', 'competitive')),
        from_curriculum_key text NOT NULL,
        progress_json text NOT NULL,
        notes_json text NOT NULL,
        created_at text NOT NULL,
        restored_at text
      )`,
      `CREATE INDEX IF NOT EXISTS mode_transition_snapshots_child_idx
        ON mode_transition_snapshots (child_id, created_at)`,
    ],
  },
  {
    version: 8,
    statements: [
      `ALTER TABLE coach_group_invitations ADD COLUMN target_child_id text REFERENCES child_profiles(id) ON DELETE CASCADE`,
      `ALTER TABLE coach_group_invitations ADD COLUMN target_guardian_account_id text REFERENCES accounts(id) ON DELETE CASCADE`,
      `CREATE INDEX IF NOT EXISTS coach_group_invitations_target_guardian_idx
        ON coach_group_invitations (target_guardian_account_id, created_at)`,
      `CREATE INDEX IF NOT EXISTS coach_group_invitations_target_child_idx
        ON coach_group_invitations (target_child_id, created_at)`,
    ],
  },
  {
    version: 9,
    statements: [
      `CREATE TABLE IF NOT EXISTS coach_group_focus_skills (
        group_id text NOT NULL REFERENCES coach_groups(id) ON DELETE CASCADE,
        skill_key text NOT NULL,
        created_at text NOT NULL,
        PRIMARY KEY (group_id, skill_key)
      )`,
      `CREATE TABLE IF NOT EXISTS group_action_audits (
        id text PRIMARY KEY,
        group_id text NOT NULL REFERENCES coach_groups(id) ON DELETE CASCADE,
        actor_account_id text NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
        action_type text NOT NULL,
        payload_json text NOT NULL,
        results_json text NOT NULL,
        created_at text NOT NULL
      )`,
      `CREATE INDEX IF NOT EXISTS group_action_audits_group_idx
        ON group_action_audits (group_id, created_at)`,
    ],
  },
]

export async function migrate(db: Db) {
  await db.query(`CREATE TABLE IF NOT EXISTS schema_migrations (version integer PRIMARY KEY, applied_at text NOT NULL)`)
  const appliedRows = await db.query<{ version: number }>(`SELECT version FROM schema_migrations`)
  const applied = new Set(appliedRows.rows.map(row => Number(row.version)))
  for (const migration of migrations) {
    if (applied.has(migration.version)) continue
    await db.transaction(async tx => {
      for (const statement of migration.statements) await tx.query(statement)
      if (migration.version === 3) {
        const progress = await tx.query<{ id: string; mode: 'rec' | 'competitive' }>(
          `SELECT sp.id, cp.mode
             FROM skill_progress sp
             JOIN child_profiles cp ON cp.id = sp.child_id
            WHERE sp.source_mode IS NULL`,
        )
        for (const row of progress.rows) {
          await tx.query(`UPDATE skill_progress SET source_mode = $2 WHERE id = $1`, [row.id, row.mode])
        }
        const notes = await tx.query<{ id: string; mode: 'rec' | 'competitive' }>(
          `SELECT sn.id, cp.mode
             FROM skill_notes sn
             JOIN child_profiles cp ON cp.id = sn.child_id
            WHERE sn.source_mode IS NULL`,
        )
        for (const row of notes.rows) {
          await tx.query(`UPDATE skill_notes SET source_mode = $2 WHERE id = $1`, [row.id, row.mode])
        }
      }
      if (migration.version === 7) {
        const children = await tx.query<{ id: string; division: 'boys' | 'girls' | 'all'; created_at: string }>(
          `SELECT id, division, created_at
             FROM child_profiles
            WHERE mode = 'competitive' AND archived_at IS NULL`,
        )
        const recKeys = validProgressKeys('rec')
        for (const child of children.rows) {
          const existing = await tx.query(`SELECT 1 FROM mode_transition_snapshots WHERE child_id = $1`, [child.id])
          if (existing.rows.length) continue
          const progress = await tx.query<{
            skill_key: string; stage: 'learn' | 'prac' | 'comp'; signed_by: string | null;
            signed_at: string | null; legacy: number; source_mode: 'rec' | 'competitive' | null;
            version: number; updated_at: string;
          }>(
            `SELECT skill_key, stage, signed_by, signed_at, legacy, source_mode, version, updated_at
               FROM skill_progress
              WHERE child_id = $1 AND (legacy = 1 OR source_mode = 'rec')`,
            [child.id],
          )
          const seenProgress = new Set<string>()
          const restoredProgress = progress.rows.flatMap(row => {
            const skill = skillForProgressKey(row.skill_key)
            const skillKey = recKeys.has(row.skill_key)
              ? row.skill_key
              : skill ? progressKey('rec', skill) : row.skill_key
            if (seenProgress.has(skillKey)) return []
            seenProgress.add(skillKey)
            return [{
              skillKey,
              stage: row.stage,
              signedBy: row.signed_by,
              signedAt: row.signed_at,
              legacy: 0,
              sourceMode: 'rec' as const,
              version: Number(row.version),
              updatedAt: row.updated_at,
            }]
          })
          const notes = await tx.query<{
            skill_key: string; body: string; author_account_id: string; last_edited_by: string | null;
            created_at: string; updated_at: string; version: number; source_mode: 'rec' | 'competitive' | null;
          }>(
            `SELECT skill_key, body, author_account_id, last_edited_by, created_at, updated_at, version, source_mode
               FROM skill_notes
              WHERE child_id = $1 AND source_mode = 'rec'`,
            [child.id],
          )
          const restoredNotes = notes.rows.map(row => ({
            skillKey: row.skill_key,
            body: row.body,
            authorAccountId: row.author_account_id,
            lastEditedBy: row.last_edited_by,
            createdAt: row.created_at,
            updatedAt: row.updated_at,
            version: Number(row.version),
            sourceMode: 'rec' as const,
          }))
          await tx.query(
            `INSERT INTO mode_transition_snapshots
              (id, child_id, from_mode, to_mode, from_curriculum_key, progress_json, notes_json, created_at)
             VALUES ($1, $2, 'rec', 'competitive', $3, $4, $5, $6)`,
            [
              newId(),
              child.id,
              curriculumFor('rec', child.division)?.key ?? 'rec',
              JSON.stringify(restoredProgress),
              JSON.stringify(restoredNotes),
              child.created_at,
            ],
          )
        }
      }
      await tx.query(`INSERT INTO schema_migrations (version, applied_at) VALUES ($1, $2)`, [migration.version, new Date().toISOString()])
    })
  }
}
