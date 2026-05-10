export interface IconResult {
  url: string;
  rel: string;
  sizes?: string;
  type?: string;
}

export type PluginMessage =
  | { type: "INSERT"; bytes: Uint8Array; name: string; width: number; height: number }
  | { type: "INSERT_SVG"; svg: string; name: string }
  | { type: "NOTIFY"; message: string }
  | { type: "CLOSE" };
