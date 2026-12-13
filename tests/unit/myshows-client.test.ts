import { afterEach, describe, expect, it, vi } from 'vite-plus/test'
import { MyShowsClient, MYSHOWS_ENDPOINTS } from '../../src/scrobblers/myshows.js'
import type { ScrobbleRequest } from '../../src/scrobblers/scrobble-dto.js'

const payload: ScrobbleRequest = { progress: 97, movie: { title: 'Dune', ids: {} } }

function client(): MyShowsClient {
  return new MyShowsClient('token', 'https://myshows.test/scrobble')
}

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('MyShowsClient.sendScrobble retries', () => {
  it('does not retry a 4xx: the same request would fail the same way', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        new Response('{"error":"movie: at least one id or title required"}', { status: 400 }),
      )
    vi.stubGlobal('fetch', fetchMock)

    const result = await client().sendScrobble(MYSHOWS_ENDPOINTS.SCROBBLE_STOP, payload)

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(result.success).toBe(false)
    expect(result.error).toContain('400')
  })

  it('retries a 5xx and returns the response once the server recovers', async () => {
    vi.useFakeTimers()
    const body = { id: 1, action: 'scrobble', match: 'exact', objectType: 'movie', objectId: 70500 }
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response('bad gateway', { status: 502 }))
      .mockResolvedValueOnce(Response.json(body))
    vi.stubGlobal('fetch', fetchMock)

    const pending = client().sendScrobble(MYSHOWS_ENDPOINTS.SCROBBLE_STOP, payload)
    await vi.runAllTimersAsync()

    expect(await pending).toEqual({ success: true, data: body })
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('retries a network error up to three attempts', async () => {
    vi.useFakeTimers()
    const fetchMock = vi.fn().mockRejectedValue(new TypeError('fetch failed'))
    vi.stubGlobal('fetch', fetchMock)

    const pending = client().sendScrobble(MYSHOWS_ENDPOINTS.SCROBBLE_STOP, payload)
    await vi.runAllTimersAsync()

    expect(await pending).toMatchObject({ success: false, error: 'fetch failed' })
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })
})
