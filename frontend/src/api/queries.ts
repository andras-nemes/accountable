/** TanStack Query hooks for each resource. After any save, every view refetches what it shows,
 * so tables, record pages, the pipeline and the dashboard never show stale figures. */

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { localToday } from '../lib/today'
import { api } from './client'
import type {
  Activity,
  Contact,
  ContactDetail,
  Dashboard,
  Deal,
  DeleteImpact,
  DeleteKind,
  ListParams,
  Organization,
  OrganizationDetail,
  OrganizationRow,
  Page,
  Pipeline,
  Ref,
  Stage,
  TimelineEntry,
} from './types'

export const keys = {
  all: ['accountable'] as const,
  list: (kind: string, params: object) => ['accountable', kind, 'list', params] as const,
  one: (kind: string, id: number) => ['accountable', kind, id] as const,
  timeline: (kind: string, id: number) => ['accountable', kind, id, 'timeline'] as const,
  impact: (kind: string, id: number) => ['accountable', kind, id, 'delete-impact'] as const,
  options: (kind: string) => ['accountable', 'options', kind] as const,
  pipeline: ['accountable', 'pipeline'] as const,
  dashboard: ['accountable', 'dashboard'] as const,
}

// ---------- Lists ----------

export function useOrganizations(params: ListParams) {
  return useQuery({
    queryKey: keys.list('organizations', params),
    queryFn: ({ signal }) => api<Page<OrganizationRow>>('/organizations', { query: { ...params }, signal }),
    placeholderData: keepPreviousData,
  })
}

export function useContacts(params: ListParams & { status?: string }) {
  return useQuery({
    queryKey: keys.list('contacts', params),
    queryFn: ({ signal }) => api<Page<Contact>>('/contacts', { query: { ...params }, signal }),
    placeholderData: keepPreviousData,
  })
}

export function useDeals(params: ListParams) {
  return useQuery({
    queryKey: keys.list('deals', params),
    queryFn: ({ signal }) => api<Page<Deal>>('/deals', { query: { ...params, today: localToday() }, signal }),
    placeholderData: keepPreviousData,
  })
}

export function useOptions(kind: 'organizations' | 'contacts' | 'deals', enabled = true) {
  return useQuery({
    queryKey: keys.options(kind),
    queryFn: ({ signal }) => api<Ref[]>(`/options/${kind}`, { signal }),
    enabled,
    staleTime: 30_000,
  })
}

// ---------- Records ----------

/** One record. `id` is null when the address isn't a record id, and then nothing is asked for. */
export function useOrganization(id: number | null) {
  return useQuery({
    queryKey: keys.one('organizations', id ?? 0),
    queryFn: ({ signal }) =>
      api<OrganizationDetail>(`/organizations/${id}`, { query: { today: localToday() }, signal }),
    enabled: id !== null,
  })
}

/** One record. `id` is null when the address isn't a record id, and then nothing is asked for. */
export function useContact(id: number | null) {
  return useQuery({
    queryKey: keys.one('contacts', id ?? 0),
    queryFn: ({ signal }) => api<ContactDetail>(`/contacts/${id}`, { query: { today: localToday() }, signal }),
    enabled: id !== null,
  })
}

/** One record. `id` is null when the address isn't a record id, and then nothing is asked for. */
export function useDeal(id: number | null) {
  return useQuery({
    queryKey: keys.one('deals', id ?? 0),
    queryFn: ({ signal }) => api<Deal>(`/deals/${id}`, { query: { today: localToday() }, signal }),
    enabled: id !== null,
  })
}

export function useTimeline(kind: 'contacts' | 'deals', id: number | null) {
  return useQuery({
    queryKey: keys.timeline(kind, id ?? 0),
    queryFn: ({ signal }) => api<TimelineEntry[]>(`/${kind}/${id}/timeline`, { signal }),
    enabled: id !== null,
  })
}

export function useDeleteImpact(kind: DeleteKind, id: number, enabled: boolean) {
  return useQuery({
    queryKey: keys.impact(kind, id),
    queryFn: ({ signal }) => api<DeleteImpact>(`/${kind}/${id}/delete-impact`, { signal }),
    enabled: enabled && kind !== 'activities',
    staleTime: 0,
    gcTime: 0,
  })
}

export function usePipeline() {
  return useQuery({
    queryKey: keys.pipeline,
    queryFn: ({ signal }) => api<Pipeline>('/pipeline', { query: { today: localToday() }, signal }),
  })
}

export function useDashboard() {
  return useQuery({
    queryKey: keys.dashboard,
    queryFn: ({ signal }) => api<Dashboard>('/dashboard', { query: { today: localToday() }, signal }),
  })
}

// ---------- Saving ----------

/** A save that refreshes everything on screen when it succeeds. */
function useSave<TVars, TResult>(fn: (vars: TVars) => Promise<TResult>) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: () => client.invalidateQueries({ queryKey: keys.all }),
  })
}

type Payload = Record<string, unknown>

export function useSaveRecord<T = unknown>(kind: 'organizations' | 'contacts' | 'deals' | 'activities') {
  return useSave(({ id, data }: { id?: number; data: Payload }) =>
    api<T>(id ? `/${kind}/${id}` : `/${kind}`, {
      method: id ? 'PATCH' : 'POST',
      body: data,
      query: kind === 'deals' ? { today: localToday() } : undefined,
    }),
  )
}

export function useDeleteRecord(kind: DeleteKind) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => api<void>(`/${kind}/${id}`, { method: 'DELETE' }),
    // Refresh everything except the deleted record's own page, which is about to close.
    onSuccess: (_data, id) =>
      client.invalidateQueries({
        queryKey: keys.all,
        predicate: (query) => !(query.queryKey[1] === kind && query.queryKey[2] === id),
      }),
  })
}

export function useMarkDone() {
  return useSave(({ id, done }: { id: number; done: boolean }) =>
    api<Activity>(`/activities/${id}`, { method: 'PATCH', body: { done } }),
  )
}

export function moveDealRequest(id: number, stage: Stage, afterId: number | null, today: string) {
  return api<Deal>(`/deals/${id}/move`, { method: 'POST', body: { stage, after_id: afterId }, query: { today } })
}

export type { Organization }
