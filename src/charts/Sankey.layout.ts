import {
  sankey as d3Sankey,
  type SankeyLink as D3SankeyLink,
  type SankeyNode as D3SankeyNode,
} from 'd3-sankey';
import { formatNumber } from '../core/format';
import { fitText, measureTextWidth, resolveVerticalLabels } from '../core/text';
import type { Rect } from '../core/types';

export interface SankeyNodeInput {
  id: string;
  label?: string;
  column?: number;
  color?: string;
  highlight?: boolean;
}

export interface SankeyLinkInput {
  source: string;
  target: string;
  value: number;
  highlight?: boolean;
}

export interface SankeyNodeLayout {
  id: string;
  index: number;
  column: number;
  label: string;
  value: number;
  highlighted: boolean;
  color?: string;
  rect: Rect;
  labelText: string;
  valueText: string;
  fontSize: number;
  valueFontSize: number;
  labelBox: Rect;
  labelAnchor: 'start' | 'end';
  leaderPath: string | null;
}

export interface SankeyLinkLayout {
  index: number;
  sourceId: string;
  targetId: string;
  sourceIndex: number;
  targetIndex: number;
  value: number;
  highlighted: boolean;
  width: number;
  path: string;
  topPath: string;
  bottomPath: string;
  centerPath: string;
}

export interface SankeyLayout {
  width: number;
  height: number;
  stageRect: Rect;
  columnCount: number;
  nodes: SankeyNodeLayout[];
  links: SankeyLinkLayout[];
}

export interface LayoutSankeyInput {
  nodes: readonly SankeyNodeInput[];
  links: readonly SankeyLinkInput[];
  width: number;
  height: number;
  scale?: number;
  highlight?: string;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  compact?: boolean;
  formatValue?: (value: number) => string;
}

type RawNode = {
  id: string;
  label: string;
  inputIndex: number;
  explicitColumn?: number;
  color?: string;
  highlighted: boolean;
};

type RawLink = {
  source: string;
  target: string;
  value: number;
  inputIndex: number;
  highlighted: boolean;
};

const isResolvedNode = (
  end: number | string | D3SankeyNode<RawNode, RawLink>,
): end is D3SankeyNode<RawNode, RawLink> => typeof end === 'object' && end !== null;

/** Keeps only positive edges that preserve DAG acyclicity so d3-sankey never throws. */
const filterAcyclicLinks = (
  links: readonly SankeyLinkInput[],
  knownIds: ReadonlySet<string>,
): Array<SankeyLinkInput & { inputIndex: number }> => {
  const adj = new Map<string, string[]>();
  const accepted: Array<SankeyLinkInput & { inputIndex: number }> = [];

  const reaches = (from: string, target: string): boolean => {
    const stack = [from];
    const seen = new Set<string>();
    while (stack.length > 0) {
      const cur = stack.pop()!;
      if (cur === target) return true;
      if (seen.has(cur)) continue;
      seen.add(cur);
      for (const next of adj.get(cur) ?? []) stack.push(next);
    }
    return false;
  };

  links.forEach((link, inputIndex) => {
    if (
      !Number.isFinite(link.value) ||
      link.value <= 0 ||
      link.source === link.target ||
      !knownIds.has(link.source) ||
      !knownIds.has(link.target)
    ) {
      return;
    }
    if (reaches(link.target, link.source)) return;
    const list = adj.get(link.source) ?? [];
    list.push(link.target);
    adj.set(link.source, list);
    accepted.push({ ...link, inputIndex });
  });
  return accepted;
};

export const layoutSankey = (input: LayoutSankeyInput): SankeyLayout => {
  const scale = input.scale ?? 1;
  const width = Math.max(200, input.width);
  const height = Math.max(120, input.height);

  const nodeById = new Map<string, SankeyNodeInput & { inputIndex: number }>();
  input.nodes.forEach((n, inputIndex) => {
    if (!nodeById.has(n.id)) nodeById.set(n.id, { ...n, inputIndex });
  });
  const validLinks = filterAcyclicLinks(input.links, new Set(nodeById.keys()));
  if (validLinks.length === 0) {
    return {
      width,
      height,
      stageRect: { x: 0, y: 0, width, height },
      columnCount: 0,
      nodes: [],
      links: [],
    };
  }

  const usedIds = new Set<string>();
  for (const link of validLinks) {
    usedIds.add(link.source);
    usedIds.add(link.target);
  }

  const rawNodes: RawNode[] = [...usedIds].map((id) => {
    const n = nodeById.get(id)!;
    const hl =
      input.highlight !== undefined
        ? n.id === input.highlight || n.label === input.highlight
        : n.highlight === true;
    return {
      id: n.id,
      label: n.label ?? n.id,
      inputIndex: n.inputIndex,
      explicitColumn: n.column,
      color: n.color,
      highlighted: hl,
    };
  });

  const rawLinks: RawLink[] = validLinks.map((l) => ({
    source: l.source,
    target: l.target,
    value: l.value,
    inputIndex: l.inputIndex,
    highlighted: l.highlight === true,
  }));

  const gutterW = Math.round(Math.min(width * 0.25, Math.max(140 * scale, width * 0.19)));
  const labelGap = Math.round(14 * scale);
  const padY = Math.round(14 * scale);
  const stageRect: Rect = {
    x: gutterW + labelGap,
    y: padY,
    width: Math.max(100, width - (gutterW + labelGap) * 2),
    height: Math.max(80, height - padY * 2),
  };

  const nodeW = Math.round(18 * scale);
  const approxPerCol = Math.max(2, Math.ceil(rawNodes.length / 2));
  const nodeGap = Math.max(
    Math.round(8 * scale),
    Math.min(Math.round(22 * scale), Math.floor((stageRect.height * 0.35) / approxPerCol)),
  );

  const generator = d3Sankey<RawNode, RawLink>()
    .nodeId((d) => d.id)
    .nodeWidth(nodeW)
    .nodePadding(nodeGap)
    .nodeAlign((node, n) => {
      if (node.explicitColumn !== undefined) {
        return Math.max(0, Math.min(n - 1, Math.round(node.explicitColumn)));
      }
      return node.sourceLinks && node.sourceLinks.length > 0 ? (node.depth ?? 0) : n - 1;
    })
    .extent([
      [stageRect.x, stageRect.y],
      [stageRect.x + stageRect.width, stageRect.y + stageRect.height],
    ]);

  const graph = generator({ nodes: rawNodes, links: rawLinks });
  const xs = [...new Set(graph.nodes.map((n) => Math.round(n.x0 ?? 0)))].sort((a, b) => a - b);
  const colIndexByX = new Map(xs.map((x, idx) => [x, idx]));
  const columnCount = xs.length;
  const minFont = Math.round(26 * scale);
  const nameFont = Math.round(28 * scale);
  const valFont = Math.round(26 * scale);
  const colStep = columnCount > 1 ? (stageRect.width - nodeW) / (columnCount - 1) : stageRect.width;

  const grouped = new Map<number, Array<D3SankeyNode<RawNode, RawLink>>>();
  for (const node of graph.nodes) {
    const col = colIndexByX.get(Math.round(node.x0 ?? 0)) ?? 0;
    const list = grouped.get(col) ?? [];
    list.push(node);
    grouped.set(col, list);
  }

  const nodeLayouts: SankeyNodeLayout[] = [];
  for (const [col, colNodes] of grouped.entries()) {
    const isLeft = col === 0;
    const isRight = col === columnCount - 1;
    const anchor: 'start' | 'end' = isLeft ? 'end' : 'start';
    const maxW = isLeft || isRight ? gutterW : Math.max(90 * scale, colStep * 0.56);

    const prepared = colNodes.map((n) => {
      const value = n.value ?? 0;
      const valueText = input.formatValue
        ? input.formatValue(value)
        : formatNumber(value, {
            decimals: input.decimals,
            prefix: input.prefix,
            suffix: input.suffix,
            compact: input.compact,
          });
      const fitted = fitText(n.label, {
        maxWidth: maxW,
        preferredSize: nameFont,
        minSize: minFont,
        maxLines: 1,
        profile: 'text',
      });
      const vw = measureTextWidth(valueText, valFont, 'figures');
      const boxW = Math.min(maxW, Math.max(fitted.width, vw));
      const boxH = Math.round(fitted.fontSize * 1.1 + valFont * 1.15);
      const y0 = n.y0 ?? 0;
      const y1 = n.y1 ?? y0;
      return {
        n,
        value,
        valueText,
        labelText: fitted.lines[0] ?? '',
        fontSize: fitted.fontSize,
        boxW,
        boxH,
        cy: (y0 + y1) / 2,
      };
    });

    const slots = resolveVerticalLabels(
      prepared.map((p) => ({ id: p.n.id, target: p.cy, size: p.boxH })),
      0,
      height,
      Math.round(10 * scale),
    );
    const slotById = new Map(slots.map((s) => [s.id, s]));

    for (const p of prepared) {
      const slot = slotById.get(p.n.id);
      const x0 = p.n.x0 ?? 0;
      const x1 = p.n.x1 ?? x0 + nodeW;
      const y0 = p.n.y0 ?? 0;
      const y1 = p.n.y1 ?? y0;
      const boxY = slot ? slot.start : p.cy - p.boxH / 2;
      const boxH = slot ? slot.size : p.boxH;
      const boxX = isLeft
        ? Math.max(0, x0 - labelGap - p.boxW)
        : Math.min(width - p.boxW, x1 + labelGap);
      const labelCy = boxY + boxH / 2;
      const displaced = Math.abs(labelCy - p.cy) > 5 * scale;
      const edgeX = isLeft ? x0 : x1;
      const labelEdgeX = isLeft ? boxX + p.boxW + 4 * scale : boxX - 4 * scale;
      const leaderPath = displaced
        ? `M ${edgeX.toFixed(1)} ${p.cy.toFixed(1)} L ${labelEdgeX.toFixed(1)} ${labelCy.toFixed(1)}`
        : null;

      nodeLayouts.push({
        id: p.n.id,
        index: p.n.index ?? nodeLayouts.length,
        column: col,
        label: p.n.label,
        value: p.value,
        highlighted: p.n.highlighted,
        color: p.n.color,
        rect: { x: x0, y: y0, width: Math.max(1, x1 - x0), height: Math.max(0, y1 - y0) },
        labelText: p.labelText,
        valueText: p.valueText,
        fontSize: p.fontSize,
        valueFontSize: valFont,
        labelBox: { x: boxX, y: boxY, width: p.boxW, height: boxH },
        labelAnchor: anchor,
        leaderPath,
      });
    }
  }

  nodeLayouts.sort((a, b) => a.column - b.column || a.rect.y - b.rect.y);
  const nodeIndexById = new Map(nodeLayouts.map((n, i) => [n.id, i]));
  const hlNodeIds = new Set(nodeLayouts.filter((n) => n.highlighted).map((n) => n.id));

  const links: SankeyLinkLayout[] = [];
  graph.links.forEach((link: D3SankeyLink<RawNode, RawLink>, idx) => {
    if (!isResolvedNode(link.source) || !isResolvedNode(link.target)) return;
    const sx = link.source.x1 ?? 0;
    const tx = link.target.x0 ?? 0;
    const mx = (sx + tx) / 2;
    const w = Math.max(0.5, link.width ?? 0);
    const sy0 = (link.y0 ?? 0) - w / 2;
    const sy1 = (link.y0 ?? 0) + w / 2;
    const ty0 = (link.y1 ?? 0) - w / 2;
    const ty1 = (link.y1 ?? 0) + w / 2;
    const topPath = `M ${sx.toFixed(1)} ${sy0.toFixed(1)} C ${mx.toFixed(1)} ${sy0.toFixed(1)}, ${mx.toFixed(1)} ${ty0.toFixed(1)}, ${tx.toFixed(1)} ${ty0.toFixed(1)}`;
    const bottomPath = `M ${sx.toFixed(1)} ${sy1.toFixed(1)} C ${mx.toFixed(1)} ${sy1.toFixed(1)}, ${mx.toFixed(1)} ${ty1.toFixed(1)}, ${tx.toFixed(1)} ${ty1.toFixed(1)}`;
    const path = `${topPath} L ${tx.toFixed(1)} ${ty1.toFixed(1)} C ${mx.toFixed(1)} ${ty1.toFixed(1)}, ${mx.toFixed(1)} ${sy1.toFixed(1)}, ${sx.toFixed(1)} ${sy1.toFixed(1)} Z`;
    const centerPath = `M ${sx.toFixed(1)} ${(link.y0 ?? 0).toFixed(1)} C ${mx.toFixed(1)} ${(link.y0 ?? 0).toFixed(1)}, ${mx.toFixed(1)} ${(link.y1 ?? 0).toFixed(1)}, ${tx.toFixed(1)} ${(link.y1 ?? 0).toFixed(1)}`;
    links.push({
      index: idx,
      sourceId: link.source.id,
      targetId: link.target.id,
      sourceIndex: nodeIndexById.get(link.source.id) ?? 0,
      targetIndex: nodeIndexById.get(link.target.id) ?? 0,
      value: link.value,
      highlighted:
        link.highlighted || hlNodeIds.has(link.source.id) || hlNodeIds.has(link.target.id),
      width: w,
      path,
      topPath,
      bottomPath,
      centerPath,
    });
  });

  return { width, height, stageRect, columnCount, nodes: nodeLayouts, links };
};
