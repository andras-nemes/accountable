import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, beforeEach } from 'vitest'

const numberFormat = Intl.NumberFormat
beforeEach(() => {
  // Component tests use US examples. Explicit locales still reach the native formatter.
  Intl.NumberFormat = new Proxy(numberFormat, {
    construct: (target, [locale, options]) => new target(locale ?? 'en-US', options),
  })
})
afterEach(() => {
  cleanup()
  Intl.NumberFormat = numberFormat
})

// jsdom lacks a few browser APIs that Radix UI and Recharts use. Tests of plain functions run
// in Node with no page at all (`@vitest-environment node`), so these only apply with a page.
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
const hasPage = typeof window !== 'undefined'
globalThis.ResizeObserver ??= ResizeObserverStub as unknown as typeof ResizeObserver
if (hasPage && !Element.prototype.scrollIntoView) Element.prototype.scrollIntoView = () => {}
if (hasPage && !Element.prototype.hasPointerCapture) Element.prototype.hasPointerCapture = () => false
if (hasPage && !Element.prototype.releasePointerCapture) Element.prototype.releasePointerCapture = () => {}
if (hasPage && !window.matchMedia) {
  window.matchMedia = (query: string) =>
    ({
      matches: false,
      media: query,
      onchange: null,
      addListener() {},
      removeListener() {},
      addEventListener() {},
      removeEventListener() {},
      dispatchEvent: () => false,
    }) as MediaQueryList
}
