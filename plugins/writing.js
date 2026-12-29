import Vue from 'vue'

// Puts the keyboard where a press of a button has just opened something.
Vue.directive('focus', { inserted: (element) => element.focus() })

// Druxt has a form that saves, and no way to delete, so that is one request here.
export default ({ $druxt, store }, inject) => {
  inject('remove', async ({ id, type }) => {
    const { href } = await $druxt.getIndex(type)
    await $druxt.axios.delete(`${href}/${id}`)
    store.commit('druxt/flushCollection', {})
  })
}
