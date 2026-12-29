<!-- A comment, which its own writer can change and delete. -->
<template>
  <div class="os-comment">
    <Face v-bind="author" :size="44" />
    <div>
      <PersonName :person="author" />
      <EntityForm
        v-if="editing"
        class="mt-2"
        :resource="resource"
        :check="ready"
        action="Save"
        small
        @saved="changed"
      >
        <label class="is-sr-only" :for="`edit-${entity.id}`">Change your comment</label>
        <textarea :id="`edit-${entity.id}`" v-focus v-model="draft" class="textarea" rows="3" />
        <template #buttons>
          <button type="button" class="button" @click="editing = false">Cancel</button>
        </template>
      </EntityForm>
      <template v-else>
        <RichText :field="entity.attributes.field_comment_body" />
        <LikeButton :entity="entity" :what="`the comment of ${author.name}`" />
        <div v-if="own" class="buttons are-small mt-2">
          <button type="button" class="button" @click="edit">Edit</button>
          <button type="button" class="button" :class="{ 'is-loading': busy }" @click="remove">
            Delete
          </button>
        </div>
      </template>
      <p v-if="error" class="help is-danger" role="alert">{{ error }}</p>
    </div>
  </div>
</template>

<script>
import { DruxtEntityMixin } from 'druxt-entity'
import { authorOf, isOwn } from '~/utils/social'
import { commentOf, draftOf, reasonOf } from '~/utils/writing'

export default {
  mixins: [DruxtEntityMixin],
  data: () => ({ busy: false, draft: '', editing: false, error: '' }),
  computed: {
    author: ({ entity }) => authorOf(entity) || { name: 'A member' },
    own: ({ $store, entity }) =>
      $store.getters['reader/writes'] && isOwn(entity, $store.state.reader.uuid),
    resource: ({ draft, entity }) => commentOf(draft, { comment: entity }),
  },
  methods: {
    edit() {
      this.draft = draftOf(this.entity.attributes.field_comment_body)
      this.editing = true
    },
    ready() {
      return !!this.draft.trim()
    },
    /** Tells the list. Druxt passes a wrapper's `input` on to whoever drew the entity. */
    changed() {
      this.editing = false
      this.$emit('input', { ...this.entity })
    },
    async remove() {
      if (this.busy) return
      this.busy = true
      this.error = ''
      try {
        await this.$remove(this.entity)
        this.changed()
      } catch (error) {
        this.error = reasonOf((error.response || {}).data)
      }
      this.busy = false
    },
  },
}
</script>
