import { useEffect } from 'react'
import { useSaveRecord } from '../../api/queries'
import type { Stage } from '../../api/types'
import { FormError, FormField } from '../../components/FormField'
import { RecordPicker } from '../../components/RecordPicker'
import { messageOf, useRecordForm } from '../../components/useRecordForm'
import { STAGE_LABELS, USUAL_PROBABILITY } from '../../lib/stages'
import { dealSchema, type DealPayload } from '../../lib/validation'

interface Values {
  name: string
  value: string
  organization_id: string
  contact_id: string
  stage: string
}

/** "Add deal" in a column: a short form at the top of the column. The deal starts at the column's stage. */
export function QuickAddDeal({ stage, onDone }: { stage: Stage; onDone: () => void }) {
  const save = useSaveRecord('deals')
  return (
    <QuickForm
      stage={stage}
      onCancel={onDone}
      onSave={async (payload) => {
        await save.mutateAsync({ data: { ...payload } })
        onDone()
      }}
    />
  )
}

function QuickForm({
  stage,
  onSave,
  onCancel,
}: {
  stage: Stage
  onSave: (p: DealPayload) => Promise<void>
  onCancel: () => void
}) {
  const { form, onSubmit, formError, errors, submitting } = useRecordForm<Values, DealPayload>({
    schema: dealSchema,
    defaultValues: { name: '', value: '', organization_id: '', contact_id: '', stage },
    save: onSave,
  })
  useEffect(() => form.setFocus('name'), [form])
  const e = errors as Record<string, { message?: unknown }>
  return (
    <form className="quick" onSubmit={onSubmit} noValidate aria-label={`New deal in ${STAGE_LABELS[stage]}`}>
      {/* Catches Escape from any field in the form, to cancel it */}
      <div
        role="presentation"
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.stopPropagation()
            onCancel()
          }
        }}
      >
        <p className="qh">
          New deal{' '}
          <span>
            Starts at {STAGE_LABELS[stage]}, {USUAL_PROBABILITY[stage]}%
          </span>
        </p>
        <FormField label="Name" required error={messageOf(e, 'name')}>
          {(props) => <input {...props} {...form.register('name')} />}
        </FormField>
        <FormField label="Value, US dollars" required error={messageOf(e, 'value')}>
          {(props) => (
            <input {...props} {...form.register('value')} inputMode="numeric" className="mono" placeholder="0" />
          )}
        </FormField>
        <FormField label="Organization" error={messageOf(e, 'organization_id')}>
          {(props) => (
            <RecordPicker {...props} {...form.register('organization_id')} kind="organizations" emptyLabel="Choose…" />
          )}
        </FormField>
        <FormField label="Main contact" error={messageOf(e, 'contact_id')}>
          {(props) => <RecordPicker {...props} {...form.register('contact_id')} kind="contacts" emptyLabel="Choose…" />}
        </FormField>
        <FormError message={formError} />
        <div className="btns">
          <button type="submit" className="btn small primary" disabled={submitting}>
            Add
          </button>
          <button type="button" className="btn small on-page" onClick={onCancel}>
            Cancel
          </button>
        </div>
      </div>
    </form>
  )
}
