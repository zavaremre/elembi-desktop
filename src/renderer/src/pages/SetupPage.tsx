import { useEffect, useRef, useState } from 'react'
import { useT } from '@/i18n'
import logo from '@/assets/brand/elembi-stacked.svg'
import { FilmStrip } from '@/components/splash/FilmStrip'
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

function Label({ htmlFor, children }: { htmlFor: string; children: React.ReactNode }): React.JSX.Element {
  return (
    <label htmlFor={htmlFor} className="mono text-[10.5px] tracking-[0.12em] text-tx2 uppercase">
      {children}
    </label>
  )
}

type Mode = 'link' | 'fields'
const MODES: Mode[] = ['link', 'fields']

const INPUT =
  'h-12 w-full rounded-[11px] border border-line bg-surf px-4 text-[15px] outline-none placeholder:text-tx3 focus:border-acc/60 read-only:text-tx3'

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
  const [showPass, setShowPass] = useState(false)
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

  /* Two ways in, as tabs: the link a provider hands over, or the three fields it is made of. */
  const chooseMode = (mode: Mode): void => {
    setManual(mode === 'fields')
    setLinkError(null)
    setProbe({ state: 'idle' })
  }

  /* Arrow keys move between the tabs, as a tab list is expected to behave. */
  const moveTab = (event: React.KeyboardEvent<HTMLDivElement>): void => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    const next: Mode = manual ? 'link' : 'fields'
    chooseMode(next)
    document.getElementById(`setup-tab-${next}`)?.focus()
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

  /* Escape leaves as the close button does, when there is a saved subscription to go back to. */
  useEffect(() => {
    if (!onCancel) return
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') onCancel()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onCancel])

  return (
    <main className="relative flex min-h-dvh bg-ink text-tx">
      {/* This screen has no header, so on macOS nothing would hand the hidden
          title bar back and the window could not be moved. Inert elsewhere. */}
      <div className="drag fixed inset-x-0 top-0 z-50 h-[52px]" aria-hidden="true" />

      {/* Changing or renewing a subscription can be left at any point; a first setup has nowhere to go back to. */}
      {onCancel ? (
        <button
          type="button"
          onClick={onCancel}
          aria-label={t('win.close')}
          className="nodrag fixed top-4 right-5 z-[60] grid h-10 w-10 place-items-center rounded-full border border-line bg-surf text-tx2 transition-colors hover:text-tx"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      ) : null}

      {/* The phone's splash beside the form: the logo over its rolling film strip. */}
      <div className="relative hidden w-[min(39vw,500px)] shrink-0 overflow-hidden border-r border-line min-[900px]:block">
        <div className="ken-burns absolute inset-0">
          <img src={logo} alt="Elembi IPTV" className="absolute top-[38%] left-1/2 w-[63%] -translate-x-1/2 -translate-y-1/2" />
          <FilmStrip className="absolute inset-x-0 top-[61%]" />
        </div>
      </div>

      <div className="flex min-w-0 flex-1 overflow-y-auto">
        {/* A form so Enter checks the connection; test() ignores it while a check is running. */}
        <form
          className="m-auto flex w-full max-w-[600px] flex-col gap-[30px] px-14 py-16"
          onSubmit={(event) => {
            event.preventDefault()
            void test()
          }}
        >
          <div className="flex flex-col gap-3">
            <h1 className="text-[clamp(28px,3vw,38px)] leading-[1.05] font-extrabold tracking-[-0.03em] text-balance">
              {passwordOnly ? t('line.updateTitle') : t('setup.title')}
            </h1>
            <p className="text-[15px] leading-[1.6] text-tx2">
              {passwordOnly ? t('line.updateLead') : manual ? t('setup.leadFields') : t('setup.leadLink')}
            </p>
          </div>

          {passwordOnly ? null : (
            <div role="tablist" aria-label={t('setup.title')} className="flex gap-7 border-b border-line" onKeyDown={moveTab}>
              {MODES.map((mode) => {
                const selected = (mode === 'fields') === manual
                return (
                  <button
                    key={mode}
                    type="button"
                    role="tab"
                    id={`setup-tab-${mode}`}
                    aria-selected={selected}
                    aria-controls="setup-panel"
                    tabIndex={selected ? 0 : -1}
                    onClick={() => chooseMode(mode)}
                    className={`-mb-px border-b-2 pb-3 text-[14px] font-bold transition-colors ${
                      selected ? 'border-acc text-tx' : 'border-transparent text-tx2 hover:text-tx'
                    }`}
                  >
                    {mode === 'link' ? t('setup.modeLink') : t('setup.modeFields')}
                  </button>
                )
              })}
            </div>
          )}

          <div
            id="setup-panel"
            role={passwordOnly ? undefined : 'tabpanel'}
            aria-labelledby={passwordOnly ? undefined : `setup-tab-${manual ? 'fields' : 'link'}`}
            className="flex flex-col gap-[18px]"
          >
            {manual ? (
              <>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="setup-host">{t('setup.host')}</Label>
                  <input
                    id="setup-host"
                    className={INPUT}
                    value={host}
                    onChange={editField(setHost)}
                    readOnly={passwordOnly}
                    placeholder={t('setup.hostPlaceholder')}
                    spellCheck={false}
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="flex flex-col gap-2">
                    <Label htmlFor="setup-user">{t('setup.user')}</Label>
                    <input
                      id="setup-user"
                      className={INPUT}
                      value={user}
                      onChange={editField(setUser)}
                      readOnly={passwordOnly}
                      spellCheck={false}
                      autoComplete="off"
                    />
                  </div>
                  <div className="flex flex-col gap-2">
                    <Label htmlFor="setup-pass">{t('setup.pass')}</Label>
                    <div className="relative">
                      <input
                        id="setup-pass"
                        className={`${INPUT} pr-[76px]`}
                        type={showPass ? 'text' : 'password'}
                        value={pass}
                        onChange={editField(setPass)}
                        autoFocus={passwordOnly}
                        spellCheck={false}
                        autoComplete="off"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPass(!showPass)}
                        aria-pressed={showPass}
                        aria-controls="setup-pass"
                        className="absolute inset-y-0 right-0 px-3.5 text-[13px] font-bold text-tx2 hover:text-tx"
                      >
                        {showPass ? t('setup.hidePass') : t('setup.showPass')}
                      </button>
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <div className="flex flex-col gap-2">
                <Label htmlFor="setup-link">{t('setup.linkLabel')}</Label>
                <input
                  id="setup-link"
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
                  aria-invalid={linkError ? true : undefined}
                  aria-describedby={linkError ? 'setup-link-error' : undefined}
                />
                {peek?.host && !linkError ? (
                  <p className="text-[14px] text-tx2">{t('setup.hostPeek', { host: peek.host })}</p>
                ) : null}
                {linkError ? (
                  <p id="setup-link-error" className="text-[14px] leading-snug text-live">
                    {linkError}
                  </p>
                ) : null}
              </div>
            )}

            {initial.builtInToken || passwordOnly ? null : (
              <div className="flex flex-col gap-2">
                <Label htmlFor="setup-token">
                  {t('setup.tmdbKey')} {initial.hasToken ? t('setup.defined') : t('setup.required')}
                </Label>
                <input
                  id="setup-token"
                  className={INPUT}
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder={initial.hasToken ? t('setup.newKey') : 'eyJhbGciOiJIUzI1NiJ9…'}
                  spellCheck={false}
                  autoComplete="off"
                />
                <p className="text-[14px] leading-snug text-tx2">
                  {t('setup.tmdbNote')}{' '}
                  {/* An anchor, not a button: the main process already sends outbound
                      navigation to the system browser, so no new channel is needed. */}
                  <a href="https://www.themoviedb.org/settings/api" className="text-acc underline-offset-2 hover:underline">
                    {t('setup.freeKey')}
                  </a>
                </p>
              </div>
            )}
          </div>

          {probe.state === 'done' ? (
            <div
              role="status"
              className={`rounded-[14px] border p-4 ${probe.status.ok ? 'border-score/40 bg-score/10' : 'border-live/40 bg-live/10'}`}
            >
              <div className="text-[15px] font-bold">{probe.status.ok ? t('setup.connected') : t('setup.failed')}</div>
              <div className="mt-1 text-[14px] leading-snug text-tx2">{probe.status.message}</div>
              {probe.status.counts ? (
                <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-tx2">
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

          <div className="flex flex-wrap items-center gap-6">
            {/* One action at a time: the check, then Start once the panel has accepted. */}
            {connected ? (
              <button
                type="button"
                onClick={onSaved}
                className="spec flex h-[46px] items-center rounded-[12px] bg-tx px-6 text-[15px] font-bold text-ink"
              >
                {t('setup.start')}
              </button>
            ) : (
              <button
                type="submit"
                disabled={!ready || probe.state === 'testing'}
                className="spec flex h-[46px] items-center rounded-[12px] bg-tx px-6 text-[15px] font-bold text-ink disabled:opacity-40"
              >
                {probe.state === 'testing' ? t('setup.testing') : t('setup.test')}
              </button>
            )}
            <p className="max-w-[260px] text-[14px] leading-[1.45] text-tx2">{t('setup.storage')}</p>
          </div>

          {passwordOnly ? null : <p className="text-[13px] leading-[1.5] text-tx2">{t('setup.playerOnly')}</p>}
        </form>
      </div>
    </main>
  )
}
