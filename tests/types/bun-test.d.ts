declare module 'bun:test' {
  export type TestFn = () => void | Promise<void>

  export interface Matchers<T = unknown> {
    not: Matchers<T>
    toBe(expected: unknown): void
    toEqual(expected: unknown): void
    toBeCloseTo(expected: number, numDigits?: number): void
    toBeGreaterThan(expected: number): void
    toBeGreaterThanOrEqual(expected: number): void
    toBeLessThan(expected: number): void
    toBeLessThanOrEqual(expected: number): void
    toBeNull(): void
    toBeUndefined(): void
    toBeTruthy(): void
    toBeFalsy(): void
    toThrow(expected?: unknown): void
  }

  export function describe(name: string, fn: TestFn): void
  export function test(name: string, fn: TestFn): void
  export function beforeEach(fn: TestFn): void
  export function afterEach(fn: TestFn): void
  export function expect<T = unknown>(value: T): Matchers<T>
}
