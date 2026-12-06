import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { useOrganizations, useSaveRecord } from '../api/queries'
import type { Organization, OrganizationRow } from '../api/types'
import { PageHeader } from '../components/AppShell'
import { ConfirmDelete } from '../components/ConfirmDelete'
import { DataTable, type TableColumn } from '../components/DataTable'
import { Icon } from '../components/Icon'
import { OrganizationForm } from '../components/OrganizationForm'
import { RecordDialog } from '../components/RecordDialog'
import { formatMoney, formatNumber } from '../lib/format'
import { useTableState, type DialogState } from './useTableState'

export function displayWebsite(url: string | null): string {
  return url ? url.replace(/^https?:\/\//, '').replace(/\/$/, '') : ''
}

export function OrganizationsPage() {
  const table = useTableState({ id: 'name', order: 'asc' })
  const query = useOrganizations(table.params)
  const save = useSaveRecord<Organization>('organizations')
  const navigate = useNavigate()
  const [dialog, setDialog] = useState<DialogState<OrganizationRow>>(null)
  const [deleting, setDeleting] = useState<OrganizationRow | null>(null)

  const columns = useMemo<TableColumn<OrganizationRow>[]>(
    () => [
      { id: 'name', header: 'Name', sortable: true, cell: (r) => <strong>{r.name}</strong> },
      { id: 'industry', header: 'Industry', sortable: true, cell: (r) => r.industry },
      {
        id: 'website',
        header: 'Website',
        sortable: true,
        cell: (r) => <span className="muted">{displayWebsite(r.website)}</span>,
      },
      {
        id: 'contacts',
        header: 'Contacts',
        sortable: true,
        numeric: true,
        cell: (r) => <span className="num">{formatNumber(r.contacts)}</span>,
      },
      {
        id: 'open_deals',
        header: 'Open deals',
        sortable: true,
        numeric: true,
        cell: (r) => <span className="num">{formatNumber(r.open_deals)}</span>,
      },
      {
        id: 'open_value',
        header: 'Open value',
        sortable: true,
        numeric: true,
        cell: (r) => <span className="num">{formatMoney(r.open_value)}</span>,
      },
    ],
    [],
  )

  return (
    <>
      <PageHeader
        title="Organizations"
        sub={query.data ? `${formatNumber(query.data.total)} in all` : undefined}
        actions={
          <button type="button" className="btn header-primary" onClick={() => setDialog({ mode: 'add' })}>
            <Icon name="plus" small />
            Add organization
          </button>
        }
      />
      <DataTable<OrganizationRow>
        label="Organizations"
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
        searchLabel="Search organizations"
        loading={query.isPending || query.isPlaceholderData}
        error={query.isError ? query.error : undefined}
        onRetry={() => query.refetch()}
        onOpen={(r) => navigate(`/organizations/${r.id}`)}
        onEdit={(r) => setDialog({ mode: 'edit', record: r })}
        onDelete={setDeleting}
        rowName={(r) => r.name}
        empty="No organizations yet. Add the companies you do business with."
      />
      <RecordDialog
        open={dialog !== null}
        onOpenChange={(open) => !open && setDialog(null)}
        title={dialog?.mode === 'edit' ? `Edit ${dialog.record.name}` : 'Add organization'}
      >
        {dialog && (
          <OrganizationForm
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
          kind="organizations"
          id={deleting.id}
          name={deleting.name}
          open
          onOpenChange={(open) => !open && setDeleting(null)}
        />
      )}
    </>
  )
}
