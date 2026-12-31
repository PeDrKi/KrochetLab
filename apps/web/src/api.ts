import type { z } from 'zod'

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly body: unknown,
  ) {
    super(`API ${status}`)
  }
}

async function request(path: string, init?: RequestInit) {
  const res = await fetch(path, init)
  if (!res.ok) throw new ApiError(res.status, await res.json().catch(() => null))
  return res
}

export async function getJson<T>(path: string, schema: z.ZodType<T>): Promise<T> {
  return schema.parse(await (await request(path)).json())
}

export async function sendJson<T>(method: 'POST' | 'PUT', path: string, body: unknown, schema: z.ZodType<T>): Promise<T> {
  const headers = { 'content-type': 'application/json' }
  return schema.parse(await (await request(path, { method, headers, body: JSON.stringify(body) })).json())
}

export const remove = (path: string) => request(path, { method: 'DELETE' })
