<script setup lang="ts">
import * as mdi from '@mdi/js'
import { Editor } from '@tiptap/vue-3'
import { currentResultClass } from '@tiptap/extension-find-and-replace'
import { computed, inject, nextTick, onBeforeUnmount, onMounted, Ref, ref, watch } from 'vue'
import { ComposerTranslation } from 'vue-i18n'

// Find and replace in the text: Ctrl/Cmd+F opens it in the editor under the mouse, or in the focused one;
// elsewhere on the page the browser's own search stays
const props = defineProps<{
  // The editor frame the panel floats in
  frame: HTMLElement | null
}>()

const editor = inject('tiptapifyEditor') as Ref<Editor | undefined>
const scrollContainer = inject<Ref<HTMLElement | null>>('tiptapifyScrollContainer', ref(null))
const { t } = inject('tiptapifyI18n') as { t: ComposerTranslation }

const isOpen = ref(false)
const panelTop = ref(0)

const searchTerm = ref('')
const replaceTerm = ref('')
const caseSensitive = ref(false)
const wholeWord = ref(false)
const useRegex = ref(false)

const total = ref(0)
const currentIndex = ref<number | null>(null)
const isEditable = ref(true)

const findInput = ref<{ focus: () => void, select: () => void } | null>(null)

const hasResults = computed(() => total.value > 0)

const counter = computed(() => {
  if (!searchTerm.value) {
    return ''
  }

  if (!total.value) {
    return t('findReplace.noResults')
  }

  return currentIndex.value === null ? String(total.value) : `${currentIndex.value + 1} / ${total.value}`
})

function sync() {
  const storage = editor.value?.storage.findAndReplace

  total.value = storage?.results.length ?? 0
  currentIndex.value = storage?.currentIndex ?? null
  isEditable.value = editor.value?.isEditable ?? false
}

watch(editor, (current, previous) => {
  previous?.off('transaction', sync)
  current?.on('transaction', sync)
  sync()
}, { immediate: true })

watch(searchTerm, value => editor.value?.commands.setSearchTerm(value))
watch(replaceTerm, value => editor.value?.commands.setReplaceTerm(value))
watch(caseSensitive, value => editor.value?.commands.setCaseSensitive(value))
watch(wholeWord, value => editor.value?.commands.setWholeWord(value))
watch(useRegex, value => editor.value?.commands.setUseRegex(value))

/** The result the panel stands on, in view in the scrolled text */
async function revealCurrent() {
  await nextTick()

  editor.value?.view.dom.querySelector(`.${currentResultClass}`)?.scrollIntoView({ block: 'nearest' })
}

async function open() {
  const current = editor.value
  if (!current) {
    return
  }

  // The selected words are what is looked for, as in the browser search
  const { from, to, empty } = current.state.selection
  const selected = empty ? '' : current.state.doc.textBetween(from, to, ' ')
  if (selected && !selected.includes('\n') && selected.length <= 200) {
    searchTerm.value = selected
  }

  panelTop.value = (scrollContainer.value?.offsetTop ?? 0) + 8
  sync()
  isOpen.value = true
  current.commands.setSearchTerm(searchTerm.value)

  await nextTick()
  findInput.value?.focus()
  findInput.value?.select()
}

function close() {
  isOpen.value = false
  editor.value?.chain().clearSearch().focus().run()
}

function go(direction: 1 | -1) {
  if (direction === 1) {
    editor.value?.commands.goToNextResult()
  } else {
    editor.value?.commands.goToPreviousResult()
  }
  void revealCurrent()
}

function replace() {
  editor.value?.commands.replace()
  void revealCurrent()
}

function replaceAll() {
  editor.value?.commands.replaceAll()
}

/** The editor the shortcut is meant for: the one under the mouse, else the focused one when no other is under it */
function isShortcutTarget(): boolean {
  const frame = props.frame
  if (!frame || !editor.value) {
    return false
  }

  if (frame.matches(':hover')) {
    return true
  }

  // The focus is in the text or in the open panel itself
  return frame.contains(document.activeElement) && !document.querySelector('.tiptapify-frame:hover')
}

function onWindowKeydown(event: KeyboardEvent) {
  if (!(event.ctrlKey || event.metaKey) || event.altKey || event.code !== 'KeyF' || !isShortcutTarget()) {
    return
  }

  event.preventDefault()
  event.stopPropagation()
  void open()
}

function onFindKeydown(event: KeyboardEvent) {
  if (event.key === 'Enter') {
    event.preventDefault()
    go(event.shiftKey ? -1 : 1)
  }
}

function onReplaceKeydown(event: KeyboardEvent) {
  if (event.key === 'Enter') {
    event.preventDefault()
    replace()
  }
}

onMounted(() => window.addEventListener('keydown', onWindowKeydown, true))

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onWindowKeydown, true)
  editor.value?.off('transaction', sync)
})

defineExpose({ open, close })
</script>

<template>
  <VCard
    v-if="isOpen"
    class="tiptapify-find-replace"
    elevation="8"
    :style="{ top: `${panelTop}px` }"
    @keydown.esc.stop.prevent="close"
  >
    <VCardText class="d-flex flex-column ga-2 pa-3">
      <div class="d-flex align-center ga-1">
        <VTextField
          ref="findInput"
          v-model="searchTerm"
          :placeholder="t('findReplace.find')"
          :prepend-inner-icon="`mdiSvg:${mdi.mdiMagnify}`"
          density="compact"
          variant="outlined"
          hide-details
          autocomplete="off"
          class="tiptapify-find-replace-find"
          @keydown="onFindKeydown"
        >
          <template #append-inner>
            <span class="text-caption text-medium-emphasis text-no-wrap tiptapify-find-replace-counter">{{ counter }}</span>
          </template>
        </VTextField>

        <VBtn
          icon
          size="32"
          variant="text"
          :active="caseSensitive"
          :color="caseSensitive ? 'primary' : undefined"
          :title="t('findReplace.caseSensitive')"
          @click="caseSensitive = !caseSensitive"
        >
          <VIcon :icon="`mdiSvg:${mdi.mdiFormatLetterCase}`" size="20" />
        </VBtn>
        <VBtn
          icon
          size="32"
          variant="text"
          :active="wholeWord"
          :disabled="useRegex"
          :color="wholeWord ? 'primary' : undefined"
          :title="t('findReplace.wholeWord')"
          @click="wholeWord = !wholeWord"
        >
          <VIcon :icon="`mdiSvg:${mdi.mdiFormatLetterMatches}`" size="20" />
        </VBtn>
        <VBtn
          icon
          size="32"
          variant="text"
          :active="useRegex"
          :color="useRegex ? 'primary' : undefined"
          :title="t('findReplace.regex')"
          @click="useRegex = !useRegex"
        >
          <VIcon :icon="`mdiSvg:${mdi.mdiRegex}`" size="20" />
        </VBtn>
        <VBtn icon size="32" variant="text" :disabled="!hasResults" :title="t('findReplace.previous')" @click="go(-1)">
          <VIcon :icon="`mdiSvg:${mdi.mdiChevronUp}`" size="20" />
        </VBtn>
        <VBtn icon size="32" variant="text" :disabled="!hasResults" :title="t('findReplace.next')" @click="go(1)">
          <VIcon :icon="`mdiSvg:${mdi.mdiChevronDown}`" size="20" />
        </VBtn>
        <VBtn icon size="32" variant="text" :title="t('findReplace.close')" @click="close">
          <VIcon :icon="`mdiSvg:${mdi.mdiClose}`" size="20" />
        </VBtn>
      </div>

      <div v-if="isEditable" class="d-flex align-center ga-2">
        <VTextField
          v-model="replaceTerm"
          :placeholder="t('findReplace.replaceWith')"
          :prepend-inner-icon="`mdiSvg:${mdi.mdiFindReplace}`"
          density="compact"
          variant="outlined"
          hide-details
          autocomplete="off"
          class="tiptapify-find-replace-replace"
          @keydown="onReplaceKeydown"
        />
        <VBtn size="small" variant="tonal" :disabled="!hasResults" class="tiptapify-find-replace-one" @click="replace">
          {{ t('findReplace.replace') }}
        </VBtn>
        <VBtn size="small" variant="tonal" :disabled="!hasResults" class="tiptapify-find-replace-all" @click="replaceAll">
          {{ t('findReplace.replaceAll') }}
        </VBtn>
      </div>
    </VCardText>
  </VCard>
</template>

<style scoped lang="scss">
.tiptapify-find-replace {
  position: absolute;
  z-index: 5;
  right: 24px;
  width: min(520px, calc(100% - 32px));
}
</style>
