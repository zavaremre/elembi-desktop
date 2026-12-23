import { useEffect, useState } from 'react'
import { useAsync } from '@/hooks/useAsync'
import { useAdultGate } from '@/hooks/useAdultGate'
import { useGuideStatus } from '@/hooks/useGuideStatus'
import { useNow } from '@/hooks/useNow'
import { LANGUAGES, useLang, useT, type Key, type Lang, type Translate } from '@/i18n'
import type { WatchHistoryControls } from '@/hooks/useWatchHistory'
import { ClearHistoryButton } from './ClearHistoryButton'
import { RemindersPane, type RemindersPaneProps } from './RemindersPane'
import { NoticeGlyph } from './NoticeCard'
import { Switch } from './Switch'
import { useToast } from './toast/ToastContext'
import type { AppConfig, ProviderStatus, UpdateInfo } from '@shared/types'
import type { LineAccount } from '@shared/lineUsage'
import { guideLine } from '@/lib/guideLine'
import { lineSummary } from '@/lib/lineSummary'

interface SettingsPanelProps {
  /** The open section. Kept above the page, so Back from a reminder's title returns to the list. */
  pane: SettingsPane
  onPane: (pane: SettingsPane) => void
  onRefresh: () => void
  /** Opens the setup screen again, for a changed or second provider. */
  onEditProvider: () => void
  /** A newer programme guide came: what the pages read from the old one is read again. */
  onNewGuide: () => void
  onLanguage: (lang: Lang) => void
  /** Switches the daily release check, and with it the only call to GitHub. */
  onUpdateCheck: (on: boolean) => void
  watchHistory: WatchHistoryControls
  reminders: RemindersPaneProps
}

export type SettingsPane = 'provider' | 'language' | 'reminders' | 'history' | 'updates' | 'advanced' | 'about'

/* The TV's rail in its groups (settings/SettingsScreen.kt): connection, the app, and the rest. */
const NAV: { group: Key; items: { id: SettingsPane; label: Key }[] }[] = [
  { group: 'set.group.connection', items: [{ id: 'provider', label: 'set.nav.provider' }] },
  {
    group: 'set.group.app',
    items: [
      { id: 'language', label: 'set.nav.language' },
      { id: 'reminders', label: 'set.nav.reminders' },
      { id: 'history', label: 'set.nav.history' },
      { id: 'updates', label: 'set.nav.updates' },
      { id: 'advanced', label: 'set.nav.advanced' }
    ]
  }
]

const SITE = 'https://elembi.com'
const HANDLE = '@zavaremre'
const APP_STORE_ID = '6841536893'
const MS_STORE_ID = '9PNP7WLC74WX'

/*
 * The phones' groups after the app's own (PhoneSettingsScreen.tsx): about the app, its maker, and the legal
 * pages with deleting your data last. The pages live on the site, which is their only copy; every row here
 * leaves the app, hence the one shared arrow.
 */
const MAKER_LINKS: { href: string; label: string; value: string }[] = [
  { href: 'https://zavaremre.com/', label: 'Emre Zavar', value: 'zavaremre.com' },
  { href: 'https://github.com/zavaremre/', label: 'GitHub', value: HANDLE },
  { href: 'https://www.linkedin.com/in/zavaremre/', label: 'LinkedIn', value: HANDLE },
  { href: 'https://instagram.com/zavaremre', label: 'Instagram', value: HANDLE }
]
const LEGAL_LINKS: { href: string; label: Key }[] = [
  { href: `${SITE}/privacy/`, label: 'set.legal.privacy' },
  { href: `${SITE}/terms/`, label: 'set.legal.terms' },
  { href: `${SITE}/support/`, label: 'set.legal.help' },
  { href: `${SITE}/legal/`, label: 'set.legal.notice' },
  { href: `${SITE}/copyright/`, label: 'set.legal.copyright' },
  { href: `${SITE}/kvkk/`, label: 'set.legal.kvkk' },
  { href: `${SITE}/delete-data/`, label: 'set.legal.deleteData' }
]

/** Where "Rate the app" goes: the store's review page this copy came from, else the closest one there is. */
function rateUrl(config: AppConfig | null): string {
  if (config?.store === 'mas') return `macappstore://apps.apple.com/app/id${APP_STORE_ID}?action=write-review`
  if (config?.store === 'msstore') return `ms-windows-store://review/?ProductId=${MS_STORE_ID}`
  /* process.platform, as main reports it. */
  if (config?.platform === 'darwin') return `https://apps.apple.com/app/id${APP_STORE_ID}?action=write-review`
  if (config?.platform === 'win32') return `https://apps.microsoft.com/detail/${MS_STORE_ID}`
  return 'https://github.com/zavaremre/elembi-desktop'
}

const RAIL_ITEM =
  'flex w-full items-center gap-[calc(var(--u)*12)] rounded-[calc(var(--u)*20)] px-[calc(var(--u)*22)] py-[calc(var(--u)*18)] text-left text-16 font-semibold transition-colors duration-150 hover:bg-white hover:text-ink focus-visible:bg-white focus-visible:text-ink'

function OutArrow(): React.JSX.Element {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" className="shrink-0">
      <path d="M7 17 17 7M8 7h9v9" />
    </svg>
  )
}

function RailGroup({ children }: { children: React.ReactNode }): React.JSX.Element {
  return (
    <div className="px-[calc(var(--u)*22)] pt-[calc(var(--u)*18)] pb-[calc(var(--u)*6)] text-12 font-semibold text-white/55">
      {children}
    </div>
  )
}

/** A rail row that leaves the app, with what it opens in grey before the arrow. */
function RailLink({ href, label, value }: { href: string; label: string; value?: string }): React.JSX.Element {
  return (
    <a href={href} target="_blank" rel="noreferrer" className={`group/link ${RAIL_ITEM}`}>
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {value ? <span className="truncate text-12 font-medium text-white/55 group-hover/link:text-ink/60">{value}</span> : null}
      <OutArrow />
    </a>
  )
}

const MASK = '••••••••••'
const UPDATE_HOST = 'api.github.com'

/** One line of a pane: what it is on the left, its value or control on the right. */
function Row({
  label,
  note,
  children
}: {
  label: string
  note?: string
  children: React.ReactNode
}): React.JSX.Element {
  return (
    /* The TV's row (settings/SettingsParts.kt): a card with 20 px corners, 12 apart. */
    <div className="mb-[calc(var(--u)*12)] flex items-center gap-[calc(var(--u)*20)] rounded-[calc(var(--u)*20)] bg-surf px-[calc(var(--u)*24)] py-[calc(var(--u)*20)] last:mb-0">
      <div className="min-w-0 flex-1">
        <div className="text-16 font-semibold">{label}</div>
        {note ? <div className="mt-[calc(var(--u)*4)] text-12 leading-snug font-medium text-white/55">{note}</div> : null}
      </div>
      {children}
    </div>
  )
}

function Value({ children, tone }: { children: React.ReactNode; tone?: 'ok' }): React.JSX.Element {
  return <span className={`shrink-0 text-right text-14 font-medium tabular-nums ${tone === 'ok' ? 'text-score' : 'text-white/70'}`}>{children}</span>
}

/** A Value that goes somewhere. Same type and alignment, so a column of rows
    stays a column whether or not a particular value happens to be a link. */
function ValueLink({ href, children }: { href: string; children: React.ReactNode }): React.JSX.Element {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="shrink-0 text-right text-14 font-medium text-white/65 underline-offset-4 hover:text-tx hover:underline">
      {children}
    </a>
  )
}

function Group({ children }: { children: React.ReactNode }): React.JSX.Element {
  return (
    <div className="mt-[calc(var(--u)*28)] mb-[calc(var(--u)*12)] text-12 font-semibold text-white/55 uppercase">{children}</div>
  )
}

const BUTTON =
  'flex h-[max(34px,calc(var(--u)*46))] shrink-0 items-center rounded-full bg-white/12 px-[calc(var(--u)*22)] text-14 font-semibold transition-colors hover:bg-white hover:text-ink disabled:opacity-50'

function Button({ onClick, children, disabled, label }: { onClick?: () => void; children: React.ReactNode; disabled?: boolean; label?: string }): React.JSX.Element {
  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-label={label} className={BUTTON}>
      {children}
    </button>
  )
}

/** Days between now and a timestamp, floored; negative once it has passed. */
function daysUntil(at: number): number {
  return Math.floor((at - Date.now()) / 86_400_000)
}

/** How often the guide row looks at the clock, to offer the refresh once its wait is over. */
const GUIDE_CLOCK_MS = 30_000

function ProviderPane({
  t,
  status,
  account,
  config,
  onRefresh,
  onEditProvider,
  onNewGuide
}: {
  t: Translate
  status: ProviderStatus | null
  /** The account answer the main process keeps; read without asking the panel. */
  account: LineAccount | null
  config: AppConfig | null
  onRefresh: () => void
  onEditProvider: () => void
  onNewGuide: () => void
}): React.JSX.Element {
  const ok = Boolean(status?.ok)
  const guide = useGuideStatus(onNewGuide)
  const now = useNow(GUIDE_CLOCK_MS)
  const guideRow = guide.status ? guideLine(guide.status, now, t) : null
  const nf = new Intl.NumberFormat(t('locale'))
  const left = status?.user?.expiresAt != null ? daysUntil(status.user.expiresAt) : null

  return (
    <>
      <h3 className="text-18 font-bold tracking-[-0.02em]">{t('set.nav.provider')}</h3>
      <p className="mt-[calc(var(--u)*8)] max-w-[calc(var(--u)*900)] text-14 leading-[1.8] font-medium text-white/55">{t('set.provider.lead')}</p>

      {/* The TV's status card: outlined in green (red when it fails), a tick, the line's state and its date. */}
      <div
        className={`mt-[calc(var(--u)*20)] mb-[calc(var(--u)*12)] flex flex-wrap items-center gap-[calc(var(--u)*16)] rounded-[calc(var(--u)*20)] border bg-surf px-[calc(var(--u)*16)] py-[calc(var(--u)*14)] ${
          ok ? 'border-score/70' : 'border-live/70'
        }`}
      >
        <span className={`grid h-[max(24px,calc(var(--u)*32))] w-[max(24px,calc(var(--u)*32))] flex-none place-items-center rounded-full text-ink ${ok ? 'bg-score' : 'bg-live'}`} aria-hidden="true">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            {ok ? <path d="m5 12.5 4.5 4.5L19 7.5" /> : <path d="M12 7v6M12 17h.01" />}
          </svg>
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-14 font-bold">{ok ? t('set.provider.okTitle') : t('set.provider.badTitle')}</div>
          <div className="text-12 font-medium text-white/70">
            {ok
              ? status?.user?.expires
                ? t('set.provider.okNote', { date: status.user.expires })
                : t('set.provider.okNoDate')
              : (status?.message ?? t('toast.unreachable'))}
          </div>
        </div>
        <span className="flex flex-wrap gap-[calc(var(--u)*10)]">
          <Button onClick={onEditProvider}>{t('set.provider.change')}</Button>
          <Button onClick={onRefresh}>{ok ? t('set.refreshList') : t('common.retry')}</Button>
        </span>
      </div>

      <div>
        <Row label={t('set.provider.validity')} note={t('set.provider.validityNote')}>
          <Value tone="ok">
            {status?.user?.expires ?? t('set.unlimited')}
            {left != null && left > 0 ? ` · ${t('set.daysLeft', { n: left })}` : ''}
          </Value>
        </Row>
        <Row label={t('line.usage.label')} note={t('set.provider.connNote')}>
          <Value>{lineSummary(account, t, t('locale')) ?? '—'}</Value>
        </Row>
        <Row label={t('set.guide.label')} note={guideRow?.note ?? t('set.guide.note')}>
          <span role="status">
            <Value tone={guideRow?.isCurrent ? 'ok' : undefined}>{guideRow?.value ?? ''}</Value>
          </span>
          <Button onClick={guide.refresh} disabled={!guideRow?.canRefresh} label={t('set.guide.refresh')}>
            {t('set.adv.refresh')}
          </Button>
        </Row>
        <Row label={t('set.liveChannels')}><Value>{nf.format(status?.counts?.live ?? 0)}</Value></Row>
        <Row label={t('set.vodCount')}><Value>{nf.format(status?.counts?.vod ?? 0)}</Value></Row>
        <Row label={t('set.seriesCount')}><Value>{nf.format(status?.counts?.series ?? 0)}</Value></Row>
      </div>

      <Group>{t('set.provider.addressGroup')}</Group>
      <div>
        {/* Masked rather than omitted: knowing a value is set is the useful part. */}
        <Row label={t('set.host')} note={t('set.provider.addressNote')}>
          <Value>{config?.xtream.host ? MASK : '—'}</Value>
        </Row>
        <Row label={t('set.user')}><Value>{config?.xtream.user ? MASK : '—'}</Value></Row>
        <Row label={t('set.provider.change')} note={t('set.provider.changeNote')}>
          <Button onClick={onEditProvider}>{t('set.open')}</Button>
        </Row>
      </div>
    </>
  )
}

function LanguagePane({
  t,
  lang,
  config,
  onLanguage
}: {
  t: Translate
  lang: Lang
  config: AppConfig | null
  onLanguage: (next: Lang) => void
}): React.JSX.Element {
  return (
    <>
      <h3 className="text-18 font-bold tracking-[-0.02em]">{t('set.nav.language')}</h3>
      <p className="mt-[calc(var(--u)*8)] max-w-[calc(var(--u)*900)] text-14 leading-[1.8] font-medium text-white/55">{t('set.lang.lead')}</p>

      <div className="mt-[18px]">
        <Row label={t('set.lang.appLang')} note={t('set.lang.reloadNote')}>
          <div className="flex shrink-0 gap-0.5 rounded-full bg-white/8 p-1">
            {LANGUAGES.map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => onLanguage(option.id)}
                aria-pressed={lang === option.id}
                className={`h-8 rounded-full px-4 text-14 transition-colors ${
                  lang === option.id ? 'bg-white font-semibold text-ink' : 'font-medium text-white/75 hover:text-tx'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </Row>
      </div>
      {/* The cost is measured, so it is said rather than discovered. */}
      <p className="mt-3.5 max-w-[60ch] text-14 leading-relaxed text-tx3">{t('set.lang.cost')}</p>

      <Group>{t('set.lang.artGroup')}</Group>
      <div>
        <Row label={t('set.language')} note={t('set.lang.tmdbNote')}><Value>{config?.tmdb.lang ?? '—'}</Value></Row>
        <Row label={t('set.region')} note={t('set.lang.regionNote')}><Value>{config?.tmdb.region ?? '—'}</Value></Row>
      </div>
    </>
  )
}

function HistoryPane({ t, watchHistory }: { t: Translate; watchHistory: WatchHistoryControls }): React.JSX.Element {
  return (
    <>
      <h3 className="text-18 font-bold tracking-[-0.02em]">{t('set.nav.history')}</h3>
      <p className="mt-[calc(var(--u)*8)] max-w-[calc(var(--u)*900)] text-14 leading-[1.8] font-medium text-white/55">{t('set.history.lead')}</p>

      <div className="mt-[18px]">
        <Row label={t('history.keep')} note={t('history.keepNote')}>
          <Switch label={t('history.keep')} isOn={watchHistory.isKept} onChange={watchHistory.setKept} />
        </Row>
        {/* Stays usable while the switch is off: what was stored before it is still there to be cleared. */}
        <Row label={t('history.clear')} note={t('history.clearNote')}>
          <ClearHistoryButton className={BUTTON} onClear={watchHistory.clear} />
        </Row>
      </div>
    </>
  )
}

function UpdatesPane({
  t,
  config,
  onUpdateCheck
}: {
  t: Translate
  config: AppConfig | null
  onUpdateCheck: (on: boolean) => void
}): React.JSX.Element {
  const on = config?.updateCheck ?? true
  const version = config?.version ?? '—'
  const [probe, setProbe] = useState<{ state: 'idle' | 'busy' | 'done'; found: UpdateInfo | null }>({
    state: 'idle',
    found: null
  })

  /* Progress arrives from the main process while a download runs. */
  useEffect(
    () => window.elembi.app.onUpdate((found) => setProbe({ state: 'done', found })),
    []
  )

  const check = (): void => {
    setProbe({ state: 'busy', found: null })
    window.elembi.app
      .update()
      .then((found) => setProbe({ state: 'done', found }))
      .catch(() => setProbe({ state: 'done', found: null }))
  }

  const found = probe.found
  const line = !on
    ? t('set.upd.off')
    : !found
      ? t('set.upd.latest')
      : found.state === 'downloading'
        ? t('set.upd.downloading', { version: found.version, percent: found.percent })
        : found.state === 'ready'
          ? t('set.upd.ready', { version: found.version })
          : t('set.upd.found', { version: found.version })

  return (
    <>
      <h3 className="text-18 font-bold tracking-[-0.02em]">{t('set.nav.updates')}</h3>
      <p className="mt-[calc(var(--u)*8)] max-w-[calc(var(--u)*900)] text-14 leading-[1.8] font-medium text-white/55">{t('set.upd.lead')}</p>

      <div className="mt-6 flex items-center gap-4 rounded-[22px] bg-surf p-5">
        <NoticeGlyph icon="update" />
        <div className="min-w-0">
          <div className="text-16 font-semibold">{t('set.upd.current', { version })}</div>
          <div className="mt-[3px] text-14 leading-snug text-tx2">{line}</div>
        </div>
        <span className="ml-auto">
          {found?.state === 'ready' ? (
            <Button onClick={() => void window.elembi.app.installUpdate().catch(() => undefined)}>{t('update.restart')}</Button>
          ) : found?.state === 'notify' ? (
            /* An anchor, not a button: the main process already sends outbound
               navigation to the system browser, so no new channel is needed. */
            <a
              href={found.url}
              className="btn-primary h-10 px-4 text-14"
            >
              {t('set.upd.download')}
            </a>
          ) : (
            <Button onClick={check} disabled={!on || probe.state === 'busy' || found?.state === 'downloading'}>
              {probe.state === 'busy' ? t('set.upd.checking') : t('set.upd.checkNow')}
            </Button>
          )}
        </span>
      </div>

      <div className="mt-2.5">
        <Row label={t('update.check')} note={t('set.upd.toggleNote')}>
          <Switch label={t('update.check')} isOn={on} onChange={onUpdateCheck} />
        </Row>
      </div>
      <p className="mt-3.5 max-w-[60ch] text-14 leading-relaxed text-tx3">
        {t('set.upd.privacy', { host: UPDATE_HOST })}
      </p>
    </>
  )
}

function AdvancedPane({
  t,
  status,
  onRefresh
}: {
  t: Translate
  status: ProviderStatus | null
  onRefresh: () => void
}): React.JSX.Element {
  const ffmpeg = useAsync<boolean>(() => window.elembi.media.available(), [])
  const adult = useAdultGate()
  const [folderError, setFolderError] = useState(false)
  const nf = new Intl.NumberFormat(t('locale'))
  const titles = (status?.counts?.vod ?? 0) + (status?.counts?.series ?? 0) + (status?.counts?.live ?? 0)
  /* The macOS and Windows packages carry ffmpeg, so this only ever shows on a
     Linux machine without it, which is the one case with something to do. */
  const ffmpegMissing = !ffmpeg.loading && ffmpeg.data === false

  const openFolder = (): void => {
    setFolderError(false)
    window.elembi.app
      .openDataDir()
      .then((error) => setFolderError(error !== ''))
      .catch((error: unknown) => {
        console.warn('[settings] could not open the data folder:', error)
        setFolderError(true)
      })
  }

  return (
    <>
      <h3 className="text-18 font-bold tracking-[-0.02em]">{t('set.nav.advanced')}</h3>
      <p className="mt-[calc(var(--u)*8)] max-w-[calc(var(--u)*900)] text-14 leading-[1.8] font-medium text-white/55">{t('set.adv.lead')}</p>

      <Group>{t('set.adv.catalogGroup')}</Group>
      <div>
        <Row label={t('set.refreshList')} note={t('set.adv.catalogNote', { n: nf.format(titles) })}>
          <Button onClick={onRefresh}>{t('set.adv.refresh')}</Button>
        </Row>
      </div>

      {ffmpegMissing ? (
        <>
          <Group>{t('set.adv.playback')}</Group>
          <div className="mt-3.5 flex items-center gap-3.5 rounded-[18px] bg-surf p-4">
            <NoticeGlyph icon="alert" />
            <div className="min-w-0">
              <div className="text-14 font-bold">{t('set.adv.ffmpegTitle')}</div>
              <div className="mt-[3px] text-12 leading-snug text-tx2">{t('set.adv.ffmpegNote')}</div>
            </div>
          </div>
        </>
      ) : null}

      {/* The over-18 answer (decision 2026-12-19), as the phones' Uygulama and the TVs' Görünüm list it. */}
      <Group>{t('set.adv.contentGroup')}</Group>
      <div>
        <Row label={t('settings.adult')} note={t('settings.adultNote')}>
          <Value tone={adult.confirmed ? 'ok' : undefined}>{adult.confirmed ? t('settings.adultConfirmed') : t('settings.adultHidden')}</Value>
          {adult.confirmed ? <Button onClick={adult.revoke}>{t('settings.adultRevoke')}</Button> : null}
        </Row>
      </div>

      <Group>{t('set.adv.data')}</Group>
      <div>
        <Row label={t('info.about.dataDir')} note={folderError ? t('set.adv.folderError') : t('set.adv.dataDirNote')}>
          <Button onClick={openFolder}>{t('set.adv.showFolder')}</Button>
        </Row>
      </div>
    </>
  )
}

function AboutPane({ t, config }: { t: Translate; config: AppConfig | null }): React.JSX.Element {
  return (
    <>
      <h3 className="text-18 font-bold tracking-[-0.02em]">{t('set.nav.about')}</h3>
      <p className="mt-[calc(var(--u)*8)] max-w-[calc(var(--u)*900)] text-14 leading-[1.8] font-medium text-white/55">{t('set.about.lead')}</p>

      <div className="mt-[18px]">
        <Row label={t('set.version')}><Value>{config?.version ?? '—'}</Value></Row>
        <Row label={t('info.about.runtime')}><Value>Electron 35 · React 19</Value></Row>
        <Row label={t('info.about.current')}><Value>{config?.platform ?? '—'}</Value></Row>
      </div>

      {/* FFmpeg ships under the LGPL, which asks that the app say so and say
          where its source is; the page carries both, and the other licences. */}
      <div className="mt-[18px]">
        <Row label={t('set.about.licenses')}>
          <ValueLink href="https://github.com/zavaremre/elembi-desktop/blob/main/THIRD_PARTY_NOTICES.md">FFmpeg · Electron · Chromium</ValueLink>
        </Row>
      </div>

      <p className="mt-6 max-w-[64ch] text-14 leading-relaxed text-tx3">
        {t('info.about.credit')}
      </p>
    </>
  )
}

/**
 * Settings as two panes: the sections on the left, one section's detail on the
 * right. The flat version put twelve read-only technical fields in front of the
 * three things anyone actually changes; here those fields live in Advanced and
 * a new setting costs a row in its own pane rather than another screenful.
 */
export function SettingsPanel({
  pane,
  onPane,
  onRefresh,
  onEditProvider,
  onNewGuide,
  onLanguage,
  onUpdateCheck,
  watchHistory,
  reminders
}: SettingsPanelProps): React.JSX.Element {
  const t = useT()
  const lang = useLang()
  const status = useAsync<ProviderStatus>(() => window.elembi.iptv.status(), [])
  const config = useAsync<AppConfig>(() => window.elembi.app.config(), [])
  /* Read once the status has answered, from the answer it kept: Settings sends nothing of its own. */
  const account = useAsync<LineAccount | null>(() => window.elembi.iptv.lineAccount(), [status.data])
  const failed = !status.loading && !status.data?.ok
  const toast = useToast()

  const share = (): void => {
    window.elembi.app
      .copyText(t('set.shareMessage', { url: `${SITE}/` }))
      .then((copied) => {
        if (copied) toast(t('set.shareCopied'))
      })
      .catch((error: unknown) => console.warn('[settings] could not copy the share text:', error))
  }

  return (
    <div className="shell px-[var(--pad)] pt-[calc(var(--u)*16)] pb-[calc(var(--u)*96)]">
      <h1 className="page-title">{t('shell.settings')}</h1>
      <div className="mt-[calc(var(--u)*28)] grid gap-[calc(var(--u)*48)] md:grid-cols-[calc(var(--u)*440)_1fr]">
        <nav aria-label={t('shell.settings')} className="flex flex-col self-start">
          {NAV.map((section) => (
            <div key={section.group} className="flex flex-col">
              <RailGroup>{t(section.group)}</RailGroup>
              {section.items
                .filter((item) => item.id !== 'updates' || !config.data?.store)
                .map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onPane(item.id)}
                    aria-current={pane === item.id}
                    className={`${RAIL_ITEM} ${pane === item.id ? 'bg-white/18' : ''}`}
                  >
                    <span className="min-w-0 flex-1">{t(item.label)}</span>
                    {/* The lamp shows a failure without opening the pane. */}
                    {item.id === 'provider' && !status.loading ? (
                      <span
                        className={`h-[max(7px,calc(var(--u)*9))] w-[max(7px,calc(var(--u)*9))] shrink-0 rounded-full ${failed ? 'bg-live' : 'bg-score'}`}
                        aria-label={failed ? t('shell.providerDown') : t('shell.providerOk')}
                      />
                    ) : null}
                  </button>
                ))}
            </div>
          ))}

          <RailGroup>{t('set.group.about')}</RailGroup>
          <button type="button" onClick={() => onPane('about')} aria-current={pane === 'about'} className={`${RAIL_ITEM} ${pane === 'about' ? 'bg-white/18' : ''}`}>
            <span className="min-w-0 flex-1">Elembi IPTV</span>
            <span className="text-12 font-medium text-white/55 tabular-nums">{config.data?.version ?? ''}</span>
          </button>
          <RailLink href={rateUrl(config.data)} label={t('set.rate')} />
          <button type="button" onClick={share} className={RAIL_ITEM}>
            <span className="min-w-0 flex-1">{t('set.share')}</span>
          </button>
          <RailLink href={`${SITE}/`} label={t('set.website')} value="elembi.com" />

          <RailGroup>{t('set.group.maker')}</RailGroup>
          {MAKER_LINKS.map((link) => (
            <RailLink key={link.href} href={link.href} label={link.label} value={link.value} />
          ))}

          <RailGroup>{t('set.group.legal')}</RailGroup>
          {LEGAL_LINKS.map((link) => (
            <RailLink key={link.href} href={link.href} label={t(link.label)} />
          ))}
        </nav>

          <div className="min-w-0">
            {status.loading && pane === 'provider' ? (
              <p className="text-14 font-medium text-tx3">{t('set.connecting')}</p>
            ) : pane === 'provider' ? (
              <ProviderPane t={t} status={status.data} account={account.data} config={config.data} onRefresh={onRefresh} onEditProvider={onEditProvider} onNewGuide={onNewGuide} />
            ) : pane === 'language' ? (
              <LanguagePane t={t} lang={lang} config={config.data} onLanguage={onLanguage} />
            ) : pane === 'reminders' ? (
              <RemindersPane {...reminders} />
            ) : pane === 'history' ? (
              <HistoryPane t={t} watchHistory={watchHistory} />
            ) : pane === 'updates' ? (
              <UpdatesPane t={t} config={config.data} onUpdateCheck={onUpdateCheck} />
            ) : pane === 'advanced' ? (
              <AdvancedPane t={t} status={status.data} onRefresh={onRefresh} />
            ) : (
              <AboutPane t={t} config={config.data} />
            )}
          </div>
      </div>
    </div>
  )
}
