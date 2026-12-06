import type { Deal, Ref, Stage } from '../api/types'
import { STAGE_LABELS, STAGES, USUAL_PROBABILITY } from '../lib/stages'
import { localToday } from '../lib/today'
import { dealSchema, type DealPayload } from '../lib/validation'
import { FormError, FormField } from './FormField'
import { RecordPicker } from './RecordPicker'
import { idOf, messageOf, useRecordForm } from './useRecordForm'

interface Values {
  name: string
  organization_id: string
  contact_id: string
  stage: string
  value: string
  probability: string
  close_date: string
}

interface Links {
  organization: Ref | null
  contact: Ref | null
}

function startingValues(record: Deal | undefined, links: Links, stage: Stage): Values {
  return {
    name: record?.name ?? '',
    organization_id: idOf(links.organization),
    contact_id: idOf(links.contact),
    stage: record?.stage ?? stage,
    value: record ? String(record.value) : '',
    probability: String(record?.probability ?? USUAL_PROBABILITY[stage]),
    close_date: record?.close_date ?? '',
  }
}

/**
 * Add or edit a deal. Choosing a new stage fills in its usual probability and, for Won or
 * Lost, today's close date. Either can be changed before saving.
 */
export function DealForm({
  record,
  organization,
  contact,
  stage = 'new',
  onSave,
  onCancel,
}: {
  record?: Deal
  organization?: Ref | null
  contact?: Ref | null
  stage?: Stage
  onSave: (payload: DealPayload) => Promise<unknown>
  onCancel: () => void
}) {
  const links: Links = {
    organization: record?.organization ?? organization ?? null,
    contact: record?.contact ?? contact ?? null,
  }
  const { form, onSubmit, formError, errors, submitting } = useRecordForm<Values, DealPayload>({
    schema: dealSchema,
    defaultValues: startingValues(record, links, stage),
    save: onSave,
  })
  const e = errors as Record<string, { message?: unknown }>
  const stageField = form.register('stage', {
    onChange: (event: React.ChangeEvent<HTMLSelectElement>) => {
      const next = event.target.value as Stage
      form.setValue('probability', String(USUAL_PROBABILITY[next]), { shouldDirty: true })
      if (next === 'won' || next === 'lost') form.setValue('close_date', localToday(), { shouldDirty: true })
    },
  })
  return (
    <form onSubmit={onSubmit} noValidate aria-label={record ? 'Edit deal' : 'Add deal'}>
      <div className="form-grid">
        <FormField label="Name" required error={messageOf(e, 'name')} wide>
          {(props) => <input {...props} {...form.register('name')} />}
        </FormField>
        <FormField label="Organization" error={messageOf(e, 'organization_id')}>
          {(props) => (
            <RecordPicker
              {...props}
              {...form.register('organization_id')}
              kind="organizations"
              current={links.organization}
            />
          )}
        </FormField>
        <FormField label="Main contact" error={messageOf(e, 'contact_id')}>
          {(props) => (
            <RecordPicker {...props} {...form.register('contact_id')} kind="contacts" current={links.contact} />
          )}
        </FormField>
        <FormField label="Stage" required error={messageOf(e, 'stage')}>
          {(props) => (
            <select {...props} {...stageField}>
              {STAGES.map((s) => (
                <option key={s} value={s}>
                  {STAGE_LABELS[s]} ({USUAL_PROBABILITY[s]}%)
                </option>
              ))}
            </select>
          )}
        </FormField>
        <FormField label="Value, US dollars" required error={messageOf(e, 'value')}>
          {(props) => (
            <input {...props} {...form.register('value')} inputMode="numeric" className="mono" placeholder="0" />
          )}
        </FormField>
        <FormField label="Probability, %" required error={messageOf(e, 'probability')}>
          {(props) => <input {...props} {...form.register('probability')} inputMode="numeric" className="mono" />}
        </FormField>
        <FormField label="Close date" error={messageOf(e, 'close_date')}>
          {(props) => <input {...props} {...form.register('close_date')} type="date" />}
        </FormField>
      </div>
      <FormError message={formError} />
      <div className="form-actions">
        <button type="button" className="btn on-page" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn primary" disabled={submitting}>
          {record ? 'Save changes' : 'Add deal'}
        </button>
      </div>
    </form>
  )
}
