<!-- The site's name and Drupal's main menu, which a phone has at the bottom. -->
<template>
  <nav class="navbar" aria-label="Main">
    <div class="container os-nav">
      <NuxtLink class="os-brand" to="/">Open Social</NuxtLink>
      <DruxtMenu name="main" :wrapper="{ class: 'os-menu' }" />
      <div class="os-actions">
        <FindButton />
        <template v-if="reader.uuid">
          <a class="button is-hidden-desktop" href="/?reader=visitor">{{
            reader.space ? 'Leave' : 'Log out'
          }}</a>
          <template v-if="writes">
            <NuxtLink class="button is-hidden-mobile" to="/node/add/event">Plan an event</NuxtLink>
            <WriteTopic class="button is-primary is-hidden-mobile" />
          </template>
        </template>
        <NuxtLink v-else class="button is-primary" to="/user/login">Log in</NuxtLink>
      </div>
    </div>
  </nav>
</template>

<script>
import { mapGetters, mapState } from 'vuex'

export default {
  computed: { ...mapState(['reader']), ...mapGetters('reader', ['writes']) },
}
</script>
