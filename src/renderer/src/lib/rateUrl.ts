import type { AppConfig } from '@shared/types'

const APP_STORE_ID = '6841536893'
const MS_STORE_ID = '9PNP7WLC74WX'

/** Where "Uygulamayı puanla" goes: the review page of the store this copy came from, else the closest one there is. */
export function rateUrl(config: Pick<AppConfig, 'store' | 'platform'> | null): string {
  if (config?.store === 'mas') return `macappstore://apps.apple.com/app/id${APP_STORE_ID}?action=write-review`
  if (config?.store === 'msstore') return `ms-windows-store://review/?ProductId=${MS_STORE_ID}`
  /* process.platform, as main reports it. */
  if (config?.platform === 'darwin') return `https://apps.apple.com/app/id${APP_STORE_ID}?action=write-review`
  if (config?.platform === 'win32') return `https://apps.microsoft.com/detail/${MS_STORE_ID}`
  return 'https://github.com/zavaremre/elembi-desktop'
}
