declare module "d3-cloud" {
  export interface CloudWord {
    text: string;
    size: number;
    x?: number;
    y?: number;
    rotate?: number;
    font?: string;
    weight?: string | number;
    padding?: number;
    [key: string]: unknown;
  }

  export interface CloudLayout {
    size(value: [number, number]): CloudLayout;
    words(value: CloudWord[]): CloudLayout;
    padding(value: number): CloudLayout;
    rotate(value: (word: CloudWord) => number): CloudLayout;
    font(value: string | ((word: CloudWord) => string)): CloudLayout;
    fontSize(value: (word: CloudWord) => number): CloudLayout;
    spiral(value: string): CloudLayout;
    random(value: () => number): CloudLayout;
    on(type: "end", listener: (words: CloudWord[], bounds?: unknown) => void): CloudLayout;
    start(): CloudLayout;
    stop(): CloudLayout;
  }

  export default function cloud(): CloudLayout;
}

declare module "d3-sankey" {
  export interface SankeyNode {
    [key: string]: unknown;
  }
  export interface SankeyLink {
    [key: string]: unknown;
  }
  export function sankey<N extends SankeyNode, L extends SankeyLink>(): any;
  export function sankeyJustify(node: any, n: number): number;
  export function sankeyLeft(node: any, n: number): number;
  export function sankeyRight(node: any, n: number): number;
  export function sankeyCenter(node: any, n: number): number;
}
