import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useOrganization, useSaveRecord } from '../api/queries'
import { PageHeader } from '../components/AppShell'
import { StatusBadge } from '../components/Badges'
import { ConfirmDelete } from '../components/ConfirmDelete'
import { ContactForm } from '../components/ContactForm'
import { DealForm } from '../components/DealForm'
import { Icon } from '../components/Icon'
import { OrganizationForm } from '../components/OrganizationForm'
import { RecordDialog } from '../components/RecordDialog'
import { EmptyState } from '../components/States'
import { formatDate } from '../lib/format'
import { localToday } from '../lib/today'
import { DealList } from './DealList'
import { displayWebsite } from './OrganizationsPage'
import { Breadcrumb, Details, NOT_A_RECORD, RecordError, RecordLoading, useRecordId } from './RecordLayout'

type Open = 'edit' | 'delete' | 'contact' | 'deal' | null

export function OrganizationPage() {
  const id = useRecordId()
  const query = useOrganization(id)
  const navigate = useNavigate()
  const [open, setOpen] = useState<Open>(null)
  const saveOrg = useSaveRecord('organizations')
  const saveContact = useSaveRecord('contacts')
  const saveDeal = useSaveRecord('deals')
  const close = () => setOpen(null)

  if (id === null)
    return <RecordError section="Organizations" to="/organizations" error={NOT_A_RECORD} onRetry={() => {}} />
  if (query.isPending) return <RecordLoading section="Organizations" to="/organizations" />
  if (query.isError)
    return (
      <RecordError section="Organizations" to="/organizations" error={query.error} onRetry={() => query.refetch()} />
    )
  const org = query.data
  const ref = { id: org.id, name: org.name }

  return (
    <>
      <PageHeader
        before={<Breadcrumb to="/organizations" label="Organizations" />}
        title={org.name}
        sub={org.industry ?? undefined}
        actions={
          <>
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
        <section className="panel" aria-labelledby="details-heading">
          <h2 id="details-heading">Details</h2>
          <Details
            items={[
              [
                'Website',
                org.website ? (
                  <a href={org.website} target="_blank" rel="noreferrer">
                    {displayWebsite(org.website)}
                  </a>
                ) : null,
              ],
              ['Industry', org.industry],
              ['Notes', org.notes ? <span style={{ whiteSpace: 'pre-wrap' }}>{org.notes}</span> : null],
              ['Added', formatDate(localToday(new Date(org.created_at)))], // the local date, not UTC's
            ]}
          />
        </section>
        <div className="side-stack">
          <section className="panel" aria-labelledby="contacts-heading">
            <h2 id="contacts-heading">
              Contacts <small>{org.contacts.length}</small>
              <button
                type="button"
                className="btn small on-page"
                onClick={() => setOpen('contact')}
                style={{ marginLeft: 'auto' }}
              >
                <Icon name="plus" small />
                Add contact
              </button>
            </h2>
            {org.contacts.length === 0 ? (
              <EmptyState>No contacts yet. Add the people you deal with here.</EmptyState>
            ) : (
              <ul className="link-list">
                {org.contacts.map((c) => (
                  <li key={c.id}>
                    <div>
                      <Link to={`/contacts/${c.id}`}>{c.name}</Link>
                      <div className="s">{[c.job_title, c.email].filter(Boolean).join(' · ')}</div>
                    </div>
                    <StatusBadge status={c.status} />
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="panel" aria-labelledby="deals-heading">
            <h2 id="deals-heading">
              Deals <small>{org.deals.length}</small>
              <button
                type="button"
                className="btn small on-page"
                onClick={() => setOpen('deal')}
                style={{ marginLeft: 'auto' }}
              >
                <Icon name="plus" small />
                Add deal
              </button>
            </h2>
            {org.deals.length === 0 ? (
              <EmptyState>No deals yet. Add one to put it on the pipeline.</EmptyState>
            ) : (
              <DealList deals={org.deals} />
            )}
          </section>
        </div>
      </div>

      <RecordDialog open={open === 'edit'} onOpenChange={(o) => !o && close()} title={`Edit ${org.name}`}>
        <OrganizationForm
          record={org}
          onCancel={close}
          onSave={async (payload) => {
            await saveOrg.mutateAsync({ id: org.id, data: { ...payload } })
            close()
          }}
        />
      </RecordDialog>
      <RecordDialog
        open={open === 'contact'}
        onOpenChange={(o) => !o && close()}
        title={`Add a contact at ${org.name}`}
      >
        <ContactForm
          organization={ref}
          onCancel={close}
          onSave={async (payload) => {
            await saveContact.mutateAsync({ data: { ...payload } })
            close()
          }}
        />
      </RecordDialog>
      <RecordDialog open={open === 'deal'} onOpenChange={(o) => !o && close()} title={`Add a deal with ${org.name}`}>
        <DealForm
          organization={ref}
          onCancel={close}
          onSave={async (payload) => {
            await saveDeal.mutateAsync({ data: { ...payload } })
            close()
          }}
        />
      </RecordDialog>
      <ConfirmDelete
        kind="organizations"
        id={org.id}
        name={org.name}
        open={open === 'delete'}
        onOpenChange={(o) => !o && close()}
        onDeleted={() => navigate('/organizations')}
      />
    </>
  )
}
