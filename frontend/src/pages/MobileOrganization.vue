<template>
  <LayoutHeader v-if="organization.doc">
    <header
      class="relative flex h-10.5 items-center justify-between gap-2 py-2.5 pl-2"
    >
      <Breadcrumbs :items="breadcrumbs">
        <template #prefix="{ item }">
          <Icon v-if="item.icon" :icon="item.icon" class="mr-2 h-4" />
        </template>
      </Breadcrumbs>
    </header>
  </LayoutHeader>
  <div v-if="organization.doc" class="flex flex-col h-full overflow-hidden">
    <FileUploader
      :validateFile="validateIsImageFile"
      @success="changeOrganizationImage"
    >
      <template #default="{ openFileSelector, error }">
        <div class="flex flex-col items-start justify-start gap-4 p-4">
          <div class="flex gap-4 items-center">
            <div class="group relative h-14.5 w-14.5">
              <Avatar
                size="3xl"
                class="h-14.5 w-14.5"
                :label="organization.doc.organization_name"
                :image="organization.doc.organization_logo"
              />
              <component
                :is="organization.doc.organization_logo ? Dropdown : 'div'"
                v-bind="
                  organization.doc.organization_logo
                    ? {
                        options: [
                          {
                            icon: 'lucide-upload',
                            label: organization.doc.organization_logo
                              ? __('Change Image')
                              : __('Upload Image'),
                            onClick: openFileSelector,
                          },
                          {
                            icon: 'lucide-trash-2',
                            label: __('Remove Image'),
                            onClick: () => changeOrganizationImage(''),
                          },
                        ],
                      }
                    : { onClick: openFileSelector }
                "
                class="!absolute bottom-0 left-0 right-0"
              >
                <div
                  class="z-1 absolute bottom-0 left-0 right-0 flex h-14 cursor-pointer items-center justify-center rounded-b-full bg-black bg-opacity-40 pt-5 duration-300 ease-in-out [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100"
                  style="
                    -webkit-clip-path: inset(22px 0 0 0);
                    clip-path: inset(22px 0 0 0);
                  "
                >
                  <CameraIcon class="h-6 w-6 cursor-pointer text-white" />
                </div>
              </component>
            </div>
            <div class="flex flex-col gap-2 truncate">
              <div class="truncate text-lg-medium text-ink-gray-9">
                {{ organization.doc.name }}
              </div>
              <div class="flex items-center gap-1.5">
                <Button @click="openWebsite">
                  <span class="lucide-link h-4 w-4" aria-hidden="true" />
                </Button>
                <Button
                  v-if="canDelete"
                  :label="__('Delete')"
                  theme="red"
                  size="sm"
                  iconLeft="lucide-trash-2"
                  @click="deleteOrganization"
                />
              </div>
              <ErrorMessage :message="__(error)" />
            </div>
          </div>
        </div>
      </template>
    </FileUploader>
    <Tabs
      v-model="activeTab"
      :class="{ 'record-panels-selected': panelSelected }"
      class="flex min-h-0 flex-1 flex-col overflow-hidden"
    >
      <TabList class="shrink-0 overflow-x-auto px-4 sm:px-5">
        <TabTrigger
          v-for="tab in tabs"
          :key="tab.name"
          :value="tab.name"
          as-child
        >
          <button
            v-bind="panelTabAttributes(tab)"
            :aria-label="
              tab.name === 'native:Details' && recordPanels.length
                ? __('Record information')
                : undefined
            "
            class="group flex shrink-0 items-center gap-2 px-1 py-3 text-base text-ink-gray-5 data-[state=active]:text-ink-gray-9"
          >
            <Icon
              v-if="typeof (tab.iconLeft || tab.icon) === 'string'"
              :icon="tab.iconLeft || tab.icon"
              class="h-4 w-4"
            />
            <component
              :is="tab.iconLeft || tab.icon"
              v-else-if="tab.iconLeft || tab.icon"
              class="h-4 w-4"
            />
            <span
              v-if="!(tab.name === 'native:Details' && recordPanels.length)"
              >{{ __(tab.label) }}</span
            >
            <Badge
              v-if="tab.count !== undefined"
              :class="
                activeTab === tab.name ? 'bg-surface-gray-10' : 'bg-gray-600'
              "
              variant="solid"
              theme="gray"
              size="sm"
              >{{ tab.count }}</Badge
            >
          </button>
        </TabTrigger>
      </TabList>
      <TabPanel
        v-for="tab in nativeTabs"
        :key="tab.name"
        :value="tab.name"
        class="min-h-0 flex-1 overflow-auto"
      >
        <div v-if="tab.name == 'native:Details'">
          <div
            v-if="sections.data"
            class="flex flex-1 flex-col justify-between overflow-hidden"
          >
            <SidePanelLayout
              :sections="sections.data"
              doctype="CRM Organization"
              :docname="organization.doc.name"
              @reload="sections.reload"
            />
          </div>
        </div>
        <DealsListView
          v-if="tab.name === 'native:Deals' && rows.length"
          class="mt-4"
          :rows="rows"
          :columns="columns"
          :options="{ selectable: false, showTooltip: false }"
        />
        <ContactsListView
          v-if="tab.name === 'native:Contacts' && rows.length"
          class="mt-4"
          :rows="rows"
          :columns="columns"
          :options="{ selectable: false, showTooltip: false }"
        />
        <div
          v-if="tab.name === 'native:Contacts'"
          class="flex flex-wrap items-center gap-3 px-5 py-3"
        >
          <Button
            :label="__('Refresh Contacts')"
            :loading="contacts.loading"
            @click="contacts.reload"
          />
          <span v-if="!contacts.error" role="status">{{
            __('{0} of {1}', [contacts.data.length, contacts.totalCount])
          }}</span>
          <Button
            v-if="contacts.hasMore"
            :label="__('Load more')"
            :loading="contacts.loading"
            @click="contacts.loadMore"
          />
          <p v-if="contacts.error" role="alert">{{ __(contacts.error) }}</p>
        </div>
        <div
          v-if="
            !rows.length &&
            (tab.name !== 'native:Contacts' ||
              (!contacts.loading && !contacts.error)) &&
            ['native:Deals', 'native:Contacts'].includes(tab.name)
          "
          class="grid flex-1 place-items-center text-2xl-medium text-ink-gray-4"
        >
          <div class="flex flex-col items-center justify-center space-y-3">
            <component :is="tab.iconLeft" class="!h-10 !w-10" />
            <div>{{ __('No {0} Found', [__(tab.label)]) }}</div>
          </div>
        </div>
      </TabPanel>
    </Tabs>
    <RecordPagePanels :groups="recordPanels" @retry="retryPanels" />
    <p v-if="recordPanelsLoading && !recordPanels.length" role="status">
      {{ __('Loading panels...') }}
    </p>
    <div v-if="recordPanelsError">
      <ErrorMessage :message="recordPanelsError" />
      <Button :label="__('Retry')" @click="retryPanels" />
    </div>
    <p
      v-for="(diagnostic, index) in recordPanelDiagnostics"
      :key="index"
      role="status"
    >
      {{ diagnostic.message }}
    </p>
  </div>
</template>

<script setup>
import { TabsRoot as Tabs, TabsTrigger as TabTrigger } from 'reka-ui'
import SidePanelLayout from '@/components/SidePanelLayout.vue'
import Icon from '@/components/Icon.vue'
import LayoutHeader from '@/components/LayoutHeader.vue'
import DealsListView from '@/components/ListViews/DealsListView.vue'
import ContactsListView from '@/components/ListViews/ContactsListView.vue'
import DetailsIcon from '@/components/Icons/DetailsIcon.vue'
import CameraIcon from '@/components/Icons/CameraIcon.vue'
import DealsIcon from '@/components/Icons/DealsIcon.vue'
import ContactsIcon from '@/components/Icons/ContactsIcon.vue'
import { useDocument } from '@/data/document'
import { useRecordPagePanels } from '@/composables/useRecordPagePanels'
import { useOrganizationContacts } from '@/composables/useOrganizationContacts'
import RecordPagePanels from '@/components/RecordPagePanels.vue'
import { getSettings } from '@/stores/settings'
import { getMeta } from '@/stores/meta'
import { globalStore } from '@/stores/global'
import { usersStore } from '@/stores/users'
import { statusesStore } from '@/stores/statuses'
import { getView } from '@/utils/view'
import {
  validateIsImageFile,
  openWebsite as openExternalWebsite,
} from '@/utils'
import { timestampCell } from '@/composables/useTimelinePreferences'
import {
  Breadcrumbs,
  Avatar,
  FileUploader,
  Dropdown,
  TabList,
  TabPanel,
  call,
  createListResource,
  usePageMeta,
  createResource,
  toast,
} from 'frappe-ui'
import { useDoctypeModal } from '@/composables/doctypeModal'
import { useTelemetry } from '@framework/ui/telemetry'
import { h, computed, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

const props = defineProps({
  organizationId: { type: String, required: true },
})

const { brand } = getSettings()
const { getUser } = usersStore()
const { $dialog, $socket } = globalStore()
const { getDealStatus } = statusesStore()
const { doctypeMeta } = getMeta('CRM Organization')
const { capture } = useTelemetry()

const route = useRoute()
const router = useRouter()

const {
  document: organization,
  permissions,
  scripts,
  triggerOnRender,
  triggerOnChange,
  triggerButton,
} = useDocument('CRM Organization', props.organizationId)

const canDelete = computed(() => permissions.data?.permissions?.delete || false)

onMounted(async () => {
  if (organization.doc) await triggerOnRender()
})

const breadcrumbs = computed(() => {
  let items = [{ label: __('Organizations'), route: { name: 'Organizations' } }]

  if (route.query.view || route.query.viewType) {
    let view = getView(
      route.query.view,
      route.query.viewType,
      'CRM Organization',
    )
    if (view) {
      items.push({
        label: __(view.label),
        icon: view.icon,
        route: {
          name: 'Organizations',
          params: { viewType: route.query.viewType },
          query: { view: route.query.view },
        },
      })
    }
  }

  items.push({
    label: title.value,
    route: {
      name: 'Organization',
      params: { organizationId: props.organizationId },
      query: route.query,
    },
  })
  return items
})

const title = computed(() => {
  let t = doctypeMeta.value?.title_field || 'name'
  return organization.doc?.[t] || props.organizationId
})

usePageMeta(() => {
  return {
    title: title.value,
    icon: brand.favicon,
  }
})

async function changeOrganizationImage(file) {
  await call('frappe.client.set_value', {
    doctype: 'CRM Organization',
    name: props.organizationId,
    fieldname: 'organization_logo',
    value: file?.file_url || '',
  })
  organization.reload()
}

async function deleteOrganization() {
  $dialog({
    title: __('Delete Organization'),
    message: __('Are you sure you want to delete this organization?'),
    actions: [
      {
        label: __('Delete'),
        theme: 'red',
        variant: 'solid',
        async onClick({ close }) {
          await call('frappe.client.delete', {
            doctype: 'CRM Organization',
            name: props.organizationId,
          })
          close()
          router.push({ name: 'Organizations' })
        },
      },
    ],
  })
}

function openWebsite() {
  if (!organization.doc.website) {
    toast.error(__('No Website Found'))
    return
  }

  openExternalWebsite(organization.doc.website)
}

const sections = createResource({
  url: 'crm.fcrm.doctype.crm_fields_layout.crm_fields_layout.get_sidepanel_sections',
  cache: ['sidePanelSections', 'CRM Organization'],
  params: { doctype: 'CRM Organization' },
  auto: true,
  transform: (data) => getParsedSections(data),
})

function getParsedSections(_sections) {
  return _sections.map((section) => {
    section.columns = section.columns.map((column) => {
      column.fields = column.fields.map(prepareAddressField)
      return column
    })
    return section
  })
}

function prepareAddressField(field) {
  if (field.fieldname !== 'address') return field
  return {
    ...field,
    create: (value, close) => {
      showAddressModal()
      close()
    },
    edit: (address) => showAddressModal(address),
  }
}

const nativeTabs = [
  {
    name: 'native:Details',
    label: __('Details'),
    iconLeft: DetailsIcon,
  },
  {
    name: 'native:Deals',
    label: __('Deals'),
    iconLeft: h(DealsIcon, { class: 'h-4 w-4' }),
    count: computed(() => deals.data?.length),
  },
  {
    name: 'native:Contacts',
    label: __('Contacts'),
    iconLeft: h(ContactsIcon, { class: 'h-4 w-4' }),
    count: computed(() => contacts.totalCount),
  },
]

const {
  groups: recordPanels,
  error: recordPanelsError,
  diagnostics: recordPanelDiagnostics,
  loading: recordPanelsLoading,
  tabs,
  activeTab,
  panelSelected,
  panelTabAttributes,
  retry: retryPanels,
} = useRecordPagePanels({
  record: organization,
  scripts,
  nativeTabs,
  inlineFields: { triggerOnChange, triggerButton, prepareField: prepareAddressField },
  context: {
    $dialog,
    $socket,
    router,
    toast,
    call,
    updateField: organization.setValue.submit,
    createToast: toast.create,
    deleteDoc: deleteOrganization,
  },
})

const deals = createListResource({
  type: 'list',
  doctype: 'CRM Deal',
  cache: ['deals', props.organizationId],
  fields: [
    'name',
    'organization',
    'currency',
    'deal_value',
    'status',
    'email',
    'mobile_no',
    'deal_owner',
    'modified',
  ],
  filters: {
    organization: props.organizationId,
  },
  orderBy: 'modified desc',
  pageLength: 20,
  auto: true,
})

const contacts = useOrganizationContacts(() => props.organizationId)

watch(
  () => activeTab.value,
  (tab) => {
    if (tab === 'native:Contacts') void contacts.reload()
  },
)
watch(
  () => organization.doc?.modified,
  () => {
    void contacts.reload()
  },
)

const rows = computed(() => {
  const isDeals = activeTab.value === 'native:Deals'
  let list = isDeals ? deals : contacts

  if (!list.data) return []

  return list.data.map((row) => {
    return isDeals ? getDealRowObject(row) : getContactRowObject(row)
  })
})

const { getFormattedCurrency } = getMeta('CRM Deal')

const columns = computed(() => {
  return activeTab.value === 'native:Deals' ? dealColumns : contactColumns
})

function getDealRowObject(deal) {
  return {
    name: deal.name,
    organization: {
      label: deal.organization,
      logo: organization.doc?.organization_logo,
    },
    deal_value: getFormattedCurrency('deal_value', deal),
    status: {
      label: deal.status,
      color: getDealStatus(deal.status)?.color,
    },
    email: deal.email,
    mobile_no: deal.mobile_no,
    deal_owner: {
      label: deal.deal_owner && getUser(deal.deal_owner).full_name,
      ...(deal.deal_owner && getUser(deal.deal_owner)),
    },
    modified: timestampCell(deal.modified),
  }
}

function getContactRowObject(contact) {
  return {
    name: contact.name,
    full_name: {
      label: contact.full_name,
      image_label: contact.full_name,
      image: contact.image,
    },
    email: contact.email_id,
    mobile_no: contact.mobile_no,
    company_name: {
      label: contact.company_name,
      logo: contact.company_logo,
    },
    modified: timestampCell(contact.modified),
  }
}

const dealColumns = [
  {
    label: __('Organization'),
    key: 'organization',
    width: '11rem',
  },
  {
    label: __('Amount'),
    key: 'deal_value',
    align: 'right',
    width: '9rem',
  },
  {
    label: __('Status'),
    key: 'status',
    width: '10rem',
  },
  {
    label: __('Email'),
    key: 'email',
    width: '12rem',
  },
  {
    label: __('Mobile Number'),
    key: 'mobile_no',
    width: '11rem',
  },
  {
    label: __('Deal Owner'),
    key: 'deal_owner',
    width: '10rem',
  },
  {
    label: __('Last Modified'),
    key: 'modified',
    width: '8rem',
  },
]

const contactColumns = [
  {
    label: __('Name'),
    key: 'full_name',
    width: '17rem',
  },
  {
    label: __('Email'),
    key: 'email',
    width: '12rem',
  },
  {
    label: __('Phone'),
    key: 'mobile_no',
    width: '12rem',
  },
  {
    label: __('Organization'),
    key: 'company_name',
    width: '12rem',
  },
  {
    label: __('Last Modified'),
    key: 'modified',
    width: '8rem',
  },
]

const { showModal } = useDoctypeModal()

function showAddressModal(_address) {
  showModal({
    name: _address || null,
    doctype: 'Address',
    callbacks: {
      afterInsert: (d) => {
        capture('address_created')
        organization.doc.address = d.name
        organization.save.submit()
      },
    },
  })
}
</script>

<style scoped>
.record-panels-selected {
  flex: 0 0 auto;
}
.record-panels-selected :deep([role='tabpanel']) {
  display: none !important;
}
</style>
