import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { api } from '@/lib/api'

describe('api client', () => {
  beforeEach(() => {
    global.fetch = vi.fn()
    ;(global as unknown as Record<string, unknown>).getConfig = () => ({
      API_URL: 'http://localhost/api/',
      API_WS_URL: 'ws://localhost/ws',
      ENV: 'test',
      version: 'test',
      sendStats: false,
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('sends JSON request and parses JSON response', async () => {
    const mockResponse = { id: 1, name: 'Test' }
    ;(global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: () => Promise.resolve(mockResponse),
      text: () => Promise.resolve(JSON.stringify(mockResponse)),
    } as unknown as Response)

    const result = await api<{ id: number; name: string }>('GET', 'test')
    expect(result).toEqual(mockResponse)
  })
})
