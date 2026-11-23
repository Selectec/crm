<template>
  <SidePanelLayout
    v-if="sections.length"
    :sections="sections"
    :doctype="context.doctype"
    :docname="context.name"
    :inline="inline"
    @after-action="$emit('afterAction')"
  />
</template>

<script setup>
import { computed, inject } from 'vue'
import SidePanelLayout from '@/components/SidePanelLayout.vue'
import { getMeta } from '@/stores/meta'
import { recordPanelFieldsKey } from '@/components/Activities/recordPanelRuntime'

const props = defineProps({
  context: { type: Object, required: true },
  fields: { type: Array, default: () => [] },
  actions: { type: Array, default: () => [] },
  labels: { type: Object, default: () => ({}) },
})
defineEmits(['afterAction'])

const host = inject(recordPanelFieldsKey, null)
const meta = host && getMeta(props.context.doctype).doctypeMeta
const inline = computed(() => ({
  ...host,
  access: host?.fieldAccess.value,
  actions: props.actions,
  labels: props.labels,
}))
const nonInlineTypes = new Set([
  'Column Break',
  'HTML',
  'Section Break',
  'Tab Break',
  'Table',
  'Table MultiSelect',
])
const sections = computed(() => {
  const { doctype, name } = props.context
  const current = host?.record.doc
  const access = inline.value.access
  if (
    !access ||
    !current ||
    doctype !== current.doctype ||
    name !== current.name
  )
    return []

  const metadata = new Map(
    meta.value?.fields?.map((field) => [field.fieldname, field]),
  )
  const selected = [...new Set([...props.fields, ...props.actions])].flatMap(
    (name) => {
      const field = metadata.get(name)
      if (
        !field ||
        !Object.hasOwn(access, name) ||
        nonInlineTypes.has(field.fieldtype)
      )
        return []
      if (
        field.fieldtype === 'Button'
          ? !props.actions.includes(name)
          : !props.fields.includes(name)
      )
        return []
      const metadataField = { ...field }
      return [host.prepareField?.(metadataField) ?? metadataField]
    },
  )
  if (!selected.length) return []
  return [
    {
      name: 'embedded_record_fields',
      opened: true,
      columns: [{ name: 'record_fields', fields: selected }],
    },
  ]
})
</script>
