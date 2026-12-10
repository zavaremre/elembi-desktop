import { useRef, useState } from 'react'
import { useT } from '@/i18n'
import { NoiseOverlay } from '@/components/fx/NoiseOverlay'
import { manualCredentials, parseXtreamUrl } from '@shared/xtreamUrl'
import type { ProviderStatus } from '@shared/types'

interface SetupPageProps {
  /** Filled in when the panel is being changed rather than entered first time. */
  /** builtInToken: the build has its own TMDB key, so the field is left out. */
  initial: { host: string; user: string; output: string; hasToken: boolean; builtInToken: boolean }
  /**
   * The panel refused the saved password: the server and username stay as
   * they are and only the password is asked for, so a changed password is a
   * single field rather than the whole subscription again.
   */
  passwordOnly?: boolean
  onSaved: () => void
  onCancel?: () => void
}

type Probe = { state: 'idle' } | { state: 'testing' } | { state: 'done'; status: ProviderStatus }

function Label({ children }: { children: React.ReactNode }): React.JSX.Element {
  return <div className="mono mb-1.5 text-[10px] tracking-[0.12em] text-tx3 uppercase">{children}</div>
}

const INPUT =
  'h-11 w-full rounded-[11px] border border-line bg-ink/70 px-3.5 text-[13.5px] outline-none placeholder:text-tx3/70 focus:border-acc/60'

/**
 * First run, and the way back in when a subscription changes.
 *
 * The pasted link does the work: panels hand out a different address depending
 * on which button you press, and all of them carry the same three facts, so any
 * is accepted and the fields fill themselves. Nothing is saved until the panel
 * has actually answered — a subscription that cannot connect is not worth
 * keeping, and the reason is more useful here than on an empty home screen.
 */
export function SetupPage({ initial, passwordOnly = false, onSaved, onCancel }: SetupPageProps): React.JSX.Element {
  const t = useT()
  const [link, setLink] = useState('')
  const [manual, setManual] = useState(passwordOnly)
  const [host, setHost] = useState(initial.host)
  const [user, setUser] = useState(initial.user)
  const [pass, setPass] = useState('')
  const [token, setToken] = useState('')
  const [probe, setProbe] = useState<Probe>({ state: 'idle' })
  const [linkError, setLinkError] = useState<string | null>(null)

  /* Panels lock an address out after repeated logins, so a check never runs twice at once. */
  const checking = useRef(false)

  /* Either the link alone or the three fields, never both as a requirement. */
  const ready = manual ? manualCredentials(host, user, pass) !== null : link.trim().length > 0

  /* A changed field invalidates the last check: Start would otherwise carry on with what was tested before. */
  const editField = (set: (value: string) => void) => (event: React.ChangeEvent<HTMLInputElement>) => {
    set(event.target.value)
    setProbe({ state: 'idle' })
  }

  /* Shown next to the link so a mistyped address is obvious before connecting. */
  const peek = manual ? null : parseXtreamUrl(link)

  const test = async (): Promise<void> => {
    if (checking.current || !ready) return
    checking.current = true
    try {
      await check()
    } finally {
      checking.current = false
    }
  }

  const check = async (): Promise<void> => {
    setProbe({ state: 'testing' })
    setLinkError(null)

    let found = manualCredentials(host, user, pass)
    if (!manual) {
      /*
       * Resolved in the main process: a link may carry nothing itself and have
       * to be fetched, and the playlist behind it runs to megabytes.
       */
      const result = await window.elembi.app
        .resolveLink(link.trim())
        .catch(() => ({ credentials: null, error: t('setup.unresolved') }))
      if (!result.credentials) {
        setLinkError(result.error ?? t('setup.unresolved'))
        setProbe({ state: 'idle' })
        return
      }
      found = result.credentials
      setHost(found.host)
      setUser(found.user)
      setPass(found.pass)
    }

    if (!found) {
      setProbe({ state: 'idle' })
      return
    }

    /* Saved by the main process only once the panel accepts it; a failed check leaves the old one in place. */
    const status = await window.elembi.iptv
      .connect({ host: found.host, user: found.user, pass: found.pass })
      .catch((e: unknown) => ({ ok: false, message: e instanceof Error ? e.message : t('setup.unreachable') }))
    if (status.ok && token.trim()) await window.elembi.app.setConfig({ TMDB_TOKEN: token.trim() }).catch(() => false)
    setProbe({ state: 'done', status })
  }

  const connected = probe.state === 'done' && probe.status.ok

  return (
    <main className="relative min-h-dvh">
      {/* This screen has no header, so on macOS nothing would hand the hidden
          title bar back and the window could not be moved. Inert elsewhere. */}
      <div className="drag fixed inset-x-0 top-0 z-50 h-[52px]" aria-hidden="true" />

      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <span
          className="absolute -top-40 -right-32 h-[520px] w-[520px] rounded-full opacity-25 blur-[120px]"
          style={{ background: 'radial-gradient(circle, var(--color-acc), transparent 70%)' }}
        />
        <NoiseOverlay />
      </div>

      {/* A form so Enter checks the connection; test() ignores it while a check is running. */}
      <form
        className="relative mx-auto flex max-w-[560px] flex-col px-[var(--pad)] pt-[88px] pb-20"
        onSubmit={(event) => {
          event.preventDefault()
          void test()
        }}
      >
        <h1 className="text-[clamp(26px,3.6vw,38px)] leading-[1.05] font-black tracking-[-0.03em]">
          {passwordOnly ? t('line.updateTitle') : t('setup.title')}
        </h1>
        <p className="mt-2.5 text-[14px] leading-[1.6] text-tx2">
          {passwordOnly ? t('line.updateLead') : t('setup.lead')}
        </p>
        {passwordOnly ? null : <p className="mt-2 text-[12.5px] leading-[1.55] text-tx3">{t('setup.playerOnly')}</p>}

        {manual ? (
          <div className="mt-7 grid gap-4 rounded-[14px] border border-line bg-surf/50 p-4">
            <div>
              <Label>{t('setup.host')}</Label>
              <input
                className={`${INPUT} read-only:text-tx3`}
                value={host}
                onChange={editField(setHost)}
                readOnly={passwordOnly}
                placeholder={t('setup.hostPlaceholder')}
                spellCheck={false}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>{t('setup.user')}</Label>
                <input
                  className={`${INPUT} read-only:text-tx3`}
                  value={user}
                  onChange={editField(setUser)}
                  readOnly={passwordOnly}
                  spellCheck={false}
                  autoComplete="off"
                />
              </div>
              <div>
                <Label>{t('setup.pass')}</Label>
                <input
                  className={INPUT}
                  type="password"
                  value={pass}
                  onChange={editField(setPass)}
                  autoFocus={passwordOnly}
                  spellCheck={false}
                  autoComplete="off"
                />
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-7">
            <Label>{t('setup.linkLabel')}</Label>
            <input
              className={INPUT}
              value={link}
              onChange={(e) => {
                setLink(e.target.value)
                setLinkError(null)
                setProbe({ state: 'idle' })
              }}
              placeholder={t('setup.linkPlaceholder')}
              spellCheck={false}
              autoComplete="off"
            />
            {peek?.host && !linkError ? (
              <p className="mono mt-1.5 text-[11.5px] text-tx3">{t('setup.hostPeek', { host: peek.host })}</p>
            ) : null}
            {linkError ? <p className="mt-1.5 text-[12.5px] leading-snug text-live">{linkError}</p> : null}
          </div>
        )}

        {passwordOnly ? null : (
          <button
            type="button"
            onClick={() => {
              setManual(!manual)
              setLinkError(null)
              setProbe({ state: 'idle' })
            }}
            className="mt-3 self-start text-[12.5px] font-semibold text-tx3 hover:text-tx"
          >
            {manual ? t('setup.pastePlaceholder') : t('setup.manual')}
          </button>
        )}

        {initial.builtInToken || passwordOnly ? null : (
          <div className="mt-5">
            <Label>{t('setup.tmdbKey')} {initial.hasToken ? t('setup.defined') : t('setup.required')}</Label>
            <input
              className={INPUT}
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder={initial.hasToken ? t('setup.newKey') : 'eyJhbGciOiJIUzI1NiJ9…'}
              spellCheck={false}
              autoComplete="off"
            />
            <p className="mt-1.5 text-[12px] leading-snug text-tx3">
              {t('setup.tmdbNote')}{' '}
              {/* An anchor, not a button: the main process already sends outbound
                  navigation to the system browser, so no new channel is needed. */}
              <a
                href="https://www.themoviedb.org/settings/api"
                className="text-acc underline-offset-2 hover:underline"
              >
                {t('setup.freeKey')}
              </a>
            </p>
          </div>
        )}

        {probe.state === 'done' ? (
          <div
            className={`mt-6 rounded-[14px] border p-4 ${
              probe.status.ok ? 'border-score/40 bg-score/10' : 'border-live/40 bg-live/10'
            }`}
          >
            <div className="text-[13.5px] font-bold">
              {probe.status.ok ? t('setup.connected') : t('setup.failed')}
            </div>
            <div className="mt-1 text-[12.5px] leading-snug text-tx2">{probe.status.message}</div>
            {probe.status.counts ? (
              <div className="mono mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-[11.5px] text-tx3">
                <span>{t('setup.channels', { n: probe.status.counts.live })}</span>
                <span>{t('setup.movies', { n: probe.status.counts.vod })}</span>
                <span>{t('setup.series', { n: probe.status.counts.series })}</span>
                {probe.status.user?.expires ? <span>{t('setup.expires', { date: probe.status.user.expires })}</span> : null}
                {probe.status.user ? (
                  <span>
                    {t('setup.connections', {
                      active: probe.status.user.activeConnections,
                      max: probe.status.user.maxConnections
                    })}
                  </span>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}

        <div className="mt-7 flex items-center gap-3">
          <button
            type="submit"
            disabled={!ready || probe.state === 'testing'}
            className="flex h-11 items-center rounded-[12px] border border-line bg-white/10 px-5 text-[13.5px] font-bold disabled:opacity-40"
          >
            {probe.state === 'testing' ? t('setup.testing') : t('setup.test')}
          </button>
          <button
            type="button"
            onClick={onSaved}
            disabled={!connected}
            className="spec flex h-11 items-center rounded-[12px] bg-tx px-5 text-[14px] font-bold text-ink disabled:opacity-40"
          >
            {t('setup.start')}
          </button>
          {onCancel ? (
            <button type="button" onClick={onCancel} className="ml-auto text-[13px] font-semibold text-tx3 hover:text-tx">
              {t('common.cancel')}
            </button>
          ) : null}
        </div>

        {!ready && !passwordOnly ? (
          <p className="mt-3 text-[12px] text-tx3">
            {manual ? t('setup.needFields') : t('setup.linkHint')}
          </p>
        ) : null}
      </form>
    </main>
  )
}
