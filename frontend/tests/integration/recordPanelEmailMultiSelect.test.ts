import { afterEach, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, ref, type App } from 'vue'
import { createPinia } from 'pinia'
import EmailMultiSelect from '@/components/Controls/EmailMultiSelect.vue'

vi.mock('@/components/UserAvatar.vue', () => ({ default: { render: () => null } }))
vi.mock('@/stores/users', async () => {
  const { defineStore } = await import('pinia')
  return { usersStore: defineStore('testRecipientUsers', { state: () => ({ allUsers: [] }) }) }
})

let app: App | undefined
let mount: HTMLDivElement | undefined
afterEach(() => {
  app?.unmount()
  mount?.remove()
})

async function recipientPicker(bulkPaste: boolean) {
  mount = document.createElement('div')
  document.body.append(mount)
  const addresses = ref<string[]>([])
  const picker = ref<{ commit(): boolean } | null>(null)
  app = createApp(() =>
    h(EmailMultiSelect, {
      ref: picker,
      mode: 'free',
      modelValue: addresses.value,
      'onUpdate:modelValue': (value: string[]) => (addresses.value = value),
      inputId: 'test-recipients',
      bulkPaste,
      validate: (value: string) => /^[^@ ,]+@[^@ ,]+\.[^@ ,]+$/.test(value),
    }),
  )
  app.use(createPinia())
  app.mount(mount)
  await nextTick()
  const input = mount.querySelector<HTMLInputElement>('#test-recipients')
  if (!input) throw new Error('Missing native email picker input')
  async function type(value: string) {
    input.value = value
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await nextTick()
  }
  async function paste(value: string) {
    const event = new Event('paste', { bubbles: true, cancelable: true })
    Object.defineProperty(event, 'clipboardData', { value: { getData: () => value } })
    input.dispatchEvent(event)
    await nextTick()
    return event.defaultPrevented
  }
  return { addresses, picker, type, paste }
}

it('lets an opted-in form commit typed recipients and bulk paste addresses as chips', async () => {
  const { addresses, picker, paste, type } = await recipientPicker(true)
  await type('guest@example.net')
  expect(picker.value?.commit()).toBe(true)
  expect(await paste('one@example.net\nsecond@example.net')).toBe(true)
  expect(addresses.value).toEqual(['guest@example.net', 'one@example.net', 'second@example.net'])
  expect(await paste('valid@example.net; not-an-address')).toBe(true)
  expect(addresses.value).toHaveLength(3)
  expect(picker.value?.commit()).toBe(false)
  expect(addresses.value).toHaveLength(3)
})

it('leaves the legacy paste interaction alone when not opted in', async () => {
  const { addresses, paste } = await recipientPicker(false)
  expect(await paste('one@example.net\nsecond@example.net')).toBe(false)
  expect(addresses.value).toEqual([])
})
