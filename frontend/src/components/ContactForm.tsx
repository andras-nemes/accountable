import type { Contact, Ref } from '../api/types'
import { contactSchema, type ContactPayload } from '../lib/validation'
import { FormError, FormField } from './FormField'
import { RecordPicker } from './RecordPicker'
import { idOf, messageOf, useRecordForm } from './useRecordForm'

interface Values {
  name: string
  email: string
  phone: string
  job_title: string
  organization_id: string
  status: string
}

function startingValues(record: Contact | undefined, organization: Ref | null): Values {
  return {
    name: record?.name ?? '',
    email: record?.email ?? '',
    phone: record?.phone ?? '',
    job_title: record?.job_title ?? '',
    organization_id: idOf(organization),
    status: record?.status ?? 'lead',
  }
}

export function ContactForm({
  record,
  organization,
  onSave,
  onCancel,
}: {
  record?: Contact
  /** Fills in the organization when adding from its page. */
  organization?: Ref | null
  onSave: (payload: ContactPayload) => Promise<unknown>
  onCancel: () => void
}) {
  const current = record?.organization ?? organization ?? null
  const { form, onSubmit, formError, errors, submitting } = useRecordForm<Values, ContactPayload>({
    schema: contactSchema,
    defaultValues: startingValues(record, current),
    save: onSave,
  })
  const e = errors as Record<string, { message?: unknown }>
  return (
    <form onSubmit={onSubmit} noValidate aria-label={record ? 'Edit contact' : 'Add contact'}>
      <div className="form-grid">
        <FormField label="Name" required error={messageOf(e, 'name')} wide>
          {(props) => <input {...props} {...form.register('name')} autoComplete="name" />}
        </FormField>
        <FormField label="Email" error={messageOf(e, 'email')}>
          {(props) => <input {...props} {...form.register('email')} type="email" autoComplete="email" />}
        </FormField>
        <FormField label="Phone" error={messageOf(e, 'phone')}>
          {(props) => <input {...props} {...form.register('phone')} type="tel" autoComplete="tel" />}
        </FormField>
        <FormField label="Job title" error={messageOf(e, 'job_title')}>
          {(props) => <input {...props} {...form.register('job_title')} />}
        </FormField>
        <FormField label="Organization" error={messageOf(e, 'organization_id')}>
          {(props) => (
            <RecordPicker {...props} {...form.register('organization_id')} kind="organizations" current={current} />
          )}
        </FormField>
        <FormField label="Status" required error={messageOf(e, 'status')}>
          {(props) => (
            <select {...props} {...form.register('status')}>
              <option value="lead">Lead</option>
              <option value="qualified">Qualified</option>
              <option value="customer">Customer</option>
            </select>
          )}
        </FormField>
      </div>
      <FormError message={formError} />
      <div className="form-actions">
        <button type="button" className="btn on-page" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn primary" disabled={submitting}>
          {record ? 'Save changes' : 'Add contact'}
        </button>
      </div>
    </form>
  )
}
