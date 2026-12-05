import { useState } from 'react'
import { useDashboard, useSaveRecord } from '../api/queries'
import { ActivityForm } from '../components/ActivityForm'
import { PageHeader, TodayLabel } from '../components/AppShell'
import { DealForm } from '../components/DealForm'
import { GlobalSearch } from '../components/GlobalSearch'
import { Icon } from '../components/Icon'
import { RecordDialog } from '../components/RecordDialog'
import { ErrorState, Skeleton } from '../components/States'
import { FollowUps } from '../features/dashboard/FollowUps'
import { Funnel } from '../features/dashboard/Funnel'
import { HeadlineFigures } from '../features/dashboard/HeadlineFigures'
import { RecentActivity } from '../features/dashboard/RecentActivity'
import { RevenueChart } from '../features/dashboard/RevenueChart'
import { StageBreakdown } from '../features/dashboard/StageBreakdown'
import { WonChart } from '../features/dashboard/WonChart'

function DashboardSkeleton() {
  return (
    <div role="status" aria-label="Loading the dashboard">
      <Skeleton height={250} style={{ borderRadius: 18 }} />
      <div className="grid" style={{ marginTop: 16 }}>
        <Skeleton height={340} style={{ borderRadius: 14, gridColumn: 'span 7' }} />
        <Skeleton height={340} style={{ borderRadius: 14, gridColumn: 'span 5' }} />
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} height={260} style={{ borderRadius: 14, gridColumn: 'span 4' }} />
        ))}
      </div>
    </div>
  )
}

export function DashboardPage() {
  const query = useDashboard()
  const [open, setOpen] = useState<'log' | 'deal' | null>(null)
  const saveActivity = useSaveRecord('activities')
  const saveDeal = useSaveRecord('deals')
  const data = query.data
  const close = () => setOpen(null)

  return (
    <>
      <PageHeader
        title="Dashboard"
        sub={<TodayLabel />}
        actions={
          <>
            <GlobalSearch />
            <button type="button" className="btn" onClick={() => setOpen('log')}>
              <Icon name="note" small />
              Log activity
            </button>
            <button type="button" className="btn header-primary" onClick={() => setOpen('deal')}>
              <Icon name="plus" small />
              Add deal
            </button>
          </>
        }
      />
      {query.isError ? (
        <ErrorState error={query.error} onRetry={() => query.refetch()} />
      ) : !data ? (
        <DashboardSkeleton />
      ) : (
        <>
          <section className="hero" aria-label="Open pipeline">
            <HeadlineFigures headline={data.headline} />
            <StageBreakdown stages={data.stages} />
          </section>
          <div className="grid" style={{ marginTop: 16 }}>
            <RevenueChart months={data.months} revenue={data.revenue} />
            <WonChart months={data.months} won={data.deals_won} />
            <Funnel funnel={data.funnel} />
            <FollowUps items={data.follow_ups} headline={data.headline} />
            <RecentActivity entries={data.recent} />
          </div>
        </>
      )}
      <RecordDialog open={open === 'log'} onOpenChange={(o) => !o && close()} title="Log activity">
        <ActivityForm
          onCancel={close}
          onSave={async (payload) => {
            await saveActivity.mutateAsync({ data: { ...payload } })
            close()
          }}
        />
      </RecordDialog>
      <RecordDialog open={open === 'deal'} onOpenChange={(o) => !o && close()} title="Add deal">
        <DealForm
          onCancel={close}
          onSave={async (payload) => {
            await saveDeal.mutateAsync({ data: { ...payload } })
            close()
          }}
        />
      </RecordDialog>
    </>
  )
}
