<!-- What is around every page. Nuxt draws the page itself in <Nuxt />, and all
     that is beside it here stays alive while the pages change.
     TRY IT: steps 2 and 3 each change one line near the end of the template. -->
<template>
  <div>
    <a class="os-skip button" href="#main-content">Skip to main content</a>
    <DruxtExampleBar />
    <PageOver>
      <SiteHeader />
      <ReadingBar />
      <main id="main-content" tabindex="-1">
        <div class="os-main container">
          <Nuxt />
        </div>
      </main>
    </PageOver>
    <MemberCard />
    <StayCorner>
      <!-- Step 2 puts the next events here. -->
      <!-- Step 3 puts a topic from Drupal here. -->
      <KeptItem />
      <DraftTopic />
    </StayCorner>
    <SiteMessage />
    <FindAnything />
  </div>
</template>
