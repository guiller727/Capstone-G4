/**
 * Declarative description of every editable table. The generic REST routes,
 * validation, backup/restore and activity log are all driven from this list.
 */

export type ColType = 'text' | 'int' | 'num' | 'bool' | 'date';

export interface ColDef {
  type: ColType;
  required?: boolean;
  enum?: readonly string[];
  max?: number; // max text length
  min?: number; // numeric minimum
  positive?: boolean; // numeric > 0
}

export interface ResourceDef {
  table: string;
  label: string; // human label, e.g. "task"
  cols: Record<string, ColDef>;
  orderBy: string;
  titleOf: (row: any) => string;
  /** Keep related fields consistent (e.g. checkbox <-> status). Mutates `data`. */
  normalize?: (data: Record<string, any>, prev: Record<string, any> | null) => void;
}

export const PRIORITIES = ['Low', 'Medium', 'High', 'Urgent'] as const;
export const TASK_CATEGORIES = [
  'Research and Documentation',
  'Hardware Development',
  'Software Development',
  'AI Model Development',
  'PCB Inspection and Testing',
  'System Integration',
  'Evaluation and Validation',
  'Presentation and Defense',
  'Administrative / Other',
] as const;
export const COMPONENT_STATUSES = [
  'Not Purchased',
  'Partially Purchased',
  'Purchased',
  'Acquired / Available',
  'Not Needed',
] as const;
export const SOFTWARE_STATUSES = ['Not Started', 'In Progress', 'Testing', 'Blocked', 'Done'] as const;
export const TEST_STATUSES = ['Not Tested', 'Pass', 'Fail', 'Review'] as const;
export const PCB_SIDES = ['Front', 'Back'] as const;

const today = () => new Date().toISOString().slice(0, 10);
const T = (max = 500, required = false): ColDef => ({ type: 'text', max, required });
const LONG = (): ColDef => ({ type: 'text', max: 10_000 });

export const resources: Record<string, ResourceDef> = {
  members: {
    table: 'members',
    label: 'member',
    cols: { name: T(120, true), role: T(120), notes: LONG() },
    orderBy: 'id ASC',
    titleOf: (r) => r.name,
  },
  chapters: {
    table: 'chapters',
    label: 'chapter',
    cols: {
      number: T(20),
      title: T(300, true),
      completed: { type: 'bool' },
      notes: LONG(),
      sort_order: { type: 'int' },
    },
    orderBy: 'sort_order ASC, id ASC',
    titleOf: (r) => (r.number ? `Chapter ${r.number} – ${r.title}` : r.title),
  },
  chapter_sections: {
    table: 'chapter_sections',
    label: 'paper section',
    cols: {
      chapter_id: { type: 'int', required: true },
      title: T(300, true),
      completed: { type: 'bool' },
      notes: LONG(),
      sort_order: { type: 'int' },
    },
    orderBy: 'chapter_id ASC, sort_order ASC, id ASC',
    titleOf: (r) => r.title,
  },
  tasks: {
    table: 'tasks',
    label: 'task',
    cols: {
      title: T(300, true),
      description: LONG(),
      category: { type: 'text', enum: TASK_CATEGORIES },
      priority: { type: 'text', enum: PRIORITIES },
      due_date: { type: 'date' },
      completed: { type: 'bool' },
      notes: LONG(),
    },
    orderBy: 'id ASC',
    titleOf: (r) => r.title,
    normalize: (d, prev) => {
      if ('completed' in d && d.completed !== prev?.completed) {
        d.completed_at = d.completed ? new Date().toISOString() : null;
      }
    },
  },
  reminders: {
    table: 'reminders',
    label: 'reminder',
    cols: {
      title: T(300, true),
      description: LONG(),
      remind_date: { type: 'date', required: true },
      remind_time: T(10),
      priority: { type: 'text', enum: PRIORITIES },
      completed: { type: 'bool' },
      task_id: { type: 'int' },
    },
    orderBy: 'remind_date ASC, id ASC',
    titleOf: (r) => r.title,
  },
  components: {
    table: 'components',
    label: 'component',
    cols: {
      name: T(200, true),
      description: LONG(),
      planned_qty: { type: 'int', min: 0 },
      purchased_qty: { type: 'int', min: 0 },
      available_qty: { type: 'int', min: 0 },
      status: { type: 'text', enum: COMPONENT_STATUSES },
      estimated_price: { type: 'num', min: 0 },
      actual_price: { type: 'num', min: 0 },
      supplier: T(200),
      purchase_date: { type: 'date' },
      acquired: { type: 'bool' },
      notes: LONG(),
      sort_order: { type: 'int' },
    },
    orderBy: 'sort_order ASC, id ASC',
    titleOf: (r) => r.name,
    normalize: (d, prev) => {
      const merged = { ...(prev ?? {}), ...d };
      // Ticking the "acquired" checkbox marks the item purchased & available
      if ('acquired' in d && d.acquired && !prev?.acquired) {
        const planned = merged.planned_qty ?? 1;
        if ((merged.purchased_qty ?? 0) < planned) d.purchased_qty = planned;
        if ((merged.available_qty ?? 0) < (d.purchased_qty ?? merged.purchased_qty)) {
          d.available_qty = d.purchased_qty ?? merged.purchased_qty;
        }
        if (!('status' in d) || d.status === 'Not Purchased' || d.status === 'Partially Purchased') {
          d.status = 'Acquired / Available';
        }
        if (!merged.purchase_date && !('purchase_date' in d)) d.purchase_date = today();
      } else if ('acquired' in d && !d.acquired && prev?.acquired && !('status' in d)) {
        d.status = (merged.purchased_qty ?? 0) > 0 ? 'Partially Purchased' : 'Not Purchased';
      } else if ('status' in d && !('acquired' in d)) {
        d.acquired = d.status === 'Purchased' || d.status === 'Acquired / Available';
      }
    },
  },
  expenses: {
    table: 'expenses',
    label: 'expense',
    cols: {
      member_id: { type: 'int', required: true },
      component_id: { type: 'int' },
      item: T(300, true),
      quantity: { type: 'num', positive: true },
      unit_price: { type: 'num', min: 0 },
      purchase_date: { type: 'date' },
      paid: { type: 'bool' },
      paid_date: { type: 'date' },
      remarks: LONG(),
    },
    orderBy: 'purchase_date DESC NULLS LAST, id DESC',
    titleOf: (r) => r.item,
    normalize: (d, prev) => {
      if ('paid' in d && d.paid !== prev?.paid) {
        if (d.paid && !('paid_date' in d && d.paid_date)) d.paid_date = today();
        if (!d.paid) d.paid_date = null;
      }
    },
  },
  software_tasks: {
    table: 'software_tasks',
    label: 'software item',
    cols: {
      name: T(300, true),
      description: LONG(),
      status: { type: 'text', enum: SOFTWARE_STATUSES },
      priority: { type: 'text', enum: PRIORITIES },
      completed: { type: 'bool' },
      notes: LONG(),
      sort_order: { type: 'int' },
    },
    orderBy: 'sort_order ASC, id ASC',
    titleOf: (r) => r.name,
    normalize: (d, prev) => {
      if ('completed' in d && !('status' in d)) {
        if (d.completed) d.status = 'Done';
        else if (prev?.status === 'Done') d.status = 'In Progress';
      } else if ('status' in d && !('completed' in d)) {
        d.completed = d.status === 'Done';
      }
    },
  },
  test_cases: {
    table: 'test_cases',
    label: 'test case',
    cols: {
      test_code: T(40, true),
      description: T(2000, true),
      pcb_type: T(200),
      pcb_side: { type: 'text', enum: PCB_SIDES },
      expected_result: LONG(),
      actual_result: LONG(),
      status: { type: 'text', enum: TEST_STATUSES },
      date_tested: { type: 'date' },
      notes: LONG(),
    },
    orderBy: 'id ASC',
    titleOf: (r) => `${r.test_code} ${r.description}`.slice(0, 120),
  },
  milestones: {
    table: 'milestones',
    label: 'milestone',
    cols: {
      title: T(300, true),
      description: LONG(),
      target_date: { type: 'date' },
      completed: { type: 'bool' },
      completed_date: { type: 'date' },
      sort_order: { type: 'int' },
    },
    orderBy: 'sort_order ASC, target_date ASC NULLS LAST, id ASC',
    titleOf: (r) => r.title,
    normalize: (d, prev) => {
      if ('completed' in d && d.completed !== prev?.completed) {
        if (d.completed && !('completed_date' in d && d.completed_date)) d.completed_date = today();
        if (!d.completed) d.completed_date = null;
      }
    },
  },
};

/** Extra server-managed columns that are writable by normalize() / restore. */
export const extraWritable: Record<string, string[]> = { tasks: ['completed_at'] };

/** Insert order respecting foreign keys (delete in reverse). */
export const TABLE_ORDER = [
  'members',
  'chapters',
  'chapter_sections',
  'tasks',
  'reminders',
  'components',
  'expenses',
  'software_tasks',
  'test_cases',
  'milestones',
  'activity_logs',
] as const;

export class ValidationError extends Error {
  status = 400;
}

/** Validate and coerce a request body. Unknown keys are ignored. */
export function validate(def: ResourceDef, body: any, partial: boolean): Record<string, any> {
  if (!body || typeof body !== 'object') throw new ValidationError('Request body must be a JSON object.');
  const out: Record<string, any> = {};
  for (const [col, cd] of Object.entries(def.cols)) {
    const has = Object.prototype.hasOwnProperty.call(body, col);
    if (!has) {
      if (!partial && cd.required) throw new ValidationError(`"${col}" is required.`);
      continue;
    }
    out[col] = coerce(col, cd, body[col]);
  }
  return out;
}

function coerce(col: string, cd: ColDef, raw: any): any {
  const empty = raw === null || raw === undefined || (typeof raw === 'string' && raw.trim() === '');
  if (cd.type === 'bool') return Boolean(raw) && raw !== 'false';
  if (empty) {
    if (cd.required) throw new ValidationError(`"${col}" cannot be empty.`);
    return null;
  }
  switch (cd.type) {
    case 'text': {
      const s = String(raw).trim();
      if (cd.max && s.length > cd.max) throw new ValidationError(`"${col}" is too long (max ${cd.max} characters).`);
      if (cd.enum && !cd.enum.includes(s)) throw new ValidationError(`"${col}" must be one of: ${cd.enum.join(', ')}.`);
      return s;
    }
    case 'int':
    case 'num': {
      const n = Number(raw);
      if (!Number.isFinite(n)) throw new ValidationError(`"${col}" must be a number.`);
      if (cd.type === 'int' && !Number.isInteger(n)) throw new ValidationError(`"${col}" must be a whole number.`);
      if (cd.min !== undefined && n < cd.min) throw new ValidationError(`"${col}" cannot be less than ${cd.min}.`);
      if (cd.positive && n <= 0) throw new ValidationError(`"${col}" must be greater than zero.`);
      if (Math.abs(n) > 1e10) throw new ValidationError(`"${col}" is too large.`);
      return cd.type === 'num' ? Math.round(n * 100) / 100 : n;
    }
    case 'date': {
      const s = String(raw).slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || Number.isNaN(Date.parse(s))) {
        throw new ValidationError(`"${col}" must be a date (YYYY-MM-DD).`);
      }
      return s;
    }
  }
}

/** Human-readable activity line. No member identities — the workspace is shared. */
export function activityMessage(
  def: ResourceDef,
  action: 'create' | 'update' | 'delete',
  row: any,
  prev: any | null,
  changed: string[],
): string {
  const name = `“${def.titleOf(row)}”`;
  const who = 'A group member';
  if (action === 'create') return `${who} added ${def.label} ${name}.`;
  if (action === 'delete') return `${who} deleted ${def.label} ${name}.`;
  if (prev) {
    if (changed.includes('completed') && row.completed !== prev.completed) {
      return row.completed ? `${who} marked ${def.label} ${name} as completed.` : `${who} reopened ${def.label} ${name}.`;
    }
    if (changed.includes('paid') && row.paid !== prev.paid) {
      return row.paid ? `${who} marked expense ${name} as paid.` : `${who} marked expense ${name} as unpaid.`;
    }
    if (changed.includes('acquired') && row.acquired !== prev.acquired) {
      return row.acquired ? `${who} marked component ${name} as acquired.` : `${who} marked component ${name} as still needed.`;
    }
    if (changed.includes('status') && row.status !== prev.status) {
      return `${who} changed ${def.label} ${name} status to ${row.status}.`;
    }
  }
  return `${who} updated ${def.label} ${name}.`;
}
