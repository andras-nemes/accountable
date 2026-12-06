import type { Activity, Ref } from '../api/types'
import { activitySchema, type ActivityPayload } from '../lib/validation'
import { FormError, FormField } from './FormField'
import { RecordPicker } from './RecordPicker'
import { idOf, messageOf, useRecordForm } from './useRecordForm'

interface Values {
  type: string
  description: string
  occurred_at: string
  contact_id: string
  deal_id: string
  follow_up_date: string
  done: boolean
}

/** The local date and time for a datetime-local field. */
function localDateTime(iso?: string): string {
  const date = iso ? new Date(iso) : new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

interface Links {
  contact: Ref | null
  deal: Ref | null
}

function linksOf(record?: Activity, contact?: Ref | null, deal?: Ref | null): Links {
  if (record) return { contact: record.contact, deal: record.deal }
  return { contact: contact ?? null, deal: deal ?? null }
}

function startingValues(record: Activity | undefined, links: Links): Values {
  return {
    type: record?.type ?? 'call',
    description: record?.description ?? '',
    occurred_at: localDateTime(record?.occurred_at),
    contact_id: idOf(links.contact),
    deal_id: idOf(links.deal),
    follow_up_date: record?.follow_up_date ?? '',
    done: record?.done ?? false,
  }
}

/**
 * Log or edit a note, call or email. From a record's page it's linked to that record; from
 * the dashboard it asks for the contact or deal too.
 */
export function ActivityForm({
  record,
  contact,
  deal,
  onSave,
  onCancel,
}: {
  record?: Activity
  /** The record the form was opened from. When given, the link isn't asked for. */
  contact?: Ref | null
  deal?: Ref | null
  onSave: (payload: ActivityPayload) => Promise<unknown>
  onCancel: () => void
}) {
  const fixed = Boolean(record || contact || deal)
  const links = linksOf(record, contact, deal)
  const { form, onSubmit, formError, errors, submitting } = useRecordForm<Values, ActivityPayload>({
    schema: activitySchema,
    defaultValues: startingValues(record, links),
    save: onSave,
  })
  const e = errors as Record<string, { message?: unknown }>
  const hasFollowUp = Boolean(form.watch('follow_up_date'))
  const linkedTo = [links.contact?.name, links.deal?.name].filter(Boolean).join(' · ')
  return (
    <form onSubmit={onSubmit} noValidate aria-label={record ? 'Edit activity' : 'Log activity'}>
      <div className="form-grid">
        <FormField label="Type" required error={messageOf(e, 'type')}>
          {(props) => (
            <select {...props} {...form.register('type')}>
              <option value="call">Call</option>
              <option value="email">Email</option>
              <option value="note">Note</option>
            </select>
          )}
        </FormField>
        <FormField label="When it happened" required error={messageOf(e, 'occurred_at')}>
          {(props) => <input {...props} {...form.register('occurred_at')} type="datetime-local" />}
        </FormField>
        <FormField label="Description" required error={messageOf(e, 'description')} wide>
          {(props) => <textarea {...props} {...form.register('description')} rows={3} />}
        </FormField>
        {fixed ? (
          <p className="wide muted" style={{ fontSize: 13 }}>
            On {linkedTo}
          </p>
        ) : (
          <>
            <FormField
              label="Contact"
              required
              error={messageOf(e, 'contact_id')}
              hint="Choose a contact, a deal or both"
            >
              {(props) => <RecordPicker {...props} {...form.register('contact_id')} kind="contacts" />}
            </FormField>
            <FormField label="Deal" error={messageOf(e, 'deal_id')}>
              {(props) => <RecordPicker {...props} {...form.register('deal_id')} kind="deals" />}
            </FormField>
          </>
        )}
        <FormField
          label="Follow-up date"
          error={messageOf(e, 'follow_up_date')}
          hint="Optional. Shows on the dashboard until it's done"
        >
          {(props) => <input {...props} {...form.register('follow_up_date')} type="date" />}
        </FormField>
        {record && hasFollowUp && (
          <div className="field" style={{ justifyContent: 'center' }}>
            <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontWeight: 500 }}>
              <input type="checkbox" {...form.register('done')} /> Follow-up done
            </label>
          </div>
        )}
      </div>
      <FormError message={formError} />
      <div className="form-actions">
        <button type="button" className="btn on-page" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn primary" disabled={submitting}>
          {record ? 'Save changes' : 'Log activity'}
        </button>
      </div>
    </form>
  )
}
