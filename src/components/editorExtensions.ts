import { VueNodeViewRenderer } from '@tiptap/vue-3'
import { Gapcursor } from '@tiptap/extensions'
import { TextStyleKit } from '@tiptap/extension-text-style'
import { BulletList, OrderedList, ListItem, ListKeymap, TaskList, TaskItem } from '@tiptap/extension-list'
import { Selection, Focus, Placeholder, UndoRedo, Dropcursor, CharacterCount } from '@tiptap/extensions'
import { Document } from '@tiptap/extension-document'
import { Text } from '@tiptap/extension-text'
import { Paragraph } from '@tiptap/extension-paragraph'
import { Heading } from '@tiptap/extension-heading'
import { Bold } from '@tiptap/extension-bold'
import { Italic } from '@tiptap/extension-italic'
import { Strike } from '@tiptap/extension-strike'
import { Link } from '@tiptap/extension-link'
import { Code } from '@tiptap/extension-code'
import { Blockquote } from '@tiptap/extension-blockquote'
import { HardBreak } from '@tiptap/extension-hard-break'
import { HorizontalRule } from '@tiptap/extension-horizontal-rule'
import { Typography } from '@tiptap/extension-typography'
import { Highlight } from '@tiptap/extension-highlight'
import { Youtube } from '@tiptap/extension-youtube'
import { Superscript } from '@tiptap/extension-superscript'
import { Subscript } from '@tiptap/extension-subscript'
import { TextAlign } from '@tiptap/extension-text-align'
import { Underline } from '@tiptap/extension-underline'
import { TableKit } from '@tiptap/extension-table'
import { CodeBlockLowlight } from '@tiptap/extension-code-block-lowlight'
import { InvisibleCharacters } from '@tiptap/extension-invisible-characters'
import { FindAndReplace } from '@tiptap/extension-find-and-replace'

import { default as Iframe } from '@tiptapify/extensions/components/media/iframe'
import { ResetChanges } from '@tiptapify/extensions/components/actions/reset/resetChanges'
import { BulletListCircle, BulletListSquare } from '@tiptapify/extensions/components/list/bullet'
import { ListStyle } from '@tiptapify/extensions/components/list/styles'
import { TiptapifyImage } from '@tiptapify/extensions/components/media/image'
import { ImageWithCaption } from '@tiptapify/extensions/components/media/image/caption'
import { ImageSlider } from '@tiptapify/extensions/components/media/image/slider'
import { TiptapifyLink } from '@tiptapify/extensions/components/media/link'
import { TiptapifyVideo } from '@tiptapify/extensions/components/media/video'
import { VideoFile } from '@tiptapify/extensions/components/media/video/videoFile'
import { LinkCard } from '@tiptapify/extensions/components/media/linkCard'
import { LinkCardPaste } from '@tiptapify/extensions/components/media/linkCard/pasteCard'
import CodeBlockComponent from '@tiptapify/extensions/components/CodeBlockComponent.vue'
import SlashCommands, { SlashCommandsExtensionOptions } from '@tiptapify/extensions/slash-commands'
import { SlashCommandsConfig } from '@tiptapify/types/slashCommandsTypes'
import { toolbarSections } from '@tiptapify/types/toolbarTypes'

// load all languages with "all" or common languages with "common"
import { common, createLowlight } from 'lowlight'
// create a lowlight instance
// using all available languages
const lowlight = createLowlight(common)

// or register specific languages
// const lowlight = createLowlight()
//
// import language example
// import ts from 'highlight.js/lib/languages/typescript'
//
// register language example
// lowlight.register('ts', ts)

export interface TiptapifyImageOptions {
  captionPlaceholder: string
  // Images in a row from which the site shows a slider; 0 disables the slider grid
  sliderMinImages: number
  sliderLabel: string
  // Images embedded as base64 data URLs: kept unless the host uploads images to its own server
  allowBase64?: boolean
}

const defaultImageOptions: TiptapifyImageOptions = { captionPlaceholder: '', sliderMinImages: 0, sliderLabel: '' }

// No default size: a responsive video is saved without one and must load back responsive
const ResponsiveYoutube = Youtube.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      width: { default: null },
      height: { default: null },
    }
  },
})

export function editorExtensions (
  placeholder: string,
  slashCommands: SlashCommandsConfig,
  customExtensions: toolbarSections,
  limit: number | null = null,
  imageOptions: TiptapifyImageOptions = defaultImageOptions,
) {
  const characterCount = limit && limit > 0 ? CharacterCount.configure({ limit }) : CharacterCount

  const extensions = [
    Gapcursor,
    TextStyleKit,
    Document,
    Text,
    Paragraph,
    Heading,
    Bold,
    Italic,
    Strike,
    // A click on a link in the text selects it for editing instead of opening it
    Link.configure({
      openOnClick: false,
      enableClickSelection: true,
      defaultProtocol: 'https',
    }),
    Blockquote,
    OrderedList,
    BulletList,
    TaskList,
    TaskItem,
    ListItem,
    ListKeymap,
    HardBreak,
    HorizontalRule,
    Dropcursor,
    Typography,
    Underline,
    Highlight.configure({ multicolor: true }),
    TiptapifyLink.configure({
      openOnClick: false,
      defaultProtocol: 'https'
    }),
    ImageWithCaption.configure({
      resize: {
        enabled: true,
        alwaysPreserveAspectRatio: true,
        directions: ['top', 'right', 'bottom', 'left', 'top-left', 'top-right', 'bottom-left', 'bottom-right'],
      },
      captionPlaceholder: imageOptions.captionPlaceholder,
      allowBase64: imageOptions.allowBase64 ?? true,
    }),
    ImageSlider.configure({
      minImages: imageOptions.sliderMinImages,
      label: imageOptions.sliderLabel,
    }),
    ResponsiveYoutube.configure({
      controls: true,
      nocookie: true,
    }),
    TiptapifyImage,
    TiptapifyVideo,
    VideoFile,
    LinkCard,
    LinkCardPaste,
    Iframe,
    Superscript,
    Subscript,
    TableKit,
    Code,
    UndoRedo,
    ResetChanges,
    Focus,
    CodeBlockLowlight
      .extend({
        addNodeView() {
          return VueNodeViewRenderer(CodeBlockComponent)
        },
      })
      .configure({ lowlight }),
    Selection.configure({ className: 'selection' }),
    TextAlign.configure({ types: ['heading', 'paragraph'] }),
    Placeholder.configure({ placeholder }),
    characterCount,
    InvisibleCharacters.configure({
      visible: false,
    }),
    // Driven by the find and replace panel (Ctrl/Cmd+F); the highlight follows the theme (Tiptapify.vue)
    FindAndReplace.configure({ injectCSS: false }),
    BulletListCircle,
    BulletListSquare,
    ListStyle,
  ]

  if (slashCommands !== false) {
    const config: SlashCommandsExtensionOptions = {}
    if (Array.isArray(slashCommands)) {
      config.suggestion = { allowedCommands: slashCommands }
    }
    extensions.push(SlashCommands.configure(config))
  }

  if (customExtensions.length) {
    for (const customExtension of customExtensions) {
      if (typeof customExtension.extensions === 'undefined') {
        continue
      }
      for (const extension of customExtension.extensions) {
        extensions.push(extension)
      }
    }
  }

  return extensions
}
