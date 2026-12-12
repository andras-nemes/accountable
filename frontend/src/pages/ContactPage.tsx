import { useState } from 'react'
import { AddedBy } from '../components/AddedBy'
import { Link, useNavigate } from 'react-router'
import { useContact, useSaveRecord, useTimeline } from '../api/queries'
import { PageHeader } from '../components/AppShell'
import { StatusBadge } from '../components/Badges'
import { ActivityForm } from '../components/ActivityForm'
import { ConfirmDelete } from '../components/ConfirmDelete'
import { ContactForm } from '../components/ContactForm'
import { Icon } from '../components/Icon'
import { RecordDialog } from '../components/RecordDialog'
import { EmptyState, ErrorState, SkeletonRows } from '../components/States'
import { Timeline } from '../components/Timeline'
import { DealList } from './DealList'
import { Breadcrumb, Details, NOT_A_RECORD, RecordError, RecordLoading, useRecordId } from './RecordLayout'

type Open = 'edit' | 'delete' | 'log' | null

export function ContactPage() {
  const id = useRecordId()
  const query = useContact(id)
  const timeline = useTimeline('contacts', id)
  const navigate = useNavigate()
  const [open, setOpen] = useState<Open>(null)
  const saveContact = useSaveRecord('contacts')
  const saveActivity = useSaveRecord('activities')
  const close = () => setOpen(null)

  if (id === null) return <RecordError section="Contacts" to="/contacts" error={NOT_A_RECORD} onRetry={() => {}} />
  if (query.isPending) return <RecordLoading section="Contacts" to="/contacts" />
  if (query.isError)
    return <RecordError section="Contacts" to="/contacts" error={query.error} onRetry={() => query.refetch()} />
  const contact = query.data

  return (
    <>
      <PageHeader
        before={<Breadcrumb to="/contacts" label="Contacts" />}
        title={contact.name}
        sub={contact.job_title ?? undefined}
        actions={
          <>
            <button type="button" className="btn" onClick={() => setOpen('log')}>
              <Icon name="note" small />
              Log activity
            </button>
            <button type="button" className="btn" onClick={() => setOpen('edit')}>
              <Icon name="edit" small />
              Edit
            </button>
            <button type="button" className="btn" onClick={() => setOpen('delete')}>
              <Icon name="trash" small />
              Delete
            </button>
          </>
        }
      />
      <div className="record-grid">
        <div className="side-stack">
          <section className="panel" aria-labelledby="details-heading">
            <h2 id="details-heading">Details</h2>
            <Details
              items={[
                ['Status', <StatusBadge key="s" status={contact.status} />],
                [
                  'Organization',
                  contact.organization ? (
                    <Link to={`/organizations/${contact.organization.id}`}>{contact.organization.name}</Link>
                  ) : null,
                ],
                ['Job title', contact.job_title],
                ['Email', contact.email ? <a href={`mailto:${contact.email}`}>{contact.email}</a> : null],
                ['Phone', contact.phone ? <a href={`tel:${contact.phone}`}>{contact.phone}</a> : null],
              ]}
            />
            <AddedBy record={contact} />
          </section>
          <section className="panel" aria-labelledby="deals-heading">
            <h2 id="deals-heading">
              Deals <small>{contact.deals.length}</small>
            </h2>
            {contact.deals.length === 0 ? (
              <EmptyState>Not the main contact on any deal yet.</EmptyState>
            ) : (
              <DealList deals={contact.deals} />
            )}
          </section>
        </div>
        <section className="panel" aria-labelledby="timeline-heading">
          <h2 id="timeline-heading">
            Timeline <small>Newest first</small>
          </h2>
          {timeline.isPending ? (
            <SkeletonRows rows={6} label="Loading the timeline" />
          ) : timeline.isError ? (
            <ErrorState error={timeline.error} onRetry={() => timeline.refetch()} />
          ) : (
            <Timeline entries={timeline.data} current={{ kind: 'contact', id: contact.id }} />
          )}
        </section>
      </div>

      <RecordDialog open={open === 'edit'} onOpenChange={(o) => !o && close()} title={`Edit ${contact.name}`}>
        <ContactForm
          record={contact}
          onCancel={close}
          onSave={async (payload) => {
            await saveContact.mutateAsync({ id: contact.id, data: { ...payload } })
            close()
          }}
        />
      </RecordDialog>
      <RecordDialog
        open={open === 'log'}
        onOpenChange={(o) => !o && close()}
        title={`Log activity with ${contact.name}`}
      >
        <ActivityForm
          contact={{ id: contact.id, name: contact.name }}
          onCancel={close}
          onSave={async (payload) => {
            await saveActivity.mutateAsync({ data: { ...payload } })
            close()
          }}
        />
      </RecordDialog>
      <ConfirmDelete
        kind="contacts"
        id={contact.id}
        name={contact.name}
        open={open === 'delete'}
        onOpenChange={(o) => !o && close()}
        onDeleted={() => navigate('/contacts')}
      />
    </>
  )
}
