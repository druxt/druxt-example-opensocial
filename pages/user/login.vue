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
    </div>
  </form>
  <!-- Each is a form of its own, so one press logs in. A member's password in the
       demo is their username. -->
  <section class="card card-content mt-5">
    <p class="mb-3">This is a demo with made-up people. Pick one to log in as them.</p>
    <div class="os-people">
      <form v-for="{ id, name, role } in members" :key="id" method="post" action="/user/login">
        <input type="hidden" name="name" :value="id" />
        <input type="hidden" name="pass" :value="id" />
        <button type="submit" class="button">
          {{ name }} <small class="os-meta">{{ role }}</small>
        </button>
      </form>
    </div>
  </section>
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
