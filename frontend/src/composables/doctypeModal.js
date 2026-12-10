import { ref, shallowRef } from 'vue'

const show = ref(false)
const doctype = ref('')
const name = ref('')
const title = ref('')
const defaults = ref({})
const callbacks = ref({})
const readOnly = ref(false)
const fullDocumentSave = ref(false)
const presentation = shallowRef(null)

function showModal({
  name: _name = null,
  doctype: _doctype,
  title: _title = '',
  defaults: _defaults = {},
  callbacks: _callbacks = {},
  readOnly: _readOnly = false,
  fullDocumentSave: _fullDocumentSave = false,
  presentation: _presentation = null,
}) {
  name.value = _name
  doctype.value = _doctype
  title.value = _title
  defaults.value = _defaults
  callbacks.value = _callbacks
  readOnly.value = _readOnly
  fullDocumentSave.value = _fullDocumentSave
  presentation.value = _presentation
  show.value = true
}

function triggerCallback(event, ...args) {
  callbacks.value[event]?.(...args)
}

export function useDoctypeModal() {
  return {
    show,
    doctype,
    name,
    title,
    defaults,
    readOnly,
    fullDocumentSave,
    presentation,
    showModal,
    triggerCallback,
  }
}
