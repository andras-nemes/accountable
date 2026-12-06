import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { useDeals, useSaveRecord } from '../api/queries'
import type { Deal } from '../api/types'
import { PageHeader } from '../components/AppShell'
import { LateLabel, StageBadge } from '../components/Badges'
import { ConfirmDelete } from '../components/ConfirmDelete'
import { DataTable, type TableColumn } from '../components/DataTable'
import { DealForm } from '../components/DealForm'
import { Icon } from '../components/Icon'
import { RecordDialog } from '../components/RecordDialog'
import { formatDate, formatMoney, formatNumber, formatProbability } from '../lib/format'
import { useTableState, type DialogState } from './useTableState'

export function DealsPage() {
  const table = useTableState({ id: 'close_date', order: 'asc' })
  const query = useDeals(table.params)
  const save = useSaveRecord<Deal>('deals')
  const navigate = useNavigate()
  const [dialog, setDialog] = useState<DialogState<Deal>>(null)
  const [deleting, setDeleting] = useState<Deal | null>(null)

  const columns = useMemo<TableColumn<Deal>[]>(
    () => [
      { id: 'name', header: 'Name', sortable: true, cell: (r) => <strong>{r.name}</strong> },
      { id: 'organization', header: 'Organization', sortable: true, cell: (r) => r.organization?.name },
      { id: 'contact', header: 'Main contact', sortable: true, cell: (r) => r.contact?.name },
      { id: 'stage', header: 'Stage', sortable: true, cell: (r) => <StageBadge stage={r.stage} /> },
      {
        id: 'value',
        header: 'Value',
        sortable: true,
        numeric: true,
        cell: (r) => <span className="num">{formatMoney(r.value)}</span>,
      },
      {
        id: 'probability',
        header: 'Probability',
        sortable: true,
        numeric: true,
        cell: (r) => <span className="num">{formatProbability(r.probability)}</span>,
      },
      {
        id: 'close_date',
        header: 'Close date',
        sortable: true,
        cell: (r) => (
          <span style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}>
            <span className="num">{formatDate(r.close_date)}</span>
            {r.late && <LateLabel />}
          </span>
        ),
      },
    ],
    [],
  )

  return (
    <>
      <PageHeader
        title="Deals"
        sub={query.data ? `${formatNumber(query.data.total)} in all` : undefined}
        actions={
          <button type="button" className="btn header-primary" onClick={() => setDialog({ mode: 'add' })}>
            <Icon name="plus" small />
            Add deal
          </button>
        }
      />
      <DataTable<Deal>
        label="Deals"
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
        searchLabel="Search deals"
        loading={query.isPending || query.isPlaceholderData}
        error={query.isError ? query.error : undefined}
        onRetry={() => query.refetch()}
        onOpen={(r) => navigate(`/deals/${r.id}`)}
        onEdit={(r) => setDialog({ mode: 'edit', record: r })}
        onDelete={setDeleting}
        rowName={(r) => r.name}
        empty="No deals yet. Add a deal to start your pipeline."
      />
      <RecordDialog
        open={dialog !== null}
        onOpenChange={(open) => !open && setDialog(null)}
        title={dialog?.mode === 'edit' ? `Edit ${dialog.record.name}` : 'Add deal'}
      >
        {dialog && (
          <DealForm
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
          kind="deals"
          id={deleting.id}
          name={deleting.name}
          open
          onOpenChange={(open) => !open && setDeleting(null)}
        />
      )}
    </>
  )
}
