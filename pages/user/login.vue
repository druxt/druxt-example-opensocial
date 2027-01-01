<!-- A plain form: server/session.js takes it, signs in to Drupal and gives the
     browser Drupal's own session cookie. It works with no JavaScript. -->
<template>
  <div class="columns is-centered">
<div class="column is-5-desktop is-8-tablet">
  <JoinToWrite v-if="joins" class="mb-5" to="/" />
  <form class="card" method="post" action="/user/login">
    <div class="card-content os-page">
      <h1 class="title is-3">Log in</h1>
      <p v-if="$route.query.refused" class="notification is-danger is-light" role="alert">
        Drupal does not know that name and password.
      </p>
      <FormField v-slot="box" label="Username" name="name">
        <input v-bind="box" class="input" type="text" autocomplete="username" required />
      </FormField>
      <FormField v-slot="box" label="Password" name="pass">
        <input
          v-bind="box"
          class="input"
          type="password"
          autocomplete="current-password"
          required
        />
      </FormField>
      <button type="submit" class="button is-primary mt-3">Log in</button>
      <h2 class="os-h mt-5">Members of the demo</h2>
      <p class="os-meta">Each one’s password is the username.</p>
      <ul>
        <li v-for="{ id, name, role } in members" :key="id">
          {{ name }}, {{ role.toLowerCase() }}: <code>{{ id }}</code>
        </li>
      </ul>
    </div>
  </form>
</div>
</div>
</template>

<script>
import { mapGetters } from 'vuex'
import { READERS, VISITOR } from '~/reading-as/readers'

export default {
  head: () => ({ title: 'Log in' }),
  computed: {
    ...mapGetters('reader', ['joins']),
    members: () => READERS.filter(({ id }) => id !== VISITOR),
  },
}
</script>
