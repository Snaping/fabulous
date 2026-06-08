export interface CSSProperty {
  property: string;
  value: string;
  selector: string;
  source: CSSSource;
  filePath: string;
  line: number;
}

export interface CSSSource {
  type: SourceType;
  label: string;
  icon: string;
}

export type SourceType = 
  | 'css-in-js'
  | 'css'
  | 'scss'
  | 'html'
  | 'angular'
  | 'vue'
  | 'svelte';

export interface ParsedCSSResult {
  properties: CSSProperty[];
  source: CSSSource;
}

export interface CSSParser {
  canParse(filePath: string, content: string): boolean;
  parse(filePath: string, content: string): ParsedCSSResult;
  sourceType: SourceType;
}
