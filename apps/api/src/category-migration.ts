import type { Queryable } from './db'
import { newId } from './ids'

/** Preserve group identity and type, including categories that formerly mixed programs. */
export async function migrateCategoryModes(tx: Queryable) {
  const categories = await tx.query<{ id: string; coach_account_id: string; name: string; is_default: number; created_at: string }>(
    `SELECT * FROM coach_categories ORDER BY created_at, id`,
  )
  for (const category of categories.rows) {
    const groups = await tx.query<{ id: string; mode: 'rec' | 'competitive' }>(
      `SELECT id, mode FROM coach_groups WHERE category_id = $1 ORDER BY id`, [category.id],
    )
    const modes = [...new Set(groups.rows.map(group => group.mode))]
    const primary = modes.length === 1 ? modes[0] : category.name === 'Team' ? 'competitive' : 'rec'
    await tx.query(`UPDATE coach_categories SET mode = $2 WHERE id = $1`, [category.id, primary])
    for (const mode of modes.filter(mode => mode !== primary)) {
      let name = `${category.name.slice(0, 42)} (${mode === 'rec' ? 'Rec' : 'Competitive'})`
      let suffix = 1
      while ((await tx.query(`SELECT 1 FROM coach_categories WHERE coach_account_id = $1 AND name = $2`, [category.coach_account_id, name])).rows.length) {
        name = `${category.name.slice(0, 38)} (${mode} ${suffix++})`
      }
      const id = newId()
      await tx.query(
        `INSERT INTO coach_categories (id, coach_account_id, name, is_default, mode, created_at) VALUES ($1, $2, $3, 0, $4, $5)`,
        [id, category.coach_account_id, name, mode, category.created_at],
      )
      await tx.query(`UPDATE coach_groups SET category_id = $2 WHERE category_id = $1 AND mode = $3`, [category.id, id, mode])
    }
    if (Number(category.is_default) === 1 && category.name === 'Team' && primary === 'competitive') {
      const collision = await tx.query(`SELECT 1 FROM coach_categories WHERE coach_account_id = $1 AND name = 'Competitive'`, [category.coach_account_id])
      if (!collision.rows.length) await tx.query(`UPDATE coach_categories SET name = 'Competitive' WHERE id = $1`, [category.id])
    }
  }
}

/** Legacy built-in names must not contradict their program after inference. */
export async function normalizeDefaultCategories(tx: Queryable) {
  const defaults = await tx.query<{ id: string; name: string; mode: string; coach_account_id: string; created_at: string }>(
    `SELECT * FROM coach_categories WHERE is_default = 1 ORDER BY id`,
  )
  for (const category of defaults.rows) {
    if (!['Team', 'Rec', 'Competitive'].includes(category.name)) continue
    const mode = category.name === 'Rec' ? 'rec' : 'competitive'
    if (mode !== category.mode) {
      const groups = await tx.query(`SELECT id FROM coach_groups WHERE category_id = $1`, [category.id])
      if (groups.rows.length) {
        let name = `${category.name} (${category.mode === 'rec' ? 'Rec' : 'Competitive'})`
        let suffix = 1
        while ((await tx.query(`SELECT 1 FROM coach_categories WHERE coach_account_id = $1 AND name = $2`, [category.coach_account_id, name])).rows.length) {
          name = `${category.name} (${category.mode} ${suffix++})`
        }
        const id = newId()
        await tx.query(
          `INSERT INTO coach_categories (id, coach_account_id, name, mode, is_default, created_at) VALUES ($1, $2, $3, $4, 0, $5)`,
          [id, category.coach_account_id, name, category.mode, category.created_at],
        )
        await tx.query(`UPDATE coach_groups SET category_id = $2 WHERE category_id = $1`, [category.id, id])
      }
      await tx.query(`UPDATE coach_categories SET mode = $2 WHERE id = $1`, [category.id, mode])
    }
    if (category.name === 'Team') {
      let name = 'Competitive'
      let suffix = 1
      while ((await tx.query(`SELECT 1 FROM coach_categories WHERE coach_account_id = $1 AND name = $2 AND id <> $3`, [category.coach_account_id, name, category.id])).rows.length) {
        name = `Competitive groups ${suffix++}`
      }
      await tx.query(`UPDATE coach_categories SET name = $2 WHERE id = $1`, [category.id, name])
    }
  }
}
