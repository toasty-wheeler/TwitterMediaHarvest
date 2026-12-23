/**
 * @jest-environment jsdom
 */
import {
  HIDE_NATIVE_ATTR,
  KEEP_ATTR,
  MenuHover,
  SHARE_ITEM_ATTR,
  buildShareItem,
  findCopyLinkItem,
  findMenuBackdrop,
  findStatusRefForTrigger,
  hideNativeItems,
  isPaintedColor,
  menuHoverFor,
} from './shareMenuDom'

const menuHtml = (labels: string[]) => `
  <div role="menu">
    ${labels
      .map(
        label => `
      <div role="menuitem" data-testid="item">
        <div><svg><path d="M0"></path></svg></div>
        <div><div><span>${label}</span></div></div>
      </div>`
      )
      .join('')}
  </div>`

const mount = (html: string) => {
  document.body.innerHTML = html
  return document.body.firstElementChild as HTMLElement
}

describe('findStatusRefForTrigger', () => {
  it('uses the timestamp link of the tweet that owns the button', () => {
    mount(`
      <article>
        <a href="/other/status/999"><span>quoted</span></a>
        <a href="/someone/status/123"><time>1h</time></a>
        <button data-testid="share"></button>
      </article>`)
    const trigger = document.querySelector('[data-testid="share"]')!

    expect(findStatusRefForTrigger(trigger)).toEqual({
      screenName: 'someone',
      tweetId: '123',
    })
  })

  it('falls back to the page url outside an article', () => {
    mount(`<div><button data-testid="share"></button></div>`)
    const trigger = document.querySelector('[data-testid="share"]')!

    expect(
      findStatusRefForTrigger(trigger, 'https://x.com/viewer/status/55/photo/1')
    ).toEqual({ screenName: 'viewer', tweetId: '55' })
  })
})

describe('findCopyLinkItem', () => {
  it.each([
    { name: 'english', labels: ['Bookmark', 'Copy link', 'Share via…'] },
    { name: 'german', labels: ['Lesezeichen', 'Link kopieren'] },
    { name: 'japanese', labels: ['ブックマーク', 'リンクをコピー'] },
  ])('finds it in $name', ({ labels }) => {
    const menu = mount(menuHtml(labels))
    expect(findCopyLinkItem(menu)?.textContent?.trim()).toBe(
      labels.find(l => l !== labels[0])
    )
  })

  it('returns undefined when there is no such item', () => {
    const menu = mount(menuHtml(['Bookmark', 'Share via…']))
    expect(findCopyLinkItem(menu)).toBeUndefined()
  })
})

describe('buildShareItem', () => {
  it('clones the template with a new label and no X state', () => {
    const menu = mount(menuHtml(['Copy link']))
    const template = menu.querySelector<HTMLElement>('[role="menuitem"]')!

    const item = buildShareItem(template, 'Copy FxTwitter link', 'fxtwitter')!

    expect(item.textContent?.trim()).toBe('Copy FxTwitter link')
    expect(item.getAttribute(SHARE_ITEM_ATTR)).toBe('fxtwitter')
    expect(item.hasAttribute('data-testid')).toBe(false)
    expect(item.querySelector('svg')).not.toBeNull()
    expect(template.textContent?.trim()).toBe('Copy link')
  })
})

describe('hideNativeItems', () => {
  const setup = () => {
    const menu = mount(menuHtml(['Copy link', 'Share via…', 'Bookmark']))
    const ours = menu.firstElementChild!.cloneNode(true) as HTMLElement
    ours.setAttribute(SHARE_ITEM_ATTR, 'fxtwitter')
    menu.append(ours)
    const items = [...menu.querySelectorAll<HTMLElement>('[role="menuitem"]')]
    return { menu, items, ours }
  }
  const visibleLabels = (menu: Element) =>
    [...menu.querySelectorAll<HTMLElement>('[role="menuitem"]')]
      .filter(item => item.style.getPropertyValue('display') !== 'none')
      .map(item =>
        item.hasAttribute(SHARE_ITEM_ATTR) ? 'ours' : item.textContent!.trim()
      )

  it.each([
    { name: "all of X's items", keep: undefined, expected: ['ours'] },
    {
      name: 'all but the kept item',
      keep: 0,
      expected: ['Copy link', 'ours'],
    },
  ])('hides $name and leaves ours', ({ keep, expected }) => {
    const { menu, items } = setup()

    hideNativeItems(menu, keep === undefined ? undefined : items[keep])

    expect(visibleLabels(menu)).toEqual(expected)
  })
})

describe('hideNativeItems marks', () => {
  it('the menu, so items X adds later are hidden too', () => {
    const menu = mount(menuHtml(['Copy link', 'Share via…']))
    const keep = menu.querySelector('[role="menuitem"]')!

    hideNativeItems(menu, keep)

    expect(menu.hasAttribute(HIDE_NATIVE_ATTR)).toBeTrue()
    expect(keep.hasAttribute(KEEP_ATTR)).toBeTrue()
  })
})

describe('findMenuBackdrop', () => {
  it.each([
    {
      name: "X's backdrop beside the menu",
      html: `<div id="layers"><div class="layer">
          <div class="backdrop"></div>
          <div class="pos"><div role="menu"></div></div>
        </div></div>`,
      expected: 'backdrop',
    },
    {
      name: 'nothing when the menu is alone in its layer',
      html: `<div id="layers"><div class="other"></div><div role="menu"></div></div>`,
      expected: undefined,
    },
    {
      name: 'nothing outside #layers',
      html: `<div><div class="x"></div><div role="menu"></div></div>`,
      expected: undefined,
    },
  ])('finds $name', ({ html, expected }) => {
    mount(html)
    const menu = document.querySelector('[role="menu"]')!

    expect(findMenuBackdrop(menu)?.className).toBe(expected)
  })
})

describe('menuHoverFor', () => {
  it.each([
    { theme: 'Light', bg: 'rgb(255, 255, 255)', expected: MenuHover.Light },
    { theme: 'Dim', bg: 'rgb(21, 32, 43)', expected: MenuHover.Dim },
    { theme: 'Lights out', bg: 'rgb(0, 0, 0)', expected: MenuHover.LightsOut },
    { theme: 'unknown', bg: 'rgba(0, 0, 0, 0)', expected: MenuHover.Light },
  ])("uses X's $theme hover colour", ({ bg, expected }) => {
    expect(menuHoverFor(bg)).toBe(expected)
  })
})

describe('isPaintedColor', () => {
  it.each([
    { color: 'rgba(0, 0, 0, 0)', expected: false },
    { color: '', expected: false },
    { color: 'rgb(22, 24, 28)', expected: true },
    { color: 'rgba(15, 20, 25, 0.1)', expected: true },
  ])('$color paints: $expected', ({ color, expected }) => {
    expect(isPaintedColor(color)).toBe(expected)
  })
})
