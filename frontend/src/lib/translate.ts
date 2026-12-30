// MyMemory: free and without a key. The browser calls it directly, because the
// daily allowance counts per IP address and a server would share one with everybody.
const URL_BASE = 'https://api.mymemory.translated.net/get'
const MAX_BYTES = 500

/** "en-US" and "en-GB" are the same language here, but Chinese needs its region. */
const code = (lang: string) => (lang.startsWith('zh') ? lang : lang.split('-')[0])

export const canTranslate = (from: string, to: string) => code(from) !== code(to)

/** The service returns text with HTML entities, such as &#39;. */
const decode = (html: string) =>
  new DOMParser().parseFromString(html, 'text/html').documentElement.textContent?.trim() ?? ''

export async function translate(text: string, from: string, to: string): Promise<string> {
  if (new TextEncoder().encode(text).length > MAX_BYTES) {
    throw new Error('Đoạn này quá dài để dịch. Hãy dịch từng câu ngắn.')
  }
  const query = new URLSearchParams({ q: text, langpair: `${code(from)}|${code(to)}` })
  let status: number
  let result = ''
  let quotaFinished = false
  try {
    const response = await fetch(`${URL_BASE}?${query}`, { signal: AbortSignal.timeout(10_000) })
    const body = await response.json()
    // Errors can arrive with HTTP 200 and the real status in the body.
    status = Number(body.responseStatus)
    result = decode(String(body.responseData?.translatedText ?? ''))
    quotaFinished = body.quotaFinished === true
  } catch {
    throw new Error('Không kết nối được dịch vụ dịch. Hãy thử lại sau.')
  }
  if (status === 429 || quotaFinished || result.startsWith('MYMEMORY WARNING')) {
    throw new Error('Hôm nay đã hết lượt dịch miễn phí. Hãy thử lại vào ngày mai.')
  }
  if (status !== 200 || !result) {
    throw new Error('Không dịch được đoạn này. Hãy tự viết nghĩa.')
  }
  return result
}
