<!-- The next events, from the view Open Social has of them. Drupal picks them
     by the date and by who asks. -->
<template>
  <section class="card">
    <div class="card-content">
      <h2 class="os-h">Coming up</h2>
      <DruxtView view-id="upcoming_events" display-id="page_community_events">
        <template #default="{ results }">
          <div class="os-list">
            <DruxtEntity
              v-for="event in (results || []).slice(0, 5)"
              :key="event.id"
              :type="event.type"
              :value="event"
              mode="small_teaser"
            />
          </div>
        </template>
      </DruxtView>
    </div>
  </section>
</template>
