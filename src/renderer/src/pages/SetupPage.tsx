import { useEffect, useRef, useState } from 'react'
import { useT } from '@/i18n'
import wordmark from '@/assets/brand/elembi-lockup.svg'
import { LOGIN_SLIDES, LoginSlides, useLoginSlide } from '@/components/LoginSlides'
import { NoticeCard } from '@/components/NoticeCard'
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
    <label htmlFor={htmlFor} className="text-[13.5px] font-semibold text-white/65">
      {children}
    </label>
  )
}

type Mode = 'link' | 'fields'
const MODES: Mode[] = ['link', 'fields']

const INPUT =
  'h-[52px] w-full rounded-[16px] border border-white/12 bg-white/7 px-[18px] text-[15.5px] font-medium outline-none placeholder:text-tx3 focus:border-white focus:bg-surf2 read-only:text-tx3'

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
  const slide = useLoginSlide()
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
          className="nodrag fixed top-4 right-5 z-[60] grid h-10 w-10 place-items-center rounded-full border border-glass-line bg-glass text-tx backdrop-blur-[24px] transition-colors hover:bg-white/20"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      ) : null}

      {/* The TV's sign-in (board "11 · Giriş"): its pictures behind, the words on the left, the form on glass. */}
      <LoginSlides current={slide} />

      {/* Scrolls on its own: a short window must still reach the button under the form. */}
      <div className="relative h-dvh w-full overflow-y-auto">
      <div className="shell flex min-h-full items-center justify-between gap-[clamp(32px,5vw,96px)] px-[var(--pad)] py-16">
        <div className="hidden max-w-[520px] flex-1 flex-col gap-5 min-[1000px]:flex">
          <img src={wordmark} alt="Elembi IPTV" width={150} height={29} className="h-[29px] w-auto self-start" draggable={false} />
          <h1 className="mt-3 text-[clamp(34px,3vw,52px)] leading-[1.08] font-bold tracking-[-0.03em] text-balance">
            {passwordOnly ? t('line.updateTitle') : t('setup.title')}
          </h1>
          <p className="text-[clamp(15.5px,1vw,19px)] leading-[1.5] font-medium text-white/75">
            {passwordOnly ? t('line.updateLead') : manual ? t('setup.leadFields') : t('setup.leadLink')}
          </p>
          {passwordOnly ? null : <p className="text-[14.5px] leading-[1.5] font-medium text-white/60">{t('setup.playerOnly')}</p>}
          <span aria-hidden="true" className="mt-8 flex gap-2">
            {LOGIN_SLIDES.map((src, i) => (
              <span key={src} className={`h-1.5 rounded-full transition-[width,background-color] duration-300 ${i === slide ? 'w-8 bg-white' : 'w-1.5 bg-white/35'}`} />
            ))}
          </span>
        </div>

        {/* A form so Enter checks the connection; test() ignores it while a check is running. */}
        <form
          className="glass mx-auto flex w-full max-w-[600px] flex-col gap-[22px] rounded-[30px] p-[clamp(24px,2.2vw,40px)] min-[1000px]:mx-0"
          onSubmit={(event) => {
            event.preventDefault()
            void test()
          }}
        >
          {/* The words beside the form leave with a narrow window; then they sit on top of it. */}
          <div className="flex flex-col gap-2 min-[1000px]:hidden">
            <h1 className="text-[26px] leading-[1.1] font-bold tracking-[-0.025em] text-balance">
              {passwordOnly ? t('line.updateTitle') : t('setup.title')}
            </h1>
            <p className="text-[15px] leading-[1.5] text-tx2">
              {passwordOnly ? t('line.updateLead') : manual ? t('setup.leadFields') : t('setup.leadLink')}
            </p>
          </div>

          {passwordOnly ? null : (
            <div role="tablist" aria-label={t('setup.title')} className="flex rounded-full bg-white/8 p-1" onKeyDown={moveTab}>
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
                    className={`h-11 flex-1 rounded-full px-4 text-[15px] transition-colors ${
                      selected ? 'bg-white font-semibold text-ink' : 'font-medium text-white/75 hover:text-tx'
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
                        className="absolute inset-y-0 right-0 px-4 text-[13.5px] font-semibold text-tx2 hover:text-tx"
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
                  <a href="https://www.themoviedb.org/settings/api" className="font-semibold text-tx underline underline-offset-2">
                    {t('setup.freeKey')}
                  </a>
                </p>
              </div>
            )}
          </div>

          {probe.state === 'done' && probe.status.ok ? (
            /* The TV's catalogue board ("12 · Katalog"): how much was found, and each list ticked off. */
            <div role="status" className="flex flex-col gap-3">
              <div className="flex items-baseline gap-3">
                <span className="text-[clamp(36px,3vw,52px)] leading-none font-bold tracking-[-0.03em] tabular-nums">
                  {(
                    (probe.status.counts?.live ?? 0) +
                    (probe.status.counts?.vod ?? 0) +
                    (probe.status.counts?.series ?? 0)
                  ).toLocaleString(t('locale'))}
                </span>
                <span className="text-[16px] font-semibold text-white/70">{t('setup.found')}</span>
              </div>
              {probe.status.counts ? (
                <div className="flex flex-col gap-1.5">
                  {[
                    { key: 'live', label: t('set.liveChannels'), n: probe.status.counts.live },
                    { key: 'vod', label: t('set.vodCount'), n: probe.status.counts.vod },
                    { key: 'series', label: t('set.seriesCount'), n: probe.status.counts.series }
                  ].map((row) => (
                    <span key={row.key} className="flex h-12 items-center justify-between rounded-[14px] bg-white/6 px-4">
                      <span className="flex items-center gap-3 text-[15px] font-semibold">
                        <span className="grid h-6 w-6 place-items-center rounded-full bg-score/18 text-[#6fdc9f]" aria-hidden="true">
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                            <path d="m4.5 12.5 5 5 10-11" />
                          </svg>
                        </span>
                        {row.label}
                      </span>
                      <span className="text-[15px] font-semibold text-white/75 tabular-nums">{row.n.toLocaleString(t('locale'))}</span>
                    </span>
                  ))}
                </div>
              ) : null}
              <span className="text-[13.5px] font-medium text-tx3">
                {[
                  probe.status.message,
                  probe.status.user?.expires ? t('setup.expires', { date: probe.status.user.expires }) : null,
                  probe.status.user
                    ? t('setup.connections', { active: probe.status.user.activeConnections, max: probe.status.user.maxConnections })
                    : null
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            </div>
          ) : probe.state === 'done' ? (
            <div role="alert">
              <NoticeCard icon={probe.status.message ? 'lock' : 'offline'} title={t('setup.failed')} message={probe.status.message} />
            </div>
          ) : null}

          <div className="flex flex-wrap items-center gap-6">
            {/* One action at a time: the check, then Start once the panel has accepted. */}
            {connected ? (
              <button
                type="button"
                onClick={onSaved}
                className="btn-primary h-[52px] px-8 text-[16px]"
              >
                {t('setup.start')}
              </button>
            ) : (
              <button
                type="submit"
                disabled={!ready || probe.state === 'testing'}
                className="btn-primary h-[52px] px-8 text-[16px]"
              >
                {probe.state === 'testing' ? t('setup.testing') : t('setup.test')}
              </button>
            )}
            <p className="max-w-[280px] text-[13.5px] leading-[1.45] text-tx2">{t('setup.storage')}</p>
          </div>

          {passwordOnly ? null : <p className="text-[13px] leading-[1.5] text-tx2 min-[1000px]:hidden">{t('setup.playerOnly')}</p>}
        </form>
      </div>
      </div>
    </main>
  )
}
