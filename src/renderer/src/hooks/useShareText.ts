import { useToast } from '@/components/toast/ToastContext'
import { useT } from '@/i18n'

/** The clipboard bridge refuses more than 2000 characters; a long plot is cut before it reaches that. */
const MAX_LENGTH = 1500

const shortened = (text: string): string =>
  text.length > MAX_LENGTH ? `${text.slice(0, MAX_LENGTH).trimEnd()}…` : text

/**
 * Sharing on a computer: the text goes to the clipboard, ready to paste into a chat. No link to the title, as on
 * the phones: the app has no page of its own, and its titles belong to this viewer's provider. Only a picture of the
 * gallery carries a link, to the picture itself on TMDB.
 */
export function useShareText(): (text: string) => void {
  const t = useT()
  const toast = useToast()
  return (text) => {
    window.elembi.app
      .copyText(shortened(text))
      .then((copied) => {
        if (copied) toast(t('share.copied'))
      })
      .catch((error: unknown) => console.warn('[share] could not copy the text:', error))
  }
}
