import { useAsync } from '@/hooks/useAsync'
import { useT } from '@/i18n'
import { NoticeGlyph } from '../NoticeCard'

/**
 * Only ever on Linux: the macOS and Windows packages carry ffmpeg. It is the one fault in Settings with something for
 * the viewer to do outside the app, so it stands right under the connection.
 */
export function MissingFfmpegNotice(): React.JSX.Element | null {
  const t = useT()
  const ffmpeg = useAsync<boolean>(() => window.elembi.media.available(), [])
  if (ffmpeg.loading || ffmpeg.data !== false) return null
  return (
    <div className="settings-card mt-3 flex items-center gap-5 px-5 py-4">
      <NoticeGlyph icon="alert" />
      <div className="min-w-0">
        <p className="text-16 leading-6 font-[550]">{t('set.adv.ffmpegTitle')}</p>
        <p className="text-14 leading-5 font-[450] text-tx3">{t('set.adv.ffmpegNote')}</p>
      </div>
    </div>
  )
}
