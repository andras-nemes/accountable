import { useQueryClient } from '@tanstack/react-query'
import { AddedBy } from '../components/AddedBy'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { errorMessage } from '../api/client'
import { keys, moveDealRequest, useDeal, useSaveRecord, useTimeline } from '../api/queries'
import type { Stage } from '../api/types'
import { PageHeader } from '../components/AppShell'
import { LateLabel, StageBadge } from '../components/Badges'
import { ActivityForm } from '../components/ActivityForm'
import { ConfirmDelete } from '../components/ConfirmDelete'
import { DealForm } from '../components/DealForm'
import { Icon } from '../components/Icon'
import { RecordDialog } from '../components/RecordDialog'
import { ErrorState, SkeletonRows } from '../components/States'
import { Timeline } from '../components/Timeline'
import { useToast } from '../components/Toasts'
import { MoveToStageMenu } from '../features/pipeline/MoveToStageMenu'
import { expectedRevenue, formatDate, formatMoney, formatProbability } from '../lib/format'
import { STAGE_LABELS } from '../lib/stages'
import { localToday } from '../lib/today'
import { Breadcrumb, Details, NOT_A_RECORD, RecordError, RecordLoading, useRecordId } from './RecordLayout'

type Open = 'edit' | 'delete' | 'log' | null

export function DealPage() {
  const id = useRecordId()
  const query = useDeal(id)
  const timeline = useTimeline('deals', id)
  const navigate = useNavigate()
  const client = useQueryClient()
  const toast = useToast()
  const [open, setOpen] = useState<Open>(null)
  const saveDeal = useSaveRecord('deals')
  const saveActivity = useSaveRecord('activities')
  const close = () => setOpen(null)

  if (id === null) return <RecordError section="Deals" to="/deals" error={NOT_A_RECORD} onRetry={() => {}} />
  if (query.isPending) return <RecordLoading section="Deals" to="/deals" />
  if (query.isError)
    return <RecordError section="Deals" to="/deals" error={query.error} onRetry={() => query.refetch()} />
  const deal = query.data
  const today = localToday()

  const move = async (stage: Stage) => {
    try {
      await moveDealRequest(deal.id, stage, null, today)
      await client.invalidateQueries({ queryKey: keys.all })
      toast(`Moved to ${STAGE_LABELS[stage]}`)
    } catch (error) {
      toast(errorMessage(error), 'error')
    }
  }

  return (
    <>
      <PageHeader
        before={<Breadcrumb to="/deals" label="Deals" />}
        title={deal.name}
        sub={formatMoney(deal.value)}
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
        <section className="panel" aria-labelledby="details-heading">
          <h2 id="details-heading">Details</h2>
          <Details
            items={[
              [
                'Stage',
                <span key="stage" style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <StageBadge stage={deal.stage} />
                </span>,
              ],
              [
                'Value',
                <span key="v" className="num">
                  {formatMoney(deal.value)}
                </span>,
              ],
              [
                'Probability',
                <span key="p" className="num">
                  {formatProbability(deal.probability)}
                </span>,
              ],
              [
                'Expected',
                <span key="e" className="num">
                  {formatMoney(expectedRevenue(deal.value, deal.probability))}
                </span>,
              ],
              [
                'Close date',
                deal.close_date ? (
                  <span key="c" style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}>
                    <span className="num">{formatDate(deal.close_date)}</span>
                    {deal.late && <LateLabel closeDate={deal.close_date} today={today} long />}
                  </span>
                ) : null,
              ],
              [
                'Organization',
                deal.organization ? (
                  <Link to={`/organizations/${deal.organization.id}`}>{deal.organization.name}</Link>
                ) : null,
              ],
              [
                'Main contact',
                deal.contact ? <Link to={`/contacts/${deal.contact.id}`}>{deal.contact.name}</Link> : null,
              ],
            ]}
          />
          <AddedBy record={deal} />
          <div style={{ marginTop: 18 }}>
            <MoveToStageMenu dealName={deal.name} stage={deal.stage} onMove={move} />
          </div>
        </section>
        <section className="panel" aria-labelledby="timeline-heading">
          <h2 id="timeline-heading">
            Timeline <small>Newest first</small>
          </h2>
          {timeline.isPending ? (
            <SkeletonRows rows={6} label="Loading the timeline" />
          ) : timeline.isError ? (
            <ErrorState error={timeline.error} onRetry={() => timeline.refetch()} />
          ) : (
            <Timeline entries={timeline.data} current={{ kind: 'deal', id: deal.id }} />
          )}
        </section>
      </div>

      <RecordDialog open={open === 'edit'} onOpenChange={(o) => !o && close()} title={`Edit ${deal.name}`}>
        <DealForm
          record={deal}
          onCancel={close}
          onSave={async (payload) => {
            await saveDeal.mutateAsync({ id: deal.id, data: { ...payload } })
            close()
          }}
        />
      </RecordDialog>
      <RecordDialog open={open === 'log'} onOpenChange={(o) => !o && close()} title={`Log activity on ${deal.name}`}>
        <ActivityForm
          deal={{ id: deal.id, name: deal.name }}
          onCancel={close}
          onSave={async (payload) => {
            await saveActivity.mutateAsync({ data: { ...payload } })
            close()
          }}
        />
      </RecordDialog>
      <ConfirmDelete
        kind="deals"
        id={deal.id}
        name={deal.name}
        open={open === 'delete'}
        onOpenChange={(o) => !o && close()}
        onDeleted={() => navigate('/deals')}
      />
    </>
  )
}
