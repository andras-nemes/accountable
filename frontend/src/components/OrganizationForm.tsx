import type { Organization } from '../api/types'
import { organizationSchema, type OrganizationPayload } from '../lib/validation'
import { FormError, FormField } from './FormField'
import { messageOf, useRecordForm } from './useRecordForm'

interface Values {
  name: string
  website: string
  industry: string
  notes: string
}

export function OrganizationForm({
  record,
  onSave,
  onCancel,
}: {
  record?: Organization
  onSave: (payload: OrganizationPayload) => Promise<unknown>
  onCancel: () => void
}) {
  const { form, onSubmit, formError, errors, submitting } = useRecordForm<Values, OrganizationPayload>({
    schema: organizationSchema,
    defaultValues: {
      name: record?.name ?? '',
      website: record?.website ?? '',
      industry: record?.industry ?? '',
      notes: record?.notes ?? '',
    },
    save: onSave,
  })
  const e = errors as Record<string, { message?: unknown }>
  return (
    <form onSubmit={onSubmit} noValidate aria-label={record ? 'Edit organization' : 'Add organization'}>
      <div className="form-grid">
        <FormField label="Name" required error={messageOf(e, 'name')} wide>
          {(props) => <input {...props} {...form.register('name')} autoComplete="organization" />}
        </FormField>
        <FormField label="Website" error={messageOf(e, 'website')} hint="For example, kestrel-logistics.com">
          {(props) => <input {...props} {...form.register('website')} inputMode="url" />}
        </FormField>
        <FormField label="Industry" error={messageOf(e, 'industry')}>
          {(props) => <input {...props} {...form.register('industry')} />}
        </FormField>
        <FormField label="Notes" error={messageOf(e, 'notes')} wide>
          {(props) => <textarea {...props} {...form.register('notes')} rows={4} />}
        </FormField>
      </div>
      <FormError message={formError} />
      <div className="form-actions">
        <button type="button" className="btn on-page" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn primary" disabled={submitting}>
          {record ? 'Save changes' : 'Add organization'}
        </button>
      </div>
    </form>
  )
}
