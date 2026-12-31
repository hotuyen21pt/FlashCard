import { useEffect, useState, type FormEvent } from 'react'
import { Scenery } from '../components/Scenery'
import { ThemeToggle } from '../components/ThemeToggle'
import { Wordmark } from '../components/Wordmark'
import { auth, hasGoogle, signInWithGoogle } from '../lib/account'

const MIN_PASSWORD = 8
const MESSAGES: Record<string, string> = {
  invalid_credentials: 'Email hoặc mật khẩu không đúng.',
  user_already_exists: 'Email này đã có tài khoản. Hãy đăng nhập.',
  email_exists: 'Email này đã có tài khoản. Hãy đăng nhập.',
  email_address_invalid: 'Email này không dùng được. Hãy kiểm tra lại.',
  email_not_confirmed: 'Hãy mở email và bấm vào liên kết xác nhận trước.',
  weak_password: 'Mật khẩu này quá dễ đoán. Hãy chọn mật khẩu khác.',
  over_email_send_rate_limit: 'Đã gửi quá nhiều email. Hãy thử lại sau.',
  over_request_rate_limit: 'Bạn thử quá nhiều lần. Hãy đợi vài phút.',
  signup_disabled: 'Ứng dụng đang tạm ngừng nhận tài khoản mới.',
}

/** Coming back from Google, the address says how it went. */
function readReturn() {
  const query = new URLSearchParams(location.search)
  return { failed: query.has('error'), pending: query.has('code') }
}

export function Login() {
  const [{ failed, pending }] = useState(readReturn)
  const [isSignUp, setIsSignUp] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState(failed ? 'Chưa đăng nhập được bằng Google.' : '')
  const [busy, setBusy] = useState(pending)
  const [google, setGoogle] = useState(false)

  useEffect(() => {
    hasGoogle().then(setGoogle, () => {})
    if (!pending) return
    // On success this page is gone by now.
    auth.initialize().then(({ error }) => {
      setBusy(false)
      if (error) setMessage('Chưa đăng nhập được bằng Google. Hãy thử lại.')
    })
  }, [])

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setMessage('')
    const { data, error } = isSignUp
      ? await auth.signUp({ email, password })
      : await auth.signInWithPassword({ email, password })
    setBusy(false)
    if (error) {
      setMessage(
        MESSAGES[error.code ?? ''] ??
          (error.name === 'AuthRetryableFetchError'
            ? 'Không kết nối được. Hãy kiểm tra mạng rồi thử lại.'
            : isSignUp
              ? 'Không tạo được tài khoản. Hãy thử lại.'
              : 'Không đăng nhập được. Hãy kiểm tra lại thông tin.'),
      )
    } else if (!data.session) {
      setMessage('Đã gửi email xác nhận. Bấm vào liên kết trong email rồi quay lại đăng nhập.')
    }
  }

  return (
    <main className="flex min-h-dvh flex-col px-4 py-4">
      <Scenery />
      <div className="flex justify-end">
        <ThemeToggle />
      </div>
      <div className="animate-rise m-auto w-full max-w-sm rounded-2xl bg-paper p-6 text-ink shadow-[0_24px_50px_-20px_rgb(11_16_32/.45)] sm:p-8">
        <div className="flex items-center gap-3">
          <img src="/icon.svg" alt="" className="size-10" />
          <Wordmark className="text-4xl" />
        </div>
        <p className="mt-2">
          {isSignUp
            ? 'Tạo tài khoản để có tủ sách của riêng bạn.'
            : 'Đăng nhập để mở tủ sách của bạn.'}
        </p>
        <form onSubmit={submit} className="mt-5 grid gap-4">
          <label className="block">
            <span className="label">Email</span>
            <input
              type="email"
              required
              autoComplete="email"
              className="field"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <label className="block">
            <span className="label">Mật khẩu</span>
            <input
              type="password"
              required
              minLength={isSignUp ? MIN_PASSWORD : undefined}
              autoComplete={isSignUp ? 'new-password' : 'current-password'}
              className="field"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            {isSignUp && (
              <span className="mt-1 block text-sm text-muted">Ít nhất {MIN_PASSWORD} ký tự.</span>
            )}
          </label>
          {message && (
            <p role="alert" className="text-sm text-red">
              {message}
            </p>
          )}
          <button className="btn btn-go min-h-12" disabled={busy}>
            {busy ? 'Đang xử lý…' : isSignUp ? 'Tạo tài khoản' : 'Đăng nhập'}
          </button>
        </form>
        {google && (
          <button
            type="button"
            className="btn mt-2.5 min-h-12 w-full"
            disabled={busy}
            onClick={() => signInWithGoogle()}
          >
            <GoogleLogo />
            Tiếp tục với Google
          </button>
        )}
        <button
          type="button"
          className="btn btn-plain mt-2.5 w-full"
          onClick={() => {
            setIsSignUp(!isSignUp)
            setMessage('')
          }}
        >
          {isSignUp ? 'Đã có tài khoản? Đăng nhập' : 'Chưa có tài khoản? Tạo mới'}
        </button>
      </div>
    </main>
  )
}

function GoogleLogo() {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" className="size-5">
      <path
        fill="#4285F4"
        d="M45 24.500c0-1.600-.1-2.800-.4-4H24v7.500h12c-.2 2-1.500 5-4.500 7l6.900 5.300C42.600 36.500 45 31 45 24.500z"
      />
      <path
        fill="#34A853"
        d="M24 46c6 0 11-2 14.500-5.300L31.500 35c-1.900 1.300-4.400 2.200-7.500 2.200-5.900 0-10.800-3.900-12.600-9.200l-7.100 5.500C7.900 40.900 15.400 46 24 46z"
      />
      <path
        fill="#FBBC05"
        d="M11.400 28a13.500 13.500 0 010-8.500l-7.200-5.600a22 22 0 000 19.700l7.200-5.600z"
      />
      <path
        fill="#EA4335"
        d="M24 10.500c4.200 0 7 1.800 8.600 3.300l6.300-6.100C35 4.100 30 2 24 2 15.400 2 7.900 6.900 4.200 14l7.200 5.500C13.200 14.300 18.100 10.500 24 10.500z"
      />
    </svg>
  )
}
