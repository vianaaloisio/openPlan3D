<script lang="ts">
  import { t, locale, translate, languageTag, type Locale, type TranslationKey } from '$lib/i18n';
  import { projectServiceMessage } from '$lib/i18n/projectServiceMessages';
  import { templateLabels } from '$lib/i18n/templateLabels';
  import { modalDialog, reconcileNativeClose } from '$lib/utils/modalDialog';
  import { onMount, onDestroy, tick } from 'svelte';
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { localStore, storageErrorMessage, downloadLibraryBackup } from '$lib/services/datastore';
  import { openProject } from '$lib/services/projectOpening';
  import { createDefaultProject } from '$lib/stores/project';
  import PlanPreview from '$lib/components/home/PlanPreview.svelte';
  import LibraryRestoreDialog from '$lib/components/LibraryRestoreDialog.svelte';
  import ProjectPackageDialog from '$lib/components/ProjectPackageDialog.svelte';
  import LibraryStorageNote from '$lib/components/LibraryStorageNote.svelte';
  import ProjectActionsMenu from '$lib/components/ProjectActionsMenu.svelte';
  import { houseTemplates } from '$lib/utils/houseTemplates';
  import type { Floor } from '$lib/models/types';

  const openingLifetime = new AbortController();
  onDestroy(() => { openingLifetime.abort(); clearInterval(demoTimer); });

  // Same link as USER_GUIDE_URL in $lib/stores/exportNotice, which would pull the editor's export code into this page.
  const USER_GUIDE_URL = 'https://github.com/laanlabs/openPlan3D/blob/main/docs/user-guide.md';

  let projects = $state<{ id: string; name: string; updatedAt: string }[]>([]);
  let thumbnails = $state<Record<string, string | null>>({});
  let restoreOpen = $state(false);
  let restoreFile = $state.raw<File | null>(null);
  let packageOpen = $state(false);
  let loading = $state(true);
  let actionDialog = $state<{ type: 'rename' | 'delete'; id: string; name: string } | null>(null);
  let renameValue = $state('');
  let actionError = $state<string | null>(null);
  let actionBusy = $state(false);
  let duplicating = $state(false);
  let newProjectButton = $state<HTMLButtonElement>();
  let showTemplateModal = $state(false);

  let libraryError = $state<string | null>(null);

  // Home page: previews of the templates, the example in the hero and the three-step introduction.
  const STEPS_KEY = 'o3d_home_steps_hidden';
  let templateFloors = $state.raw<Floor[]>([]);
  let fallbackFloors = $state.raw<Record<string, Floor>>({});
  let demoMode = $state<'2d' | '3d'>('2d');
  let demoTimer: ReturnType<typeof setInterval> | undefined;
  let showSteps = $state(true);
  let moreOpen = $state(false);
  let moreMenu = $state<HTMLElement>();
  const demoFloor = $derived(templateFloors[1] ?? templateFloors[0]);

  function chooseDemo(mode: '2d' | '3d') { clearInterval(demoTimer); demoMode = mode; }
  function hideHow() { showSteps = false; try { localStorage.setItem(STEPS_KEY, '1'); } catch { /* hidden for this visit only */ } }
  function showHow() {
    showSteps = true;
    try { localStorage.removeItem(STEPS_KEY); } catch { /* ignore */ }
    void tick().then(() => document.getElementById('how')?.scrollIntoView({ behavior: 'smooth' }));
  }

  /** Projects that were never opened have no saved picture: draw their plan instead. */
  async function drawMissingThumbnails() {
    const missing = projects.filter(p => !thumbnails[p.id] && !fallbackFloors[p.id]);
    const found: Record<string, Floor> = {};
    for (const p of missing) {
      try { const loaded = await localStore.load(p.id); if (loaded?.floors[0]) found[p.id] = loaded.floors[0]; } catch { /* the card keeps its placeholder */ }
    }
    if (Object.keys(found).length) fallbackFloors = { ...fallbackFloors, ...found };
  }

  async function withLibraryError(action: () => Promise<void>) {
    try { await action(); libraryError = null; }
    catch (error) { libraryError = storageErrorMessage(error); }
  }

  async function backupLibrary() {
    try { await downloadLibraryBackup(); }
    catch (error) { libraryError = storageErrorMessage(error); }
  }

  async function refreshProjects() {
    loading = true;
    try {
      projects = await localStore.list();
      projects.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
      thumbnails = await localStore.getThumbnails();
    } finally { loading = false; }
    void drawMissingThumbnails();
  }

  /** `file` is a library backup the welcome's Import a Plan was given. */
  function openRestore(file?: File) { restoreFile = file ?? null; restoreOpen = true; }
  function openPackage() { packageOpen = true; }
  async function afterRestore() {
    await refreshProjects();
    libraryError = null;
  }

  onMount(() => {
    try { showSteps = localStorage.getItem(STEPS_KEY) !== '1'; } catch { /* show them */ }
    templateFloors = houseTemplates.map(template => template.create().floors[0]);
    demoTimer = setInterval(() => { demoMode = demoMode === '2d' ? '3d' : '2d'; }, 5000);
    void withLibraryError(async () => {
      await refreshProjects();
    });
  });

  async function createProject(create: () => unknown) {
    await withLibraryError(async () => {
      const project = await openProject(create, 'new', openingLifetime.signal);
      if (!project) return;
      showTemplateModal = false;
      goto(resolve(`/editor?id=${encodeURIComponent(project.id)}`));
    });
  }

  function createFromTemplate(index: number) { return createProject(houseTemplates[index].create); }
  function newProject() { return createProject(() => createDefaultProject()); }

  /** The last copy Duplicate made: named in a status line and outlined in the list. */
  let duplicatedId = $state<string | null>(null);
  let duplicateStatus = $state<HTMLElement>(), libraryAlert = $state<HTMLElement>();

  async function duplicateProject(id: string) {
    if (duplicating) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    duplicating = true; duplicatedId = null;
    let copyId: string | null = null;
    await withLibraryError(async () => {
      const dup = await localStore.duplicate(id);
      if (!dup) throw new Error($t('library.gone'));
      copyId = dup.id;
    });
    // Refresh errors must not turn a completed copy into a retryable mutation.
    if (!libraryError) await withLibraryError(refreshProjects);
    duplicating = false; duplicatedId = copyId;
    await tick();
    if (document.activeElement === document.body && previous?.isConnected) previous.focus();
    // The copy is listed first, often above the card that was used: show the outcome there.
    (libraryError ? libraryAlert : duplicateStatus)?.scrollIntoView?.({ block: 'nearest' });
  }

  function openAction(type: 'rename' | 'delete', project: { id: string; name: string }) {
    actionDialog = { type, id: project.id, name: project.name || $t('library.untitled') };
    renameValue = project.name;
    actionError = null;
  }
  function closeAction() { if (!actionBusy) actionDialog = null; }
  async function submitAction() {
    const action = actionDialog, name = renameValue.trim();
    if (!action || actionBusy || (action.type === 'rename' && !name)) return;
    actionBusy = true; actionError = null;
    try {
      if (action.type === 'delete') await localStore.delete(action.id);
      else {
        const project = await localStore.load(action.id);
        if (!project) throw new Error($t('library.goneAction'));
        project.name = name;
        project.updatedAt = new Date();
        await localStore.save(project);
      }
    } catch (error) {
      actionError = storageErrorMessage(error);
      actionBusy = false;
      return;
    }
    actionBusy = false;
    actionDialog = null;
    // Close only after the transaction commits, then refresh separately so a
    // failed list read cannot repeat a successful rename or delete.
    await withLibraryError(refreshProjects);
    await tick();
    if (action.type === 'delete' && document.activeElement === document.body) newProjectButton?.focus();
  }

  function formatDate(d: string, language: Locale) {
    const date = new Date(d);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMin = Math.floor(diffMs / 60000);
    if (diffMin < 1) return translate(language, 'library.justNow');
    if (diffMin < 60) return translate(language, 'library.minutes', { count: diffMin });
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return translate(language, 'library.hours', { count: diffHr });
    const diffDay = Math.floor(diffHr / 24);
    if (diffDay < 7) return translate(language, 'library.days', { count: diffDay });
    return date.toLocaleDateString(languageTag(language));
  }
</script>

{#if restoreOpen}<LibraryRestoreDialog file={restoreFile} onclose={() => restoreOpen = false} onrestored={afterRestore} />{/if}
{#if packageOpen}<ProjectPackageDialog onclose={() => packageOpen = false} onimported={afterRestore} />{/if}

<svelte:window onclick={(event) => { if (moreOpen && !moreMenu?.contains(event.target as Node)) moreOpen = false; }}
  onkeydown={(event) => { if (event.key === 'Escape') moreOpen = false; }} />

<div class="min-h-screen bg-gray-50">
  <!-- Top bar: the name, how it works, and the technical options tucked away -->
  <header class="bg-white/90 backdrop-blur border-b border-gray-200 sticky top-0 z-20">
    <div class="max-w-5xl mx-auto px-5 h-14 flex items-center justify-between gap-3">
      <div class="flex items-center gap-2 font-semibold text-gray-900 tracking-tight whitespace-nowrap">
        <span class="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white" aria-hidden="true">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/></svg>
        </span>
        {$t('library.title')}
      </div>
      <nav class="flex items-center gap-1 text-sm">
        <button class="px-2 sm:px-3 py-2 rounded-lg text-gray-600 hover:bg-gray-100 hover:text-gray-900 font-medium whitespace-nowrap" onclick={showHow}>{$t('home.nav.how')}</button>
        <div class="relative" bind:this={moreMenu}>
          <button class="px-3 py-2 rounded-lg text-gray-600 hover:bg-gray-100 hover:text-gray-900 font-medium flex items-center gap-1 whitespace-nowrap" aria-haspopup="menu" aria-expanded={moreOpen}
            onclick={() => moreOpen = !moreOpen}>
            {$t('home.nav.more')}
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>
          </button>
          {#if moreOpen}
            <div role="menu" class="absolute right-0 mt-1 w-64 rounded-xl border border-gray-200 bg-white p-1 shadow-xl text-sm">
              {#if !libraryError}<button role="menuitem" class="w-full text-left rounded-lg px-3 py-2 text-gray-700 hover:bg-gray-100" onclick={() => { moreOpen = false; void backupLibrary(); }}>{$t('library.backup')}</button>{/if}
              <button role="menuitem" class="w-full text-left rounded-lg px-3 py-2 text-gray-700 hover:bg-gray-100" onclick={() => { moreOpen = false; openRestore(); }}>{$t('library.restore')}</button>
              <button role="menuitem" class="w-full text-left rounded-lg px-3 py-2 text-gray-700 hover:bg-gray-100" onclick={() => { moreOpen = false; openPackage(); }}>{$t('library.package')}</button>
              <a role="menuitem" class="block rounded-lg px-3 py-2 text-gray-700 hover:bg-gray-100" href={USER_GUIDE_URL} target="_blank" rel="noopener">{$t('help.userGuide')}</a>
            </div>
          {/if}
        </div>
      </nav>
    </div>
  </header>

  <main>
    <!-- Hero: what it is, what to do first, and a live example -->
    <section class="bg-white border-b border-gray-200">
      <div class="max-w-5xl mx-auto px-5 py-10 md:py-16 grid gap-10 md:grid-cols-2 items-center">
        <div>
          <h1 class="text-4xl md:text-5xl font-semibold tracking-tight text-gray-900 leading-tight">{$t('home.hero.title')}</h1>
          <p class="mt-4 text-lg text-gray-500 leading-relaxed">{$t('home.hero.subtitle')}</p>
          <div class="mt-7 flex flex-wrap gap-3">
            <button onclick={() => document.getElementById('templates')?.scrollIntoView({ behavior: 'smooth' })}
              class="px-6 py-3 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 font-semibold shadow-md shadow-indigo-600/20 transition-all">
              {$t('home.hero.cta')}
            </button>
            <button bind:this={newProjectButton} onclick={newProject}
              class="px-6 py-3 bg-white text-gray-700 rounded-xl hover:bg-gray-50 font-semibold border border-gray-200 transition-all">
              {$t('home.hero.scratch')}
            </button>
          </div>
        </div>

        <div class="rounded-3xl border border-gray-200 bg-gradient-to-b from-gray-50 to-white p-4 shadow-xl shadow-gray-200/60">
          <div class="aspect-[4/3] rounded-2xl bg-white overflow-hidden relative">
            {#if demoFloor}
              {#key demoMode}
                <div class="absolute inset-0 p-3 demo-fade"><PlanPreview floor={demoFloor} mode={demoMode} label={$t('home.demo.aria')} /></div>
              {/key}
            {/if}
          </div>
          <div class="mt-3 flex items-center justify-between gap-3">
            <p class="text-xs text-gray-400 leading-snug">{$t('home.demo.caption')}</p>
            <div class="flex shrink-0 rounded-full bg-gray-100 p-0.5 text-xs font-semibold" role="group" aria-label={$t('home.demo.aria')}>
              <button class="px-3 py-1.5 rounded-full transition-colors {demoMode === '2d' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-800'}" aria-pressed={demoMode === '2d'} onclick={() => chooseDemo('2d')}>{$t('home.demo.2d')}</button>
              <button class="px-3 py-1.5 rounded-full transition-colors {demoMode === '3d' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-800'}" aria-pressed={demoMode === '3d'} onclick={() => chooseDemo('3d')}>{$t('home.demo.3d')}</button>
            </div>
          </div>
        </div>
      </div>
    </section>

    <div class="max-w-5xl mx-auto px-5">
      <!-- Onboarding: three steps, hidden once the visitor has read them -->
      {#if showSteps}
        <section id="how" class="py-12">
          <div class="flex items-center justify-between gap-3 mb-6">
            <h2 class="text-2xl font-semibold tracking-tight text-gray-900">{$t('home.steps.title')}</h2>
            <button class="text-sm font-medium text-gray-500 hover:text-gray-800" onclick={hideHow}>{$t('home.steps.hide')}</button>
          </div>
          <ol class="grid gap-4 md:grid-cols-3">
            {#each [1, 2, 3] as n}
              <li class="rounded-2xl bg-white border border-gray-200 p-5 shadow-sm">
                <span class="inline-flex h-8 w-8 items-center justify-center rounded-full bg-indigo-50 text-indigo-600 font-semibold text-sm">{n}</span>
                <h3 class="mt-3 font-semibold text-gray-900">{$t(`home.step${n}.title` as TranslationKey)}</h3>
                <p class="mt-1 text-sm text-gray-500 leading-relaxed">{$t(`home.step${n}.text` as TranslationKey)}</p>
              </li>
            {/each}
          </ol>
        </section>
      {/if}

      <!-- Templates: the way in for most people -->
      <section id="templates" class="py-12 scroll-mt-16">
        <h2 class="text-2xl font-semibold tracking-tight text-gray-900">{$t('home.templates.title')}</h2>
        <p class="mt-1 text-gray-500">{$t('home.templates.subtitle')}</p>
        {#if libraryError}
          <div role="alert" bind:this={libraryAlert} class="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
            <p>{projectServiceMessage(libraryError, $locale)}</p>
            <div class="mt-3 flex gap-4">
              <button class="font-semibold underline" onclick={() => withLibraryError(refreshProjects)}>{$t('library.retry')}</button>
              <button class="font-semibold underline" onclick={backupLibrary}>{$t('library.backup')}</button>
            </div>
          </div>
        {/if}
        <div class="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {#each houseTemplates as template, i}
            <button onclick={() => createFromTemplate(i)}
              class="group text-left bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm hover:shadow-xl hover:-translate-y-0.5 hover:border-indigo-200 transition-all duration-200">
              <div class="aspect-[4/3] bg-gray-50 border-b border-gray-100 p-3">
                {#if templateFloors[i]}<PlanPreview floor={templateFloors[i]} label={templateLabels[template.name] ? $t(templateLabels[template.name].name) : template.name} />{/if}
              </div>
              <div class="p-4">
                <div class="flex items-start justify-between gap-2">
                  <h3 class="font-semibold text-gray-900">{templateLabels[template.name] ? $t(templateLabels[template.name].name) : template.name}</h3>
                  <span class="shrink-0 rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-600">{template.area}</span>
                </div>
                <p class="mt-1 text-sm text-gray-500">{templateLabels[template.name] ? $t(templateLabels[template.name].description) : template.description}</p>
              </div>
            </button>
          {/each}
        </div>
      </section>

      <!-- The visitor's own projects -->
      {#if projects.length > 0 || (loading && !libraryError)}
        <section class="py-12 border-t border-gray-200">
          <div class="flex items-baseline justify-between gap-3 mb-5">
            <h2 class="text-2xl font-semibold tracking-tight text-gray-900">{$t('home.projects.title')}</h2>
            <p class="text-sm text-gray-400">{loading ? $t('library.loading') : $t(projects.length === 1 ? 'library.countOne' : 'library.countMany', { count: projects.length })}</p>
          </div>
          {#if duplicating}<p role="status" class="mb-4 text-sm text-gray-500">{$t('library.duplicating')}</p>
          {:else}
            {@const copy = projects.find(project => project.id === duplicatedId)}
            {#if copy}<p role="status" bind:this={duplicateStatus} class="mb-4 text-sm text-gray-600">{$t('library.duplicated', { name: copy.name || $t('library.untitled') })}</p>{/if}
          {/if}
          <LibraryStorageNote active={projects.length > 0 && !libraryError} />
          {#if loading && projects.length === 0}
            <p role="status" class="py-12 text-center text-gray-500">{$t('library.loadingSaved')}</p>
          {:else}
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {#each projects as project (project.id)}
                <div class="group bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm hover:shadow-xl hover:-translate-y-0.5 hover:border-gray-300 transition-all duration-200 relative {project.id === duplicatedId ? 'ring-2 ring-indigo-400' : ''}">
                  <a href={resolve(`/editor?id=${encodeURIComponent(project.id)}`)} aria-label={$t('library.openName', { name: project.name || $t('library.untitled') })} class="block">
                    <div class="aspect-[4/3] bg-gray-50 relative overflow-hidden border-b border-gray-100">
                      {#if Object.hasOwn(thumbnails, project.id) && thumbnails[project.id]}
                        <img src={thumbnails[project.id]} alt="" class="w-full h-full object-contain" />
                      {:else if fallbackFloors[project.id]}
                        <div class="absolute inset-0 p-3"><PlanPreview floor={fallbackFloors[project.id]} /></div>
                      {:else}
                        <div class="w-full h-full flex items-center justify-center">
                          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1" class="text-gray-300"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="9" y1="21" x2="9" y2="9"/></svg>
                        </div>
                      {/if}
                    </div>
                  </a>
                  <div class="p-4">
                    <a href={resolve(`/editor?id=${encodeURIComponent(project.id)}`)} class="block">
                      <h3 class="font-semibold text-gray-800 text-sm truncate">{project.name || $t('library.untitled')}</h3>
                    </a>
                    <p class="text-xs text-gray-400 mt-1">{formatDate(project.updatedAt, $locale)}</p>
                  </div>
                  <ProjectActionsMenu name={project.name} disabled={duplicating}
                    onaction={(action) => {
                      if (action === 'open') goto(resolve(`/editor?id=${encodeURIComponent(project.id)}`));
                      else if (action === 'duplicate') void duplicateProject(project.id);
                      else openAction(action, project);
                    }} />
                </div>
              {/each}
            </div>
          {/if}
        </section>
      {/if}

      <footer class="py-8 border-t border-gray-200 text-sm text-gray-400">
        <p>{$t('library.local')}</p>
      </footer>
    </div>
  </main>

  {#if actionDialog}
    <dialog use:modalDialog aria-labelledby="library-action-title" aria-describedby="library-action-description"
      oncancel={(event) => { event.preventDefault(); closeAction(); }}
      onclose={(event) => reconcileNativeClose(event, actionBusy, closeAction)}
      class="m-auto w-[28rem] max-w-[calc(100vw-2rem)] max-h-[85vh] overflow-y-auto rounded-2xl bg-white p-5 text-gray-800 shadow-2xl backdrop:bg-black/50">
      <form onsubmit={(event) => { event.preventDefault(); void submitAction(); }}>
        <h2 id="library-action-title" class="text-lg font-semibold">{actionDialog.type === 'rename' ? $t('library.renameTitle') : $t('library.deleteTitle')}</h2>
        <p id="library-action-description" class="mt-2 break-words text-sm text-gray-500">
          {#if actionDialog.type === 'rename'}{$t('library.renameHelp', { name: actionDialog.name })}
          {:else}{$t('library.deleteHelp', { name: actionDialog.name })}{/if}
        </p>
        {#if actionDialog.type === 'rename'}
          <label for="library-project-name" class="mt-4 block text-sm font-medium">{$t('library.name')}</label>
          <input id="library-project-name" type="text" bind:value={renameValue} disabled={actionBusy} required
            class="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-blue-500" />
        {/if}
        {#if actionError}<p role="alert" class="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-900">{projectServiceMessage(actionError, $locale)}</p>{/if}
        {#if actionBusy}<p role="status" class="mt-4 text-sm text-gray-500">{actionDialog.type === 'rename' ? $t('library.saving') : $t('library.deleting')}</p>{/if}
        <div class="mt-5 flex justify-end gap-3">
          <button type="button" onclick={closeAction} disabled={actionBusy} class="rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold disabled:opacity-40">{$t('library.cancel')}</button>
          <button type="submit" disabled={actionBusy || (actionDialog.type === 'rename' && !renameValue.trim())}
            class="rounded-lg px-4 py-2 text-sm font-semibold text-white disabled:opacity-40 {actionDialog.type === 'rename' ? 'bg-blue-600' : 'bg-red-600'}">
            {actionDialog.type === 'rename' ? $t('library.saveName') : $t('library.deleteTitle')}
          </button>
        </div>
      </form>
    </dialog>
  {/if}

  <!-- Template Modal -->
  {#if showTemplateModal}
    <dialog use:modalDialog class="modal-overlay fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm" aria-label={$t('welcome.templatesTitle')} onclick={(e) => { if (e.target === e.currentTarget) showTemplateModal = false; }} oncancel={(e) => { e.preventDefault(); showTemplateModal = false; }}>
      <div class="bg-white rounded-2xl shadow-2xl p-8 max-w-xl w-full mx-4 max-h-[85vh] overflow-auto">
        <div class="flex items-center justify-between mb-2">
          <h2 class="text-2xl font-bold text-gray-800">{$t('welcome.templatesTitle')}</h2>
          <button aria-label={$t('library.closeTemplates')} onclick={() => showTemplateModal = false} class="text-gray-400 hover:text-gray-600 text-xl">✕</button>
        </div>
        <p class="text-sm text-gray-400 mb-6">{$t('welcome.templatesSubtitle')}</p>
        <div class="space-y-3">
          {#each houseTemplates as template, i}
            <button
              onclick={() => createFromTemplate(i)}
              class="w-full flex items-center gap-4 p-4 rounded-xl border-2 border-gray-200 hover:border-blue-400 hover:bg-blue-50 transition-all text-left"
            >
              <span class="text-3xl">{template.icon}</span>
              <div class="flex-1 min-w-0">
                <div class="font-semibold text-gray-800">{templateLabels[template.name] ? $t(templateLabels[template.name].name) : template.name}</div>
                <div class="text-xs text-gray-400">{templateLabels[template.name] ? $t(templateLabels[template.name].description) : template.description}</div>
              </div>
              <span class="text-xs font-medium text-blue-500 bg-blue-50 px-2 py-1 rounded-lg shrink-0">{template.area}</span>
            </button>
          {/each}
        </div>
      </div>
    </dialog>
  {/if}
</div>
