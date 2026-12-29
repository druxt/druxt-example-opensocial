<!-- Who can read a thing, as Drupal keeps it on the thing itself. -->
<template>
  <span class="os-see" :class="{ 'is-group': who === 'group' }">
    <svg viewBox="0 0 16 16" aria-hidden="true"><path :d="words.icon" /></svg
    >{{ what ? `${words.long} ${what}` : words.short }}</span
  >
</template>

<script>
import { isOwn, visibilityOf } from '~/utils/social'

// Drupal keeps `public`, `community` or `group`. These are the words for each.
const WORDS = {
  public: {
    short: 'Public',
    long: 'Everyone can read',
    icon: 'M8 1.8a6.2 6.2 0 1 0 0 12.4A6.2 6.2 0 0 0 8 1.8M1.8 8h12.4M8 1.8c4 4 4 8.4 0 12.4M8 1.8c-4 4-4 8.4 0 12.4',
  },
  community: {
    short: 'Community',
    long: 'The community can read',
    icon: 'M6 7.5a2.3 2.3 0 1 0 0-4.6a2.3 2.3 0 0 0 0 4.6M1.8 13.2c0-5 8.4-5 8.4 0M10.8 7.3a2 2 0 1 0-.6-3.9M11.8 9.3c1.5.4 2.4 1.7 2.4 3.6',
  },
  group: {
    short: 'Group members',
    long: 'Only the group’s members can read',
    icon: 'M4 7.2h8v6H4zM5.5 7.2V5a2.5 2.5 0 0 1 5 0v2.2',
  },
  // Not Drupal's own word: what a guest writes is seen in their space alone.
  space: {
    short: 'Your space',
    long: 'Only people with the invite link can read',
    icon: 'M4 7.2h8v6H4zM5.5 7.2V5a2.5 2.5 0 0 1 5 0v2.2',
  },
}

export default {
  props: {
    of: { type: Object, required: true },
    // What it is, for a whole sentence: "this event".
    what: { type: String, default: '' },
  },
  computed: {
    who: ({ $store, of }) => {
      const { people = [] } = $store.state.reader.space || {}
      return people.some((uuid) => isOwn(of, uuid)) ? 'space' : visibilityOf(of)
    },
    words: ({ who }) => WORDS[who] || WORDS.group,
  },
}
</script>
