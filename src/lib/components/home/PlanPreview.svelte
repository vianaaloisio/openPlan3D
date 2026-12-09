<script lang="ts">
  import type { Floor } from '$lib/models/types';
  import { drawPlan2D, drawPlan3D } from '$lib/utils/planPreview';

  /** A flat plan or an isometric view of one floor, drawn as SVG shapes (no editor or WebGL needed). */
  let { floor, mode = '2d', label = '' }: { floor: Floor; mode?: '2d' | '3d'; label?: string } = $props();

  const flat = $derived(drawPlan2D(floor));
  const iso = $derived(drawPlan3D(floor));
</script>

{#if mode === '2d'}
  <svg viewBox={flat.viewBox} role="img" aria-label={label} class="h-full w-full" preserveAspectRatio="xMidYMid meet">
    {#each flat.rooms as room}<polygon points={room.points} fill={room.fill} />{/each}
    {#each flat.furniture as f}
      <rect x={f.x} y={f.y} width={f.width} height={f.height} rx="4" fill={f.fill} stroke={f.stroke} stroke-width="1.5"
        transform={f.rotation ? `rotate(${f.rotation} ${f.x + f.width / 2} ${f.y + f.height / 2})` : undefined} />
    {/each}
    {#each flat.walls as w}<line x1={w.x1} y1={w.y1} x2={w.x2} y2={w.y2} stroke={w.stroke} stroke-width={w.width} stroke-linecap="square" />{/each}
    {#each flat.gaps as g}<line x1={g.x1} y1={g.y1} x2={g.x2} y2={g.y2} stroke={g.stroke} stroke-width={g.width} />{/each}
    {#each flat.glass as g}<line x1={g.x1} y1={g.y1} x2={g.x2} y2={g.y2} stroke={g.stroke} stroke-width={g.width} />{/each}
  </svg>
{:else}
  <svg viewBox={iso.viewBox} role="img" aria-label={label} class="h-full w-full" preserveAspectRatio="xMidYMid meet" stroke-linejoin="round">
    {#each iso.shapes as s}<polygon points={s.points} fill={s.fill} stroke={s.stroke} stroke-width={s.strokeWidth} />{/each}
  </svg>
{/if}
