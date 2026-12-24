// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CatalogueFact, CatalogueFactsUpdate, Genre, VodItem } from '@shared/types'

const DRAMA = 18
const COMEDY = 35

const GENRES: Genre[] = [
  { id: DRAMA, name: 'Dram', kind: 'movie' },
  { id: COMEDY, name: 'Komedi', kind: 'movie' },
  { id: DRAMA, name: 'Dram', kind: 'tv' }
]

const film = (id: number, patch: Partial<VodItem> = {}): VodItem => ({
  id,
  kind: 'vod',
  name: `Film ${id}`,
  cover: null,
  rating: null,
  group: 'Paket A',
  country: null,
  audio: null,
  added: id,
  ...patch
})
const fact = (genres: number[] | null, year: number | null = null, originalLanguage: string | null = ''): CatalogueFact => ({
  tmdbId: null,
  genres,
  year,
  budget: null,
  originalLanguage
})

const FILMS = [
  film(1, { name: 'Uzak Kıyı', rating: 8.1 }),
  film(2, { name: 'Zirve', rating: 5.2 }),
  film(3, { name: 'Bilinmeyen' }),
  film(4, { name: 'Gece Örneği', group: 'Paket B', adult: true })
]

const FACTS: Record<string, CatalogueFact> = {
  'vod-1': fact([DRAMA], 1994),
  'vod-2': fact([COMEDY, DRAMA], 2008),
  'vod-3': fact([])
}

const wantBudgets = vi.fn(async () => true)

interface MountOptions {
  update?: Partial<CatalogueFactsUpdate>
  /** What the viewer says to "are you over 18?". */
  isOver18?: boolean
  items?: VodItem[]
  page?: { kind: 'vod' | 'series' | 'both'; categories?: string[] }
  lang?: 'tr' | 'en'
}

/** The page on a store of its own: the facts are held for the app's life, and a test must not see another's. */
async function mount({ update = {}, isOver18 = false, items = FILMS, page = { kind: 'vod' }, lang = 'tr' }: MountOptions = {}): Promise<{
  asked: ReturnType<typeof vi.fn>
}> {
  vi.stubGlobal('elembi', {
    art: {
      posters: async () => ({}),
      onChanged: () => () => undefined,
      catalogue: async () => ({ isFull: true, facts: FACTS, state: 'active', ...update }),
      wantBudgets
    }
  })
  vi.resetModules()
  const { ProviderBrowser } = await import('./ProviderBrowser')
  const { AdultGateContext } = await import('@/hooks/useAdultGate')
  const { TitleGroupsContext, useCatalogueGroups } = await import('@/hooks/useTitleGroups')
  const { LanguageProvider } = await import('@/i18n')
  const asked = vi.fn()
  /* As the app does it: the answer is kept, then what was asked for goes on. */
  function AdultGate({ children }: { children: React.ReactNode }): React.JSX.Element {
    const [confirmed, setConfirmed] = useState(false)
    const request = (onConfirmed: () => void): void => {
      asked()
      if (!isOver18) return
      setConfirmed(true)
      onConfirmed()
    }
    return <AdultGateContext.Provider value={{ confirmed, request, revoke: () => setConfirmed(false) }}>{children}</AdultGateContext.Provider>
  }
  function Titles({ children }: { children: React.ReactNode }): React.JSX.Element {
    return <TitleGroupsContext.Provider value={useCatalogueGroups(items, null)}>{children}</TitleGroupsContext.Provider>
  }
  await act(
    async () =>
      void render(
        <LanguageProvider lang={lang}>
          <AdultGate>
            <Titles>
              <ProviderBrowser title="Filmler" items={items} genres={GENRES} loading={false} onPlayVod={vi.fn()} {...page} />
            </Titles>
          </AdultGate>
        </LanguageProvider>
      )
  )
  return { asked }
}

/** The chips row on the page; the open sheet has a list of the same name. */
const genreRow = (): HTMLElement => {
  const row = screen.getAllByRole('group', { name: 'Türler' }).find((group) => !group.closest('[role="dialog"]'))
  if (!row) throw new Error('no genre row on the page')
  return row
}
const chips = (): string[] =>
  within(genreRow())
    .getAllByRole('button')
    .map((button) => button.getAttribute('aria-label') ?? '')
const chip = (name: string): HTMLElement => within(genreRow()).getByRole('button', { name })
const posters = (): string[] =>
  FILMS.map((item) => item.name).filter((name) => screen.queryAllByRole('button', { name: new RegExp(name) }).length > 0)
/** The films' names in the order the page lists them. */
const listed = (): string[] =>
  [...document.querySelectorAll('.card-name')].map((name) => name.textContent ?? '')
/** The red dot on the button that opens the sheet: something in it is chosen. */
const hasDot = (): boolean => screen.getByRole('button', { name: 'Sırala ve filtrele' }).querySelector('i') !== null
const openSheet = (): HTMLElement => {
  fireEvent.click(screen.getByRole('button', { name: 'Sırala ve filtrele' }))
  return screen.getByRole('dialog', { name: 'Sırala ve filtrele' })
}

describe('ProviderBrowser', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        observe(): void {}
        disconnect(): void {}
      }
    )
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe(): void {}
        disconnect(): void {}
      }
    )
    Element.prototype.scrollTo = vi.fn()
    wantBudgets.mockClear()
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('lists TMDB’s genres with counts, and nowhere the provider’s categories', async () => {
    await mount()
    expect(chips()).toEqual(['Tümü, 3 film', 'Dram, 2 film', 'Komedi, 1 film', 'Yetişkin (18+), 1 film'])
    openSheet()
    expect(document.body.textContent).not.toContain('Paket')
  })

  it('shows a genre’s titles, and all of them again when its chip is pressed once more', async () => {
    await mount()
    fireEvent.click(chip('Komedi, 1 film'))
    expect(posters()).toEqual(['Zirve'])
    fireEvent.click(chip('Komedi, 1 film'))
    /* The one TMDB does not know is under "Tümü"; the adult one is not. */
    expect(posters()).toEqual(['Uzak Kıyı', 'Zirve', 'Bilinmeyen'])
  })

  it('writes the year and the genre under a poster', async () => {
    await mount()
    expect(screen.getByText('1994 · Dram')).toBeTruthy()
    expect(screen.getByText('2008 · Komedi')).toBeTruthy()
  })

  it('shows a film the provider lists several times once, and counts it once', async () => {
    const copies = [
      film(1, { name: 'Uzak Kıyı (1994)', group: 'Paket A' }),
      film(2, { name: 'Uzak Kıyı 4K (1994)', group: 'Paket B' }),
      film(3, { name: 'Uzak Kıyı (2015)' })
    ]
    await mount({
      items: copies,
      update: { facts: { 'vod-1': fact([DRAMA], 1994), 'vod-2': fact([DRAMA], 1994), 'vod-3': fact([DRAMA], 2015) } }
    })
    expect(chips()).toEqual(['Tümü, 2 film', 'Dram, 2 film'])
    expect(screen.getAllByText('1994 · Dram')).toHaveLength(1)
    expect(screen.getAllByText('2015 · Dram')).toHaveLength(1)
  })

  it('says how far the genres are while they are looked up', async () => {
    await mount({ update: { facts: { ...FACTS, 'vod-3': fact(null) } } })
    expect(screen.getByText('Türler hazırlanıyor · %66')).toBeTruthy()
  })

  it('says nothing once every title is answered for', async () => {
    await mount()
    expect(screen.queryByText(/hazırlanıyor/)).toBeNull()
  })

  describe('adult titles', () => {
    it('asks the over-18 question and changes nothing until it is answered', async () => {
      const { asked } = await mount()
      fireEvent.click(chip('Yetişkin (18+), 1 film'))
      expect(asked).toHaveBeenCalledTimes(1)
      expect(posters()).toEqual(['Uzak Kıyı', 'Zirve', 'Bilinmeyen'])
      expect(chip('Tümü, 3 film').getAttribute('aria-pressed')).toBe('true')
    })

    it('shows them alone once it is answered', async () => {
      await mount({ isOver18: true })
      fireEvent.click(chip('Yetişkin (18+), 1 film'))
      expect(posters()).toEqual(['Gece Örneği'])
    })

    it('offers no such choice where the panel has none', async () => {
      await mount({ items: FILMS.filter((item) => !item.adult) })
      expect(chips()).toEqual(['Tümü, 3 film', 'Dram, 2 film', 'Komedi, 1 film'])
    })
  })

  describe('the sheet', () => {
    it('narrows the page to a run of years, leaving a title without one out', async () => {
      await mount()
      const sheet = openSheet()
      await act(async () => void fireEvent.change(within(sheet).getByRole('slider', { name: 'Başlangıç yılı' }), { target: { value: '2000' } }))
      expect(posters()).toEqual(['Zirve'])
      expect(within(sheet).getByRole('button', { name: '1 sonucu göster' })).toBeTruthy()
      expect(chips().slice(0, 3)).toEqual(['Tümü, 1 film', 'Dram, 1 film', 'Komedi, 1 film'])
      fireEvent.click(within(sheet).getByRole('button', { name: 'Sıfırla' }))
      expect(posters()).toEqual(['Uzak Kıyı', 'Zirve', 'Bilinmeyen'])
    })

    it('offers each order both ways', async () => {
      await mount()
      const sheet = openSheet()
      const ways = (): string[] =>
        within(within(sheet).getByRole('group', { name: 'Sıralama yönü' }))
          .getAllByRole('button')
          .map((button) => `${button.textContent}${button.getAttribute('aria-pressed') === 'true' ? '*' : ''}`)
      fireEvent.click(within(sheet).getByRole('button', { name: 'Eklenme tarihi' }))
      expect(ways()).toEqual(['En yeni*', 'En eski'])
      fireEvent.click(within(sheet).getByRole('button', { name: 'Puan' }))
      expect(ways()).toEqual(['En yüksek*', 'En düşük'])
      fireEvent.click(within(sheet).getByRole('button', { name: 'Ad' }))
      expect(ways()).toEqual(['A-Z*', 'Z-A'])
      fireEvent.click(within(sheet).getByRole('button', { name: 'Z-A' }))
      expect(ways()).toEqual(['A-Z', 'Z-A*'])
    })

    it('opens on "Hepsi", the newest first and no way to turn it, and comes back to it', async () => {
      await mount()
      const sheet = openSheet()
      const order = within(sheet).getByRole('group', { name: 'Sırala' })
      const chosen = (): (string | null)[] =>
        within(order)
          .getAllByRole('button', { pressed: true })
          .map((button) => button.textContent)
      const names = within(order).getAllByRole('button').map((button) => button.textContent)
      expect(names).toEqual(['Hepsi', 'Eklenme tarihi', 'Puan', 'Ad', 'Bütçe'])
      expect(chosen()).toEqual(['Hepsi'])
      expect(listed()).toEqual(['Bilinmeyen', 'Zirve', 'Uzak Kıyı'])
      expect(hasDot()).toBe(false)

      /* The same list, but the viewer asked for it: it counts as an order and can be turned round. */
      fireEvent.click(within(order).getByRole('button', { name: 'Eklenme tarihi' }))
      expect(chosen()).toEqual(['Eklenme tarihi', 'En yeni'])
      expect(listed()).toEqual(['Bilinmeyen', 'Zirve', 'Uzak Kıyı'])
      expect(hasDot()).toBe(true)
      fireEvent.click(within(order).getByRole('button', { name: 'En eski' }))
      expect(listed()).toEqual(['Uzak Kıyı', 'Zirve', 'Bilinmeyen'])

      fireEvent.click(within(order).getByRole('button', { name: 'Hepsi' }))
      expect(chosen()).toEqual(['Hepsi'])
      expect(hasDot()).toBe(false)

      fireEvent.click(within(order).getByRole('button', { name: 'Puan' }))
      fireEvent.click(within(sheet).getByRole('button', { name: 'Sıfırla' }))
      expect(chosen()).toEqual(['Hepsi'])
      expect(listed()).toEqual(['Bilinmeyen', 'Zirve', 'Uzak Kıyı'])
      expect(hasDot()).toBe(false)
    })

    it('has the budgets fetched only when that order is picked, and says how far they are', async () => {
      await mount()
      const sheet = openSheet()
      expect(wantBudgets).not.toHaveBeenCalled()
      fireEvent.click(within(sheet).getByRole('button', { name: 'Bütçe' }))
      expect(wantBudgets).toHaveBeenCalledTimes(1)
      expect(within(sheet).getByText('Bütçeler getiriliyor · %0')).toBeTruthy()
    })

    it('shows what each film cost while the list goes by it, and only then', async () => {
      await mount({
        update: { facts: { 'vod-1': { ...fact([DRAMA], 1994), budget: 60_000 }, 'vod-2': { ...fact([COMEDY], 2008), budget: 0 }, 'vod-3': fact([]) } }
      })
      const lines = (): (string | null)[] => [...document.querySelectorAll('.card-name')].map((name) => name.parentElement?.lastElementChild?.textContent ?? null)
      const sheet = openSheet()
      expect(document.body.textContent).not.toContain('60 bin $')
      fireEvent.click(within(sheet).getByRole('button', { name: 'Bütçe' }))
      /* Nothing under the one that is still being asked about, on a line kept for it. */
      expect(listed()).toEqual(['Uzak Kıyı', 'Bilinmeyen', 'Zirve'])
      expect(lines()).toEqual(['60 bin $', '\u00a0', 'Bütçe bilinmiyor'])
      expect(screen.getByRole('button', { name: /Uzak Kıyı.*1994 · Dram 60 bin \$/ })).toBeTruthy()
      fireEvent.click(within(sheet).getByRole('button', { name: 'Hepsi' }))
      expect(document.body.textContent).not.toMatch(/bin \$|Bütçe bilinmiyor/)
    })

    it('has no budget order for series, nor where TMDB is not asked', async () => {
      await mount({ page: { kind: 'series' }, items: [film(9, { kind: 'series', name: 'Dizi' })] })
      expect(within(openSheet()).queryByRole('button', { name: 'Bütçe' })).toBeNull()
      cleanup()
      await mount({ update: { state: 'off' } })
      expect(within(openSheet()).queryByRole('button', { name: 'Bütçe' })).toBeNull()
    })
  })

  describe('domestic and foreign', () => {
    /* The provider files the first two under the same country: that says whose catalogue they are in, not where they were made. */
    const MADE = [
      film(1, { name: 'Uzak Kıyı', country: 'Türkiye' }),
      film(2, { name: 'Zirve', country: 'Türkiye' }),
      film(3, { name: 'Bilinmeyen' }),
      film(4, { name: 'Gece Örneği', adult: true })
    ]
    const languages = { 'vod-1': fact([DRAMA], 1994, 'tr'), 'vod-2': fact([COMEDY, DRAMA], 2008, 'en'), 'vod-3': fact([]) }
    const origins = (sheet: HTMLElement): HTMLElement => within(sheet).getByRole('group', { name: /^Yapım/ })
    const choose = (sheet: HTMLElement, name: RegExp): void => void fireEvent.click(within(origins(sheet)).getByRole('radio', { name }))
    const offered = (sheet: HTMLElement): (string | null)[] =>
      within(origins(sheet))
        .getAllByRole('radio')
        .map((radio) => radio.closest('label')?.textContent ?? null)

    it('lists the titles made in Turkish, and the others, whatever country the provider files them under', async () => {
      await mount({ items: MADE, update: { facts: languages } })
      const sheet = openSheet()
      expect(offered(sheet)).toEqual(['Tümü', 'Yerli1', 'Yabancı1'])
      choose(sheet, /Yerli/)
      expect(posters()).toEqual(['Uzak Kıyı'])
      expect(hasDot()).toBe(true)
      expect(chips()).toEqual(['Tümü, 1 film', 'Dram, 1 film', 'Yetişkin (18+), 1 film'])
      choose(sheet, /Yabancı/)
      expect(posters()).toEqual(['Zirve'])
      fireEvent.click(within(sheet).getByRole('button', { name: 'Sıfırla' }))
      expect(posters()).toEqual(['Uzak Kıyı', 'Zirve', 'Bilinmeyen'])
      expect(hasDot()).toBe(false)
    })

    it('counts what the other choices leave', async () => {
      await mount({ items: MADE, update: { facts: languages } })
      fireEvent.click(chip('Komedi, 1 film'))
      choose(openSheet(), /Yerli/)
      expect(posters()).toEqual([])
      expect(chips()).toEqual(['Tümü, 1 film', 'Dram, 1 film', 'Komedi, 0 film', 'Yetişkin (18+), 1 film'])
    })

    it('says how far the lookup is, on the page too once one of them is chosen', async () => {
      await mount({ items: MADE, update: { facts: { ...languages, 'vod-2': fact([COMEDY], 2008, null) } } })
      const notes = (): number => screen.queryAllByText('Yerli yapımlar ayrılıyor · %66').length
      const sheet = openSheet()
      expect(notes()).toBe(1)
      choose(sheet, /Yerli/)
      expect(notes()).toBe(2)
    })

    it('leaves the adult titles whole, as nobody is asked where they were made', async () => {
      await mount({ items: MADE, update: { facts: languages }, isOver18: true })
      const sheet = openSheet()
      choose(sheet, /Yerli/)
      fireEvent.click(chip('Yetişkin (18+), 1 film'))
      expect(posters()).toEqual(['Gece Örneği'])
      expect(within(sheet).queryByRole('group', { name: 'Yapım' })).toBeNull()
    })

    it('is not offered in English, nor where TMDB is not asked', async () => {
      await mount({ items: MADE, update: { facts: languages }, lang: 'en' })
      fireEvent.click(screen.getByRole('button', { name: 'Sort and filter' }))
      expect(screen.queryByRole('group', { name: 'Origin' })).toBeNull()
      cleanup()
      await mount({ items: MADE, update: { facts: languages, state: 'off' } })
      expect(within(openSheet()).queryByRole('group', { name: 'Yapım' })).toBeNull()
    })
  })

  it('keeps a platform’s page to its own titles, films and series under the same genres', async () => {
    const items = [
      film(1, { group: 'Platform' }),
      film(2, { group: 'Başka' }),
      film(1, { kind: 'series', name: 'Dizi 1', group: 'Platform' })
    ]
    await mount({
      items,
      page: { kind: 'both', categories: ['Platform'] },
      update: { facts: { ...FACTS, 'series-1': fact([DRAMA], 2020) } }
    })
    expect(chips()).toEqual(['Tümü, 2 içerik', 'Dram, 2 içerik'])
  })
})
