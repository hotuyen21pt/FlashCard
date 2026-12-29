import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'

const MESSAGES: Record<string, string> = {
  invalid_credentials: 'Email hoặc mật khẩu không đúng.',
  user_already_exists: 'Email này đã có tài khoản. Hãy đăng nhập.',
  email_not_confirmed: 'Hãy mở email và bấm vào liên kết xác nhận trước.',
  weak_password: 'Mật khẩu này quá dễ đoán. Hãy chọn mật khẩu khác.',
  over_email_send_rate_limit: 'Đã gửi quá nhiều email. Hãy thử lại sau.',
  signup_disabled: 'Ứng dụng đang tạm ngừng nhận tài khoản mới.',
}

export function Login() {
  const [isSignUp, setIsSignUp] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setMessage('')
    const { data, error } = isSignUp
      ? await supabase.auth.signUp({ email, password })
      : await supabase.auth.signInWithPassword({ email, password })
    if (error) {
      setMessage(
        MESSAGES[error.code ?? ''] ??
          (isSignUp
            ? 'Không tạo được tài khoản. Hãy thử lại.'
            : 'Không đăng nhập được. Hãy kiểm tra lại thông tin.'),
      )
    } else if (!data.session) {
      setMessage('Đã gửi email xác nhận. Bấm vào liên kết trong email rồi quay lại đăng nhập.')
    }
    setBusy(false)
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-4 py-10">
      <form onSubmit={submit} className="sheet overflow-hidden">
        <h1 className="border-b-2 border-red px-6 py-4 text-2xl font-bold">Flashcard</h1>
        <div className="space-y-4 p-6">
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
              minLength={isSignUp ? 8 : undefined}
              autoComplete={isSignUp ? 'new-password' : 'current-password'}
              className="field"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            {isSignUp && <span className="mt-1 block text-sm text-muted">Ít nhất 8 ký tự.</span>}
          </label>
          {message && <p role="alert" className="text-sm text-red">{message}</p>}
          <button className="btn btn-primary w-full" disabled={busy}>
            {isSignUp ? 'Tạo tài khoản' : 'Đăng nhập'}
          </button>
          <button
            type="button"
            className="btn btn-plain w-full"
            onClick={() => {
              setIsSignUp(!isSignUp)
              setMessage('')
            }}
          >
            {isSignUp ? 'Đã có tài khoản? Đăng nhập' : 'Chưa có tài khoản? Tạo mới'}
          </button>
        </div>
      </form>
    </main>
  )
}
