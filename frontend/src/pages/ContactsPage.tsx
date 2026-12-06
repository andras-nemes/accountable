import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { useContacts, useSaveRecord } from '../api/queries'
import type { Contact, ContactStatus } from '../api/types'
import { PageHeader } from '../components/AppShell'
import { StatusBadge } from '../components/Badges'
import { ConfirmDelete } from '../components/ConfirmDelete'
import { ContactForm } from '../components/ContactForm'
import { DataTable, type TableColumn } from '../components/DataTable'
import { Icon } from '../components/Icon'
import { RecordDialog } from '../components/RecordDialog'
import { formatNumber } from '../lib/format'
import { useTableState, type DialogState } from './useTableState'

const FILTERS: { value: ContactStatus | ''; label: string }[] = [
  { value: '', label: 'All' },
  { value: 'lead', label: 'Lead' },
  { value: 'qualified', label: 'Qualified' },
  { value: 'customer', label: 'Customer' },
]

/** The header's count: "40 in all", "1 lead", "12 leads", "5 qualified", "1 customer". */
export function countLabel(total: number, status: ContactStatus | ''): string {
  const words: Record<ContactStatus | '', [string, string]> = {
    '': ['in all', 'in all'],
    lead: ['lead', 'leads'],
    qualified: ['qualified', 'qualified'],
    customer: ['customer', 'customers'],
  }
  return `${formatNumber(total)} ${words[status][total === 1 ? 0 : 1]}`
}

export function ContactsPage() {
  const table = useTableState({ id: 'name', order: 'asc' })
  const [status, setStatus] = useState<ContactStatus | ''>('')
  const query = useContacts({ ...table.params, status: status || undefined })
  const save = useSaveRecord<Contact>('contacts')
  const navigate = useNavigate()
  const [dialog, setDialog] = useState<DialogState<Contact>>(null)
  const [deleting, setDeleting] = useState<Contact | null>(null)

  const columns = useMemo<TableColumn<Contact>[]>(
    () => [
      { id: 'name', header: 'Name', sortable: true, cell: (r) => <strong>{r.name}</strong> },
      { id: 'organization', header: 'Organization', sortable: true, cell: (r) => r.organization?.name },
      { id: 'job_title', header: 'Job title', sortable: true, cell: (r) => r.job_title },
      { id: 'email', header: 'Email', sortable: true, cell: (r) => <span className="muted">{r.email}</span> },
      { id: 'phone', header: 'Phone', sortable: true, cell: (r) => <span className="num muted">{r.phone}</span> },
      { id: 'status', header: 'Status', sortable: true, cell: (r) => <StatusBadge status={r.status} /> },
    ],
    [],
  )

  const filter = (
    <div className="segmented" role="group" aria-label="Filter by status">
      {FILTERS.map((f) => (
        <button
          key={f.value}
          type="button"
          aria-pressed={status === f.value}
          onClick={() => {
            setStatus(f.value)
            table.onPage(1)
          }}
        >
          {f.label}
        </button>
      ))}
    </div>
  )

  return (
    <>
      <PageHeader
        title="Contacts"
        sub={query.data ? countLabel(query.data.total, status) : undefined}
        actions={
          <button type="button" className="btn header-primary" onClick={() => setDialog({ mode: 'add' })}>
            <Icon name="plus" small />
            Add contact
          </button>
        }
      />
      <DataTable<Contact>
        label="Contacts"
        columns={columns}
        rows={query.data?.items ?? []}
        total={query.data?.total ?? 0}
        page={table.page}
        pageSize={25}
        onPage={table.onPage}
        sort={table.sort}
        onSort={table.onSort}
        search={table.q}
        onSearch={table.onSearch}
        searchLabel="Search contacts"
        toolbar={filter}
        loading={query.isPending || query.isPlaceholderData}
        error={query.isError ? query.error : undefined}
        onRetry={() => query.refetch()}
        onOpen={(r) => navigate(`/contacts/${r.id}`)}
        onEdit={(r) => setDialog({ mode: 'edit', record: r })}
        onDelete={setDeleting}
        rowName={(r) => r.name}
        empty={
          status
            ? 'No contacts with this status.'
            : 'No contacts yet. Add the people you deal with, starting with your leads.'
        }
      />
      <RecordDialog
        open={dialog !== null}
        onOpenChange={(open) => !open && setDialog(null)}
        title={dialog?.mode === 'edit' ? `Edit ${dialog.record.name}` : 'Add contact'}
      >
        {dialog && (
          <ContactForm
            record={dialog.mode === 'edit' ? dialog.record : undefined}
            onCancel={() => setDialog(null)}
            onSave={async (payload) => {
              await save.mutateAsync({
                id: dialog.mode === 'edit' ? dialog.record.id : undefined,
                data: { ...payload },
              })
              setDialog(null)
            }}
          />
        )}
      </RecordDialog>
      {deleting && (
        <ConfirmDelete
          kind="contacts"
          id={deleting.id}
          name={deleting.name}
          open
          onOpenChange={(open) => !open && setDeleting(null)}
        />
      )}
    </>
  )
}
