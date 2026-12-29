<!-- Makes a guest with one press. A plain form, so it works with no JavaScript:
     server/session.js takes it, and Drupal makes the account. -->
<template>
  <form method="post" action="/join">
    <input type="hidden" name="to" :value="to || $route.fullPath" />
    <input type="hidden" name="invite" :value="invite" />
    <button type="submit" class="button is-primary" :disabled="disabled"><slot>Join as a guest</slot></button>
  </form>
</template>

<script>
export default {
  props: {
    // Where to go then. It is the page they are on, unless it says another.
    to: { type: String, default: '' },
    // The invite to somebody's space. Without one they get their own.
    invite: { type: String, default: '' },
    // Until it is known whether there is one.
    disabled: { type: Boolean, default: false },
  },
}
</script>
