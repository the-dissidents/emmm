<script lang="ts">
  import * as emmm from '@the_dissidents/libemmm';
  import { TabView, TabPage, Resizer, ListView, ButtonStrip, StripCheckbox } from '@the_dissidents/svelte-ui';
  import { CircleXIcon, InfoIcon, TriangleAlertIcon } from '@lucide/svelte';
  import { sass as sassLang } from '@codemirror/lang-sass';
  import { bracketMatching, defaultHighlightStyle, syntaxHighlighting } from '@codemirror/language';
  import { _ } from 'svelte-i18n';
  import * as dialog from '@tauri-apps/plugin-dialog';

  import { Debug } from './Debug';
  import { Interface } from './Interface.svelte';
  import { DebouncedTask } from './details/DebouncedTask';

  import Editor from './editor/Editor.svelte';
  import EmmmContext from './editor/EmmmContext.svelte';
  import GenericContext from './editor/GenericContext.svelte';
  import type { EmmmParseData } from './editor/ParseData';
  import { sassLinter } from './editor/SassLinter';
  import type { EmmmDiagnostic } from './editor/EmmmLinter';

  import { Workspace } from './workspace/Workspace.svelte';
  import { ConfigDocument, EditableDocument, EmmmDocument, LibDocument, StyleDocument, type Document } from './workspace/Document.svelte';

  import WeixinToolbox from './integration/weixin/WeixinToolbox.svelte';
  import SearchToolbox from './toolbox/SearchToolbox.svelte';
  import ParametersToolbox from './toolbox/ParametersToolbox.svelte';
  import FileToolbox from './toolbox/FileToolbox.svelte';
  import TestToolbox from './toolbox/TestToolbox.svelte';
  import WorkspaceToolbox from './toolbox/WorkspaceToolbox.svelte';
  import PluginToolbox from './toolbox/PluginToolbox.svelte';

  import ASTViewer from './emmm/ASTViewer.svelte';
  import WorkspaceConfig from './component/WorkspaceConfig.svelte';

  if (Workspace.documents.length === 0)
    Workspace.newDocument();

  let left = $state<HTMLElement>(),
      middle = $state<HTMLElement>(),
      right = $state<HTMLElement>(),
      bottom = $state<HTMLElement>();

  let strip = $state(false);
  let parsedStatus = $state('');
  let posStatus = $state('');

  let status = Interface.status,
      progress = Interface.progress,
      inverted = Interface.invertedPreview,
      syncScrolling = Interface.syncScrolling;

  let sassDiag: EmmmDiagnostic[] = $state([]);

  function onParseLibrary(doc: EmmmParseData) {
    Interface.libConfig = doc.data.context.config;
    for (const d of Workspace.documents)
      if (d instanceof EmmmDocument)
        d.editor?.reparse();
  }

  // Apply the default library when no workspace is loaded, so that it takes
  // effect even before the library document is opened.
  if (Workspace.library.parseData)
    onParseLibrary(Workspace.library.parseData);
  else if (!Workspace.path)
    onParseLibrary(Workspace.library.parse());

  function onParseDocument(doc: EmmmDocument | LibDocument, data: EmmmParseData) {
    doc.parseData = data;
    parsedStatus = $_('main.parsed-in', { values: { ms: data.parseTime.toFixed(0) } });
    if (Workspace.activeId === doc.id)
      Interface.requestRender();
  }

  function onGenericCursorChanged(_pos: number, l: number, c: number) {
    posStatus = $_('main.cursor-position', { values: { l, c } });
  }

  function updateCursorPosition(h?: Editor) {
    if (!h?.getCursorPosition) return;
    const [, l, c] = h.getCursorPosition();
    posStatus = $_('main.cursor-position', { values: { l, c } });
  }

  async function closeDocument(doc: Document) {
    if (doc.dirty && !(await dialog.confirm(
      $_('file.msg.confirm-close', { values: { name: doc.name } }))))
      return;
    Workspace.closeDocument(doc);
  }

  const scrollToSource = new DebouncedTask(
    (pos: number, select: boolean) => Interface.scrollToSource(pos, select), 500);

  let activeTab = $state('');

  const me = {};
  Workspace.onActiveDocumentChanged.bind(me, () => {
    if (Workspace.activeId)
      activeTab = Workspace.activeId;
  });
  Workspace.onWorkspaceChanged.bind(me, () => {
    if (Workspace.library.parseData)
      onParseLibrary(Workspace.library.parseData);
  });
</script>

<div class="vlayout flexgrow">

<!-- main area -->
<div class="hlayout flexgrow">

<!-- tools view -->
<div class="pane" style="width: 300px;" bind:this={left}>
  <TabView>
    <TabPage id='File' header={$_('tab.file')}>
      <FileToolbox />
    </TabPage>
    <TabPage id='Workspace' header={$_('tab.workspace')}>
      <WorkspaceToolbox />
    </TabPage>
    <TabPage id='Weixin' header={$_('tab.weixin')}>
      <WeixinToolbox />
    </TabPage>
    <TabPage id="Parameters" header={$_('tab.parameters')}>
      <ParametersToolbox />
    </TabPage>
    <TabPage id='Search' header={$_('tab.search')}>
      <SearchToolbox />
    </TabPage>
    <TabPage id='Plugins' header={$_('tab.plugins')}>
      <PluginToolbox />
    </TabPage>
    <TabPage id='Eggs' header={$_('tab.eggs')}>
      <TestToolbox />
    </TabPage>
  </TabView>
</div>

<div style="width: 5px;" class="hcenter">
  <Resizer first={left} second={middle} vertical={true} />
</div>

<!-- source view -->
<div class="pane flexgrow" bind:this={middle}>
  <TabView current={activeTab}>
    {#each Workspace.documents as doc (doc.id)}
      <TabPage id={doc.id} reorderable={true}
          header={doc.dirty ? `${doc.name} •` : doc.name}
          onActivate={() => {
            Workspace.setActiveDocument(doc.id);
            Interface.requestRender();
            if (doc instanceof EditableDocument)
              doc.editor?.focus?.();
          }}
          onCloseRequested={() => closeDocument(doc)}>
        {#if doc instanceof EmmmDocument || doc instanceof LibDocument}
          <EmmmContext
              onParse={(data) => doc instanceof LibDocument
                ? onParseLibrary(data)
                : onParseDocument(doc, data)}
              provideDescriptor={() => ({ name: doc.name })}
              provideContext={() => Interface.libConfig && doc instanceof EmmmDocument
                ? new emmm.ParseContext(emmm.Configuration.from(Interface.libConfig, true))
                : undefined}
              onLint={(d) => doc.diagnostics = d}>
            <Editor bind:text={doc.source}
              bind:this={doc.editor}
              onFocus={() => {
                Workspace.setActiveDocument(doc.id);
                updateCursorPosition(doc.editor);
              }}
              banner={doc instanceof LibDocument && doc.temporary
                  ? $_('workspace.editing-temporary-library-file')
                : doc.externallyModified == 'data'
                  ? $_('workspace.externally-modified')
                : doc.externallyModified == 'move'
                  ? $_('workspace.externally-moved')
                : undefined
              }
              onChange={() => doc.dirty = true}
              onScroll={(_, view) => {
                if (doc instanceof LibDocument) return;
                if (!$syncScrolling) return;
                if (Workspace.activeId !== doc.id) return;

                const rect = view.scrollDOM.getBoundingClientRect();
                const pos = view.posAtCoords({ x: 0, y: rect.top + rect.height / 2 });
                if (pos === null) return;
                scrollToSource.start(pos, false);
              }}
              onCursorPositionChanged={(pos, l, c) => {
                posStatus = $_('main.cursor-position', { values: { l, c } });
                if (doc instanceof EmmmDocument && Workspace.activeId === doc.id)
                  scrollToSource.start(pos, false);
              }} />
          </EmmmContext>
        {:else if doc instanceof StyleDocument}
          <GenericContext extension={[
            syntaxHighlighting(defaultHighlightStyle),
            bracketMatching(),
            sassLang(),
            sassLinter((m) => sassDiag = m),
          ]}>
            <Editor bind:text={doc.source}
              bind:this={doc.editor}
              banner={doc.temporary ? $_('workspace.editing-temporary-stylesheet') : undefined}
              onFocus={() => {
                Workspace.setActiveDocument(doc.id);
                updateCursorPosition(doc.editor);
              }}
              onChange={() => {
                doc.dirty = true;
                Interface.requestRender();
              }}
              onCursorPositionChanged={onGenericCursorChanged} />
          </GenericContext>
        {:else if doc instanceof ConfigDocument}
          <WorkspaceConfig />
        {/if}
      </TabPage>
    {/each}
  </TabView>
</div>

<div style="width: 5px;" class="hcenter">
  <Resizer first={right!} second={middle} vertical={true} reverse={true} />
</div>

<!-- preview -->
<div class="pane" bind:this={right} style="width: 500px;">
  <TabView>
    <TabPage id="Preview" header={$_('tab.preview')}>
      <div class="vlayout vfill">
        <ButtonStrip style="margin-bottom: 5px;">
          <StripCheckbox bind:value={$syncScrolling}>
            {$_('main.sync-scrolling')}
          </StripCheckbox>
          <StripCheckbox bind:value={
            () => Interface.previewIsDarkMode,
            (v) => Interface.setPreviewDarkMode?.(v)
          }>
            {$_('main.dark-mode-preview')}
          </StripCheckbox>
        </ButtonStrip>
        <iframe bind:this={Interface.frame}
          class={{inverted: $inverted, flexgrow: true}} title="preview"
          sandbox="allow-same-origin allow-scripts">
        </iframe>
      </div>
    </TabPage>
    <TabPage id="AST" header={$_('tab.ast')} lazy={true}>
      <div class="vlayout vfill">
        {#if Workspace.active instanceof EmmmDocument || Workspace.active instanceof LibDocument}
        {@const doc = Workspace.active}
        <div class="ast">
          <ASTViewer node={strip ? doc.parseData?.data.toStripped().root : Workspace.active?.parseData?.data.root} />
        </div>
        <hr>
        <label>
          <input type="checkbox" bind:checked={strip} />
          {$_('main.show-stripped-ast')}
        </label>
        <button onclick={() => {
          const source = doc.source;
          if (!source || !Interface.libConfig) return;
          emmm.setDebugLevel(emmm.DebugLevel.Trace);
          new emmm.ParseContext(Interface.libConfig).parse(new emmm.SimpleScanner(source));
          emmm.setDebugLevel(emmm.DebugLevel.Error);
        }}>{$_('main.trace')}</button>
        {/if}
      </div>
    </TabPage>
    <TabPage id="HTML" header={$_('tab.html')}>
      <textarea class="vfill">{Interface.renderedHTML}</textarea>
    </TabPage>
  </TabView>
</div>
</div>

<div style="height: 5px;" class="vcenter">
  <Resizer first={bottom!} reverse={true} />
</div>
<div class="pane" style="height: 100px" bind:this={bottom}>
  {#if Workspace.active instanceof EditableDocument}
  {@const doc = Workspace.active}
  <ListView style='height: 100%'
    items={[...sassDiag, ...doc.diagnostics]}
    columns={[
      ['file',    { header: $_('main.column-file'),    width: 'minmax(max-content, 5em)' }],
      ['type',    { header: '',        width: '3em' }],
      ['line',    { header: $_('main.column-line'),    width: '4em' }],
      ['column',  { header: $_('main.column-col'),     width: '4em' }],
      ['message', { header: $_('main.column-message'), width: 'auto' }],
    ]}
    onClickItem={(x) => {
      if (x.source == doc.name)
        doc.editor?.setSelections([{ from: x.from, to: x.to }]);
    }}
  >
    {#snippet file(d)}
      {d.source}
    {/snippet}
    {#snippet type(d)}
      {#if d.severity == 'error'}
        <CircleXIcon color="red" strokeWidth="2px"/>
      {:else if d.severity == 'hint'}
        <InfoIcon/>
      {:else if d.severity == 'info'}
        <InfoIcon/>
      {:else if d.severity == 'warning'}
        <TriangleAlertIcon color="red" strokeWidth="2px" />
      {:else}
        {Debug.never(d.severity)}
      {/if}
    {/snippet}
    {#snippet line(d)}
      {d.row + 1}
    {/snippet}
    {#snippet column(d)}
      {d.col + 1}
    {/snippet}
    {#snippet message(d)}
      {d.message}
    {/snippet}
  </ListView>
  {/if}
</div>

<div class="pane">
  <div class='hlayout status'>
    <span class='flexgrow scroll'>
      {$status}
    </span>
    {#if $progress !== undefined}
      <hr>
      <span>
        <progress max="1" value={$progress}></progress>
      </span>
    {/if}
    <hr/>
    <span>
      {posStatus}
    </span>
    <hr/>
    <span>
      {parsedStatus}
    </span>
  </div>
</div>

</div>

<style lang='scss'>
  label {
    font-size: 85%;
  }

  .pane {
    padding: 2px;
  }

  textarea {
    width: 100%;
    resize: none;
    overflow: visible;
    border-radius: 2px;
    border: 1px solid gray;
    padding: 5px;
    box-sizing: border-box;
  }

  iframe {
    border: 1px solid gray;
    border-radius: 3px;
    box-sizing: border-box;
    position: sticky;

    &.inverted {
      @media (prefers-color-scheme: dark) {
        filter: invert(100%);
      }
    }
  }

  .ast {
    flex-grow: 1;
    overflow-y: scroll;
    border-radius: 3px;
    padding: 5px;
  }

  .status {
    font-size: 85%;
    border-radius: 3px;
    padding: 0 10px;

    @media (prefers-color-scheme: light) {
      border: 1px solid pink;
      background-color: lightpink;
    }
    @media (prefers-color-scheme: dark) {
      border: 1px solid rgb(118, 81, 147);
      background-color: rgb(66, 53, 79);
    }

    span {
      display: inline-block;
      padding: 0 5px;

      &.scroll {
        overflow-x: scroll;
      }
    }

    button {
      appearance: none;
      font-size: 100%;
      font-family: inherit;
      display: inline-block;
      background-color: transparent;
      border: none;
      border-radius: 0;
      box-shadow: none;
      margin: 0;

      &:hover {
        background-color: color-mix(in srgb, lightpink, white 40%);
      }
    }

    hr {
      width: 0;
      border-left: 1px solid white;
      border-right: none;
      border-top: none;
      border-bottom: none;
      margin: 0 5px;
    }
  }
</style>
