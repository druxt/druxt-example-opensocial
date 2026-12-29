<!-- A link to the form for a topic. With JavaScript it opens the form in the
     corner instead, where it stays while the pages change. -->
<template>
  <a href="/node/add/topic" @click="write"><slot>Write a topic</slot></a>
</template>

<script>
export default {
  methods: {
    write(event) {
      if (!this.$links.clicked(event)) return
      event.preventDefault()
      this.$store.commit('stay/set', { draft: true, draftOpen: true })
    },
  },
}
</script>
