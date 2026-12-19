<script lang="ts">
  // Plano 84: cabeçalho com o token e o nome; embaixo de cada etapa, o que foi escolhido
  let { steps, selected, onselect, head = null }:
    { steps: { id: string; label: string; icon: string; status: string; warn: boolean; detail?: string }[];
      selected: string; onselect: (id: string) => void;
      head?: { name: string; img: string | null; initial: string; sub: string;
        watchImage: (box: HTMLElement, image: HTMLImageElement, src: string, options: { onerror: () => void }) => void } | null } = $props();
  let tokenFailed = $state(false);
  function watchToken(node: HTMLImageElement) {
    if (head?.img && node.parentElement) head.watchImage(node.parentElement, node, head.img, { onerror: () => { tokenFailed = true; } });
  }
</script>

<nav class="a5-steps" aria-label="Etapas do assistente">
  {#if head}
    <div class="a5-steps-head">
      <span class="a5-steps-tok">
        {#if head.img && !tokenFailed}<img use:watchToken alt="" draggable="false" />{:else}{head.initial}{/if}
      </span>
      <span class="a5-steps-who"><b>{head.name}</b><small>{head.sub}</small></span>
    </div>
  {/if}
  {#each steps as step, i (step.id)}
    <button type="button" class:on={selected === step.id} class:warn={step.warn}
      aria-current={selected === step.id ? 'step' : undefined} data-step={step.id} onclick={() => onselect(step.id)}>
      <span class="a5-n">{i + 1}</span>
      {@html step.icon}
      <span class="grow a5-step-txt"><span>{step.label}</span>{#if step.detail}<small>{step.detail}</small>{/if}</span>
      {@html step.status}
    </button>
  {/each}
</nav>
