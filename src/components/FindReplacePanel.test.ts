import { afterEach, describe, expect, it } from 'vitest'
import { App, createApp, h, nextTick } from 'vue'
import { createVuetify } from 'vuetify'
import { createI18n } from 'vue-i18n'
import { Editor } from '@tiptap/vue-3'
import Tiptapify from '@tiptapify/components/Tiptapify.vue'
import { messages } from '@tiptapify/i18n'

// jsdom has no `visualViewport` nor `ResizeObserver`; Vuetify's overlays read them
if (!('visualViewport' in globalThis)) {
  ;(globalThis as Record<string, unknown>).visualViewport = {
    scale: 1, offsetLeft: 0, offsetTop: 0, addEventListener: () => {}, removeEventListener: () => {},
  }
}
if (!('ResizeObserver' in globalThis)) {
  ;(globalThis as Record<string, unknown>).ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
}

// jsdom has no layout: focusing the editor and showing a result scroll to them
if (!Range.prototype.getClientRects) {
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList
  Range.prototype.getBoundingClientRect = () => new DOMRect()
}
if (!Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = () => {}
}

let app: App | null = null

async function flush() {
  for (let i = 0; i < 8; i++) {
    await nextTick()
  }
}

// setSearchTerm is debounced (250 ms by default)
const waitForSearch = () => new Promise(resolve => setTimeout(resolve, 300))

async function mountEditor(content: string, props: Record<string, unknown> = {}) {
  let editor: Editor | null = null

  app = createApp({
    setup: () => () => h(Tiptapify, {
      content,
      ...props,
      onEditorReady: (options: { editor: Editor }) => { editor = options.editor },
    }),
  })
  app.use(createVuetify())
  app.use(createI18n({ legacy: false, locale: 'en', fallbackLocale: 'en', messages }))
  app.mount(document.body.appendChild(document.createElement('div')))

  // The editor is created asynchronously: wait for its editor-ready
  for (let i = 0; i < 50 && !editor; i++) {
    await new Promise(resolve => setTimeout(resolve, 20))
  }
  await flush()

  return editor! as Editor
}

// Tiptap focuses the view on the next frame
async function focusEditor(editor: Editor, selection?: { from: number, to: number }) {
  const chain = editor.chain().focus()
  ;(selection ? chain.setTextSelection(selection) : chain).run()
  await new Promise(resolve => setTimeout(resolve, 50))
}

function pressCtrlF(target: EventTarget = window) {
  const event = new KeyboardEvent('keydown', { key: 'f', code: 'KeyF', ctrlKey: true, bubbles: true, cancelable: true })
  target.dispatchEvent(event)

  return event
}

async function typeInto(selector: string, value: string) {
  const input = document.querySelector<HTMLInputElement>(`${selector} input`)!
  input.value = value
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await flush()
}

const panel = () => document.querySelector('.tiptapify-find-replace')

afterEach(() => {
  app?.unmount()
  app = null
  document.body.innerHTML = ''
})

describe('find and replace panel', () => {
  it('opens on Ctrl/Cmd+F in the focused editor, with the selected words to look for', async () => {
    const editor = await mountEditor('<p>one two one</p>')
    await focusEditor(editor, { from: 1, to: 4 })

    const event = pressCtrlF()
    await flush()

    expect(event.defaultPrevented).toBe(true)
    expect(panel()).not.toBeNull()
    expect(document.querySelector<HTMLInputElement>('.tiptapify-find-replace-find input')!.value).toBe('one')

    await waitForSearch()
    await flush()
    expect(editor.storage.findAndReplace.results).toHaveLength(2)
    expect(document.querySelectorAll('.tiptap .find-and-replace-result')).toHaveLength(2)
  })

  it('leaves Ctrl/Cmd+F to the browser when the editor is neither focused nor under the mouse', async () => {
    await mountEditor('<p>text</p>')

    const event = pressCtrlF()
    await flush()

    expect(event.defaultPrevented).toBe(false)
    expect(panel()).toBeNull()
  })

  it('replaces the matches and forgets them once closed', async () => {
    const editor = await mountEditor('<p>a-b-c</p>')
    await focusEditor(editor)
    pressCtrlF()
    await flush()

    await typeInto('.tiptapify-find-replace-find', '-')
    await waitForSearch()
    await typeInto('.tiptapify-find-replace-replace', ' – ')
    document.querySelector<HTMLButtonElement>('.tiptapify-find-replace-all')!.click()
    await flush()

    expect(editor.getText()).toBe('a – b – c')

    panel()!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await flush()

    expect(panel()).toBeNull()
    expect(editor.storage.findAndReplace.results).toHaveLength(0)
  })

  it('hides the replace row in a read-only editor and is not there at all when turned off', async () => {
    const editor = await mountEditor('<p>text</p>')
    await focusEditor(editor)
    editor.setEditable(false)
    pressCtrlF()
    await flush()

    expect(panel()).not.toBeNull()
    expect(document.querySelector('.tiptapify-find-replace-replace')).toBeNull()

    app?.unmount()
    document.body.innerHTML = ''

    const disabled = await mountEditor('<p>text</p>', { findReplace: false })
    await focusEditor(disabled)
    const event = pressCtrlF()
    await flush()

    expect(event.defaultPrevented).toBe(false)
    expect(panel()).toBeNull()
  })
})
