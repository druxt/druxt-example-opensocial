<!-- Finds topics, events, groups and members, over any page. Drupal answers as it
     does for the lists, so a reader finds only what they may read. -->
<template>
  <dialog
    ref="dialog"
    class="os-find"
    aria-label="Find anything"
    @click.self="close"
    @close="$store.commit('stay/set', { finding: false })"
    @keydown.esc.stop
  >
    <div v-if="finding">
      <form role="search" class="os-row" @submit.prevent="move(0)">
        <input
          ref="box"
          v-model="words"
          type="text"
          autocomplete="off"
          placeholder="Topics, events, groups and people"
          aria-label="Find topics, events, groups and people"
          @keydown.down.prevent="move(1)"
        />
        <button type="button" class="delete is-medium" aria-label="Close" @click="close" />
      </form>
      <div
        ref="results"
        class="os-results"
        @click="follow"
        @keydown.down.prevent="move(1)"
        @keydown.up.prevent="move(-1)"
      >
        <section v-for="{ items, name } in kinds" :key="name">
          <h2 class="os-meta">{{ name }}</h2>
          <template v-for="item in items">
            <!-- A topic or an event is an entity, and has a wrapper for a short list. -->
            <DruxtEntity
              v-if="item.type"
              :key="item.id"
              :type="item.type"
              :value="item"
              mode="small_teaser"
            />
            <NuxtLink v-else-if="item.to" :key="item.uuid" class="os-row" :to="item.to">
              <Face v-bind="item" :square="name === 'Groups'" />
              <span class="os-name">{{ item.name }}</span>
            </NuxtLink>
          </template>
        </section>
        <p role="status">{{ answer }}</p>
      </div>
    </div>
  </dialog>
</template>

<script>
import { mapGetters, mapState } from 'vuex'
import { groupAs, membersIn, named } from '~/utils/social'

/** The most of each kind to show. */
const MOST = 5
const isTyping = ({ target }) => !!target.closest('input, textarea, select, [contenteditable]')

export default {
  data: () => ({ failed: false, kinds: [], searched: '', words: '' }),
  computed: {
    ...mapGetters('reader', ['first']),
    ...mapState('stay', ['finding']),
    answer: ({ failed, first, kinds, searched }) => {
      if (failed) return 'That did not reach Drupal. Try again.'
      if (!searched || kinds.length) return ''
      return `${first || 'A visitor'} can read nothing called “${searched}”.`
    },
  },
  watch: {
    $route: 'close',
    async finding(finding) {
      if (!finding) return
      this.words = ''
      await this.$nextTick()
      this.$refs.dialog.showModal()
    },
    // Waits for a pause in the typing.
    words() {
      clearTimeout(this.wait)
      this.wait = setTimeout(this.find, this.words.trim() ? 250 : 0)
    },
  },
  mounted() {
    window.addEventListener('keydown', this.shortcut)
  },
  beforeDestroy() {
    window.removeEventListener('keydown', this.shortcut)
  },
  methods: {
    async find() {
      const words = this.words.trim()
      const show = (kinds, failed = false) => {
        // The answer to words that have changed since is of no use.
        if (words === this.words.trim()) Object.assign(this, { failed, kinds, searched: words })
      }
      if (!words) return show([])
      const title = { operator: 'CONTAINS', value: words }
      try {
        // Drupal finds a title. Open Social has no such filter for the names of
        // groups and members, so those lists are looked through here.
        const [topics, events, groups, profiles] = await Promise.all([
          this.$list('node--topic', { title }),
          this.$list('node--event', { title }),
          this.$list('group--flexible_group'),
          this.$list('profile--profile'),
        ])
        show(
          [
            { name: 'Topics', items: topics },
            { name: 'Events', items: events },
            { name: 'Groups', items: named(groups.map(groupAs), words) },
            { name: 'Members', items: named(membersIn(profiles), words) },
          ]
            .filter(({ items }) => items.length)
            .map(({ items, name }) => ({ name, items: items.slice(0, MOST) }))
        )
      } catch (error) {
        show([], true)
      }
    },
    /** Goes up or down the results by keyboard. With no step, it opens the first. */
    move(step) {
      const links = [...this.$refs.results.querySelectorAll('a')]
      const next = links.indexOf(document.activeElement) + step
      if (!step) links[0] && links[0].click()
      else if (next < 0) this.$refs.box.focus()
      else if (links[next]) links[next].focus()
    },
    /** A result was chosen. It may be the page that is open already. */
    follow(event) {
      if (event.target.closest('a')) this.close()
    },
    close() {
      this.$refs.dialog.close()
    },
    /** Ctrl or Cmd with K, or a slash. In a box, both are for what is typed there. */
    shortcut(event) {
      const { altKey, ctrlKey, key, metaKey } = event
      const asked = key === '/' ? !ctrlKey && !metaKey : key === 'k' && (ctrlKey || metaKey)
      if (!asked || altKey || this.finding || isTyping(event)) return
      event.preventDefault()
      this.$store.commit('stay/set', { finding: true })
    },
  },
}
</script>
