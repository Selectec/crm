<template>
  <div>
    <div class="flex flex-wrap gap-1">
      <Button
        v-for="value in values"
        ref="emails"
        :key="value"
        :label="value"
        :disabled="disabled"
        theme="gray"
        variant="subtle"
        :class="{
          'rounded-4 bg-surface-base hover:!bg-surface-gray-1 focus-visible:ring-outline-gray-4':
            variant === 'subtle',
        }"
        @keydown.delete.capture.stop="removeLastValue"
      >
        <template #suffix>
          <span
            class="lucide-x h-3.5"
            aria-hidden="true"
            @click.stop="removeValue(value)"
          />
        </template>
      </Button>
      <div class="flex-1">
        <ComboboxRoot
          :model-value="tempSelection"
          :open="showOptions"
          :ignore-filter="true"
          @update:open="(o) => (showOptions = o)"
          @update:modelValue="onSelect"
        >
          <ComboboxAnchor
            class="flex h-7 max-w-full w-auto items-center gap-2 rounded-4 px-2 py-1 border border-transparent"
            :class="[
              variant == 'ghost'
                ? 'bg-surface-base hover:bg-surface-base'
                : 'bg-surface-gray-2 hover:bg-surface-gray-3',
              inputClass,
            ]"
          >
            <ComboboxInput
              ref="search"
              :id="inputId"
              :disabled="disabled"
              :aria-required="required || undefined"
              :value="query"
              autocomplete="off"
              class="bg-transparent p-0 outline-none border-0 text-base text-ink-gray-8 h-full placeholder:text-ink-gray-4 w-full focus:outline-none focus:ring-0 focus:border-0"
              :placeholder="placeholder"
              @focus="onFocus"
              @input="onInput"
              @paste="onPaste"
              @keydown.delete.capture.stop="removeLastValue"
              @keydown.enter="handleLegacyEnter"
              @keydown.enter.capture="handleModalEnter"
            />
          </ComboboxAnchor>
          <ComboboxPortal :to="dialogTarget">
            <ComboboxContent
              class="z-10 mt-1 min-w-48 w-auto max-w-96 bg-surface-elevation-2 overflow-hidden rounded-6 shadow-2xl ring-1 ring-black ring-opacity-5"
              position="popper"
              :align="'start'"
              @openAutoFocus.prevent
              @closeAutoFocus.prevent
            >
              <ComboboxViewport class="max-h-60 overflow-auto p-1.5">
                <ComboboxEmpty
                  class="flex gap-2 rounded-4 px-2 py-1 text-base text-ink-gray-5"
                >
                  <span
                    v-if="showSearchIcon"
                    class="lucide-search h-4"
                    aria-hidden="true"
                  />
                  {{ emptyStateText }}
                </ComboboxEmpty>
                <ComboboxItem
                  v-for="option in options"
                  :key="option.value"
                  :value="option.value"
                  class="text-base leading-none text-ink-gray-7 rounded-4 flex items-center px-2 py-1 relative select-none data-[highlighted]:outline-none data-[highlighted]:bg-surface-gray-3 cursor-pointer"
                  @mousedown.prevent="onSelect(option.value)"
                >
                  <UserAvatar class="mr-2" :user="option.value" size="lg" />
                  <div class="flex flex-col gap-1 p-1 text-ink-gray-8">
                    <div class="text-base-medium">{{ option.label }}</div>
                    <div class="text-sm text-ink-gray-5">
                      {{ option.value }}
                    </div>
                  </div>
                </ComboboxItem>
              </ComboboxViewport>
            </ComboboxContent>
          </ComboboxPortal>
        </ComboboxRoot>
      </div>
    </div>
    <ErrorMessage v-if="error" class="mt-2 pl-2" :message="error" />
    <div
      v-if="info"
      class="whitespace-pre-line text-sm text-ink-blue-5 mt-2 pl-2"
    >
      {{ info }}
    </div>
  </div>
</template>

<script setup>
// Generic multi-source (users / contacts / free) multi-select email-like input
import UserAvatar from '@/components/UserAvatar.vue'
import { usersStore } from '@/stores/users'
import { storeToRefs } from 'pinia'
import { createResource } from 'frappe-ui'
import {
  ComboboxRoot,
  ComboboxAnchor,
  ComboboxInput,
  ComboboxPortal,
  ComboboxContent,
  ComboboxViewport,
  ComboboxItem,
  ComboboxEmpty,
} from 'reka-ui'
import { ref, computed, nextTick, shallowRef } from 'vue'
import { watchDebounced } from '@vueuse/core'

const props = defineProps({
  // Behaviour
  mode: { type: String, default: null }, // 'users' | 'contacts' | 'free' (fallback to legacy flags)
  fetchUsers: { type: Boolean, default: false },
  fetchContacts: { type: Boolean, default: false },
  contactSearchMinLength: { type: Number, default: 0 },
  bulkPaste: { type: Boolean, default: false },
  disabled: { type: Boolean, default: false },
  required: { type: Boolean, default: false },
  existingEmails: { type: Array, default: () => [] },
  validate: { type: Function, default: null },
  errorMessage: {
    type: Function,
    default: (value) => __('{0} is an Invalid Value', [value]),
  },
  emptyPlaceholder: { type: String, default: __('No results found') },
  // UI
  variant: { type: String, default: 'subtle' },
  inputId: { type: String, default: undefined },
  placeholder: { type: String, default: '' },
  inputClass: { type: String, default: '' },
})

// v-model values
const values = defineModel({ type: Array, default: () => [] })

// Determine effective mode (backwards compatibility with old components)
const effectiveMode = computed(() => {
  if (props.mode) return props.mode
  if (props.fetchUsers) return 'users'
  if (props.fetchContacts) return 'contacts'
  return 'free'
})

// Common state
const emails = ref([])
const search = ref(null)
const error = ref(null)
const info = ref(null)
const query = ref('')
const showOptions = ref(false)
const dialogTarget = shallowRef()
const tempSelection = ref(null)

// storeToRefs keeps `allUsers` reactive, so the full list shows up once the
// background fetch lands; plain destructuring would unwrap it to a stale array.
const { allUsers } = storeToRefs(usersStore())

// Contacts resource (only if needed)
const filterOptions = ref(null)
const lastLoadedQuery = ref('')

if (effectiveMode.value === 'contacts') {
  filterOptions.value = createResource({
    url: 'crm.api.contact.search_emails',
    method: 'POST',
    cache: ['ContactEmails'],
    params: { txt: '' },
    transform: (data) => {
      let allData = (data || []).map((option) => {
        const fullName = option[0]
        const email = option[1]
        const name = option[2]
        return { label: fullName || name || email, value: email }
      })
      if (props.existingEmails?.length) {
        allData = allData.filter((o) => !props.existingEmails.includes(o.value))
      }
      return allData
    },
  })

  watchDebounced(
    query,
    (val) => {
      val = val || ''
      if (val.trim().length < props.contactSearchMinLength) return
      if (lastLoadedQuery.value === val && options.value?.length) return
      lastLoadedQuery.value = val
      reload(val)
    },
    { debounce: 300, immediate: true },
  )
}

function reload(val) {
  if (effectiveMode.value !== 'contacts' || !filterOptions.value) return
  filterOptions.value.update({ params: { txt: val } })
  filterOptions.value.reload()
}

// Options computed
const options = computed(() => {
  const mode = effectiveMode.value
  if (mode === 'users') {
    let list = allUsers.value || []
    list = list.map((u) => ({
      label: u.full_name || u.name || u.email,
      value: u.email,
    }))
    if (props.existingEmails?.length) {
      list = list.filter((o) => !props.existingEmails.includes(o.value))
    }
    if (query.value) {
      const q = query.value.toLowerCase()
      list = list.filter(
        (o) =>
          o.label?.toLowerCase().includes(q) ||
          o.value?.toLowerCase().includes(q),
      )
    }
    return list
  }
  if (mode === 'contacts') {
    const list =
      query.value.trim().length >= props.contactSearchMinLength && filterOptions.value?.data
        ? [...filterOptions.value.data]
        : []
    if (!list.length && query.value) {
      list.push({ label: query.value, value: query.value })
    }
    return list
  }
  // Free / manual mode
  return query.value ? [{ label: query.value, value: query.value }] : []
})

const showSearchIcon = computed(() => effectiveMode.value !== 'free')
const emptyStateText = computed(() => {
  if (effectiveMode.value === 'free') return __(props.emptyPlaceholder)
  return options.value.length ? '' : __(props.emptyPlaceholder)
})

function addValue(input) {
  if (!input || props.disabled) return
  error.value = null
  info.value = null
  const parts = input
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean)
  for (const email of parts) {
    if (values.value?.includes(email)) {
      info.value = __('Email already exists')
      continue
    }
    if (props.validate && !props.validate(email)) {
      error.value = props.errorMessage(email)
      query.value = email
      break
    }
    if (!values.value) values.value = [email]
    else values.value.push(email)
  }
}

function removeValue(value) {
  if (!props.disabled) values.value = values.value.filter((v) => v !== value)
}

function removeLastValue() {
  if (props.disabled || query.value) return
  let emailRef = emails.value[emails.value.length - 1]?.rootRef
  if (document.activeElement === emailRef) {
    values.value.pop()
    nextTick(() => {
      if (values.value.length) {
        emailRef = emails.value[emails.value.length - 1].rootRef
        emailRef?.focus()
      } else {
        setFocus()
      }
    })
  } else {
    emailRef?.focus()
  }
}

function setFocus() {
  search.value?.focus?.()
}

// Forms which submit the picker along with other fields can accept a valid
// address still in the input. Existing Email callers retain their controls.
function commit() {
  const pending = query.value.trim()
  if (props.disabled) return false
  if (!pending) return true
  if (props.bulkPaste) return addCompleteList(splitAddresses(pending))
  onSelect(pending)
  return !error.value
}

function splitAddresses(input) {
  return input.split(/[,;\r\n]+/).map(value => value.trim()).filter(Boolean)
}

function addCompleteList(addresses) {
  const invalid = props.validate && addresses.find(address => !props.validate(address))
  if (invalid) {
    // Retain the whole list until the invalid address is fixed.
    query.value = addresses.join(', ')
    error.value = props.errorMessage(invalid)
    return false
  }
  onSelect(addresses.join(', '))
  return !error.value
}

function onPaste(event) {
  if (!props.bulkPaste || props.disabled) return
  const addresses = splitAddresses(event.clipboardData?.getData('text') || '')
  if (addresses.length < 2) return
  event.preventDefault()
  addCompleteList(addresses)
}

defineExpose({ setFocus, commit })

function onFocus(event) {
  // Keep options in the native dialog's focus and pointer boundary when this
  // input is modal. Standalone Email inputs retain the usual body portal.
  dialogTarget.value = event.target?.closest?.('[role="dialog"]') || undefined
  showOptions.value = true
}

function onInput(e) {
  query.value = e.target.value
  showOptions.value = true
}

function onSelect(val) {
  if (!val) return
  addValue(val)
  if (!error.value) {
    query.value = ''
    tempSelection.value = null
    showOptions.value = false
    nextTick(() => setFocus())
  }
}

function handleLegacyEnter(event) {
  if (props.bulkPaste || dialogTarget.value) return
  event.preventDefault()
  if (query.value) onSelect(query.value)
}

function handleModalEnter(event) {
  if ((!props.bulkPaste && !dialogTarget.value) || event.isComposing) return
  const typed = query.value.trim()
  if (!typed) {
    event.preventDefault()
    return
  }
  const activeId = event.target?.getAttribute?.('aria-activedescendant')
  // A full address is intentional manual entry. Otherwise let the native
  // combobox choose its highlighted contact, without also adding the query.
  if (!props.validate?.(typed) && showOptions.value && activeId && document.getElementById(activeId))
    return
  event.preventDefault()
  event.stopImmediatePropagation()
  commit()
}
</script>
