import { useState, type FormEvent, type ReactNode } from 'react';
import { Button, Modal } from './ui';
import { cx } from '../lib/utils';

export interface Field {
  name: string;
  label: string;
  type: 'text' | 'textarea' | 'select' | 'date' | 'time' | 'number' | 'checkbox';
  options?: (string | { value: string; label: string })[];
  required?: boolean;
  placeholder?: string;
  min?: number;
  step?: string;
  half?: boolean; // half width on wider screens
  help?: string;
  integer?: boolean;
  positive?: boolean;
}

/**
 * Generic add/edit form. `onSubmit` receives cleaned values (empty → null, numbers parsed)
 * and returns true when saved, so the dialog can close.
 */
export function FormModal({ title, fields, initial, onSubmit, onClose, submitLabel = 'Save', extra }: {
  title: string;
  fields: Field[];
  initial?: Record<string, any>;
  onSubmit: (values: Record<string, any>) => Promise<boolean>;
  onClose: () => void;
  submitLabel?: string;
  extra?: (values: Record<string, any>) => ReactNode;
}) {
  const [values, setValues] = useState<Record<string, any>>(() => {
    const v: Record<string, any> = {};
    for (const f of fields) {
      const raw = initial?.[f.name];
      v[f.name] = f.type === 'checkbox' ? Boolean(raw) : raw == null ? '' : String(raw);
    }
    return v;
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const set = (name: string, val: any) => {
    setValues((v) => ({ ...v, [name]: val }));
    if (errors[name]) setErrors((e) => ({ ...e, [name]: '' }));
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    const out: Record<string, any> = {};
    for (const f of fields) {
      const raw = values[f.name];
      if (f.type === 'checkbox') { out[f.name] = Boolean(raw); continue; }
      const s = String(raw ?? '').trim();
      if (!s) {
        if (f.required) errs[f.name] = `Enter ${f.label.toLowerCase()}.`;
        out[f.name] = null;
        continue;
      }
      if (f.type === 'number') {
        const n = Number(s);
        if (!Number.isFinite(n)) errs[f.name] = 'Enter a number.';
        else if (f.integer && !Number.isInteger(n)) errs[f.name] = 'Enter a whole number.';
        else if (f.positive && n <= 0) errs[f.name] = 'Must be greater than zero.';
        else if (f.min !== undefined && n < f.min) errs[f.name] = `Cannot be less than ${f.min}.`;
        out[f.name] = n;
      } else {
        out[f.name] = s;
      }
    }
    setErrors(errs);
    if (Object.values(errs).some(Boolean)) return;
    setSaving(true);
    const ok = await onSubmit(out);
    setSaving(false);
    if (ok) onClose();
  };

  return (
    <Modal
      title={title}
      onClose={onClose}
      wide={fields.length > 6}
      footer={
        <>
          <Button type="button" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="record-form" variant="primary" disabled={saving}>
            {saving ? 'Saving…' : submitLabel}
          </Button>
        </>
      }
    >
      <form id="record-form" onSubmit={submit} noValidate className="grid grid-cols-2 gap-x-4 gap-y-4">
        {fields.map((f, i) => (
          <div key={f.name} className={cx('col-span-2', f.half && 'sm:col-span-1')}>
            {f.type === 'checkbox' ? (
              <label className="flex min-h-[42px] cursor-pointer items-center gap-3 text-[15px]">
                <input
                  type="checkbox"
                  checked={values[f.name]}
                  onChange={(e) => set(f.name, e.target.checked)}
                  className="h-5 w-5 rounded accent-pcb-600"
                />
                {f.label}
              </label>
            ) : (
              <>
                <label htmlFor={`f-${f.name}`} className="label">
                  {f.label}
                  {f.required && <span className="text-fail-500"> *</span>}
                </label>
                {f.type === 'textarea' ? (
                  <textarea
                    id={`f-${f.name}`}
                    rows={3}
                    className="input resize-y"
                    value={values[f.name]}
                    placeholder={f.placeholder}
                    onChange={(e) => set(f.name, e.target.value)}
                  />
                ) : f.type === 'select' ? (
                  <select id={`f-${f.name}`} className="input min-h-[42px]" value={values[f.name]} onChange={(e) => set(f.name, e.target.value)}>
                    {!f.required && <option value="">—</option>}
                    {f.options?.map((o) => {
                      const v = typeof o === 'string' ? o : o.value;
                      const l = typeof o === 'string' ? o : o.label;
                      return <option key={v} value={v}>{l}</option>;
                    })}
                  </select>
                ) : (
                  <input
                    id={`f-${f.name}`}
                    autoFocus={i === 0}
                    type={f.type}
                    inputMode={f.type === 'number' ? 'decimal' : undefined}
                    step={f.step}
                    min={f.min}
                    className="input min-h-[42px]"
                    value={values[f.name]}
                    placeholder={f.placeholder}
                    onChange={(e) => set(f.name, e.target.value)}
                  />
                )}
              </>
            )}
            {errors[f.name] ? (
              <p className="mt-1 text-sm text-fail-600">{errors[f.name]}</p>
            ) : (
              f.help && <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{f.help}</p>
            )}
          </div>
        ))}
        {extra && <div className="col-span-2">{extra(values)}</div>}
      </form>
    </Modal>
  );
}
