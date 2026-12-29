<!-- The others of an entity's kind in the same group, in the display mode `small_teaser`. -->
<template>
  <section v-if="more.length" class="card">
    <div class="card-content">
      <h2 class="os-h">{{ title }}</h2>
      <div class="os-list">
        <DruxtEntity
          v-for="item in more"
          :key="item.id"
          :type="item.type"
          :value="item"
          mode="small_teaser"
        />
      </div>
    </div>
  </section>
</template>

<script>
import { groupIds } from '~/utils/social'

export default {
  props: {
    entity: { type: Object, required: true },
    title: { type: String, required: true },
  },
  data: () => ({ more: [] }),
  async fetch() {
    const groups = groupIds(this.entity)
    if (!groups.length) return
    this.more = (await this.$list(this.entity.type)).filter(
      (item) => item.id !== this.entity.id && groupIds(item).some((id) => groups.includes(id))
    )
  },
}
</script>
