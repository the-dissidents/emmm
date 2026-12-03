<script lang="ts">
  import { Workspace } from "$lib/workspace/Workspace.svelte";
  import { EllipsisIcon, XIcon } from "@lucide/svelte";
  import { Collapsible, ConfigRow, ConfigTable, Tooltip } from "@the_dissidents/svelte-ui";
  import { _, locale } from "svelte-i18n";
  import { menu } from "@tauri-apps/api";
  import { PluginManager } from "$lib/plugin/Plugin.svelte";

  import * as dialog from "@tauri-apps/plugin-dialog";
  import * as fs from "@tauri-apps/plugin-fs";
  import { Debug } from '@the_dissidents/tauri-debug';

  function preferredName(names: Record<string, string>) {
    if ($locale && $locale in names)
        return names[$locale];

    const entries = Object.entries(names);
    if (entries.length > 0)
        return entries[0][1];
    return $_('plugin.unknown');
  }
</script>

{#each Workspace.plugins.instances as inst}
<Collapsible>
  {#snippet header()}
  <div class="header">
    <span>{preferredName(inst.manifest.names)}</span>
    <div class="spacer"></div>
    <Tooltip text="[{inst.manifest.id}] v.{inst.manifest.version}"/>
    <button onclick={() => Workspace.plugins.unload(inst)}>
      <XIcon />
    </button>
  </div>
  {/snippet}

  <ConfigTable>
    {#each inst.manifest.ui as item}
      {#if 'input' in item}
        <ConfigRow name={preferredName(item.names)}>
        <div class="value">
          {#if item.input == 'checkbox'}
            <input type='checkbox' class="grow"
              readonly={item.readonly}
              bind:checked={
                () => inst.getConfig(item.key) as boolean,
                (v) => inst.setConfig(item.key, v)
              } />
          {:else if item.input == 'textbox'}
            <input type='text'
              class:grow={true} class:code={item.isCode}
              readonly={item.readonly}
              bind:value={
                () => inst.getConfig(item.key) as string,
                (v) => inst.setConfig(item.key, v)
              } />
          {:else if item.input == 'textarea'}
            <textarea class:grow={true} class:code={item.isCode}
              readonly={item.readonly}
              bind:value={
                () => inst.getConfig(item.key) as string,
                (v) => inst.setConfig(item.key, v)
              }>
            </textarea>
          {:else if item.input == 'folder' || item.input == 'file'}
            <input type='text' class="grow"
              readonly={item.readonly}
              bind:value={
                () => inst.getConfig(item.key) as string,
                (v) => inst.setConfig(item.key, v)
              } />
            {#if !item.readonly}
              <button onclick={async () => {
                const result = await dialog.open({
                  directory: item.input == 'folder',
                  defaultPath: inst.getConfig(item.key) as string
                });
                if (result) inst.setConfig(item.key, result);
              }}><EllipsisIcon /></button>
            {/if}
          {:else if item.input == 'select'}
            <select class="grow" bind:value={
              () => inst.getConfig(item.key) as string,
              (v) => inst.setConfig(item.key, v)
            }>
              {#each item.options as opt}
              {@const [key, value] = typeof opt == 'string'
                  ? [opt, opt]
                  : [opt[0], preferredName(opt[1])]}
                <option value={key}>{value}</option>
              {/each}
            </select>
          {:else}
            {Debug.never(item)}
          {/if}
        </div>
        </ConfigRow>
      {:else if 'action' in item}
        <ConfigRow name=''>
          <button class="grow" onclick={() => inst.callAction(item.key)}>
            {preferredName(item.names)}
          </button>
        </ConfigRow>
      {/if}
    {:else}
      <ConfigRow name="">
        <span class="note">{$_('plugin.no-config')}</span>
      </ConfigRow>
    {/each}
  </ConfigTable>
</Collapsible>
{/each}

<hr>

<button onclick={async () => {
  const installed = [...PluginManager.listInstalled()].filter(
    ([id, _]) => !Workspace.plugins.instances.find((x) => x.manifest.id == id));

  (await menu.Menu.new({
    items: [
      ...(installed.length > 0 ? installed.map(([id, info]) => ({
        text: preferredName(info.names),
        action: () => Workspace.plugins.loadInstalled(id)
      })) : [
        {
          text: $_('plugin.no-other-plugins-installed'),
          enabled: false,
        }
      ]),
      {
        item: 'Separator'
      },
      {
        text: $_('plugin.install'),
        action: async () => {
          const path = await dialog.open({
            filters: [ { name: 'emmm plugin', extensions: ['js'] } ]
          });
          if (!path) return;
          const source = await fs.readTextFile(path);
          await Workspace.plugins.load(source, true);
          Workspace.config.dirty = true;
        }
      }
    ]
  })).popup();
}} class='veryimportant'>
  {$_('plugin.add')}
</button>

<style lang="scss">
  .grow {
    flex-grow: 1;
  }

  textarea {
    resize: vertical;
  }

  .header {
    display: flex;
    flex-direction: row;
    align-items: center;

    .spacer {
      flex-grow: 1;
    }

    button {
      padding: 2px;
      margin: 0px;
      margin-left: 5px;
    }
  }

  div.value {
    width: 100%;
    display: flex;
    flex-direction: row;
    justify-items: stretch;
  }

  hr {
    margin-block: 5px 3px;
  }
</style>
