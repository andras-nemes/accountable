import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm, type DefaultValues, type FieldValues, type Path, type Resolver } from 'react-hook-form'
import type { z } from 'zod'
import { ApiError, errorMessage } from '../api/client'

/**
 * A form checked in the browser with the same rules as the backend. When the backend still
 * finds a problem, its message shows under the field, the first one gets the focus, and
 * the form stays open with what was typed.
 */
export function useRecordForm<TValues extends FieldValues, TPayload>({
  schema,
  defaultValues,
  save,
}: {
  schema: z.ZodType
  defaultValues: DefaultValues<TValues>
  save: (payload: TPayload) => Promise<unknown>
}) {
  const form = useForm<TValues, unknown, TPayload>({
    resolver: zodResolver(schema as never) as unknown as Resolver<TValues, unknown, TPayload>,
    defaultValues,
    mode: 'onSubmit',
    reValidateMode: 'onChange',
    shouldFocusError: true,
  })
  const [formError, setFormError] = useState<string | null>(null)

  const onSubmit = form.handleSubmit(async (payload) => {
    setFormError(null)
    try {
      await save(payload)
    } catch (error) {
      const fields = error instanceof ApiError ? error.fields : {}
      const known = Object.keys(fields).filter((name) => name in (defaultValues as object))
      if (known.length) {
        known.forEach((name, i) =>
          form.setError(name as Path<TValues>, { type: 'server', message: fields[name] }, { shouldFocus: i === 0 }),
        )
      } else {
        setFormError(errorMessage(error))
      }
    }
  })

  return { form, onSubmit, formError, errors: form.formState.errors, submitting: form.formState.isSubmitting }
}

/** The message for a field, if it has one. */
export function messageOf(errors: Record<string, { message?: unknown } | undefined>, name: string): string | undefined {
  const message = errors[name]?.message
  return typeof message === 'string' ? message : undefined
}

/** A linked record's id as a picker's value, or empty for none. */
export function idOf(ref: { id: number } | null): string {
  return ref ? String(ref.id) : ''
}
