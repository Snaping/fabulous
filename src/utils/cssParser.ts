import * as css from 'css';
import { CSSProperty, CSSSource, ParsedCSSResult, SourceType } from '../types';

export function parseCSSRules(
  cssContent: string,
  filePath: string,
  source: CSSSource,
  contentOffset: number = 0
): CSSProperty[] {
  const properties: CSSProperty[] = [];
  
  try {
    const cleanedCSS = stripCSSComments(cssContent);
    const ast = css.parse(cleanedCSS, { silent: true });
    
    if (ast.stylesheet?.rules) {
      processRules(ast.stylesheet.rules, properties, filePath, source, contentOffset);
    }
  } catch (e) {
    parseCSSFallback(cssContent, properties, filePath, source, contentOffset);
  }
  
  return properties;
}

function processRules(
  rules: any[],
  properties: CSSProperty[],
  filePath: string,
  source: CSSSource,
  contentOffset: number
): void {
  for (const rule of rules) {
    if (rule.type === 'rule' && rule.selectors && rule.declarations) {
      const selector = rule.selectors.join(', ');
      const ruleLine = (rule.position?.start?.line || 1) + contentOffset;
      
      for (const decl of rule.declarations) {
        if (decl.type === 'declaration' && decl.property && decl.value) {
          properties.push({
            property: decl.property.trim(),
            value: decl.value.trim(),
            selector,
            source,
            filePath,
            line: (decl.position?.start?.line || ruleLine) + contentOffset
          });
        }
      }
    } else if (rule.type === 'media' && rule.rules) {
      processRules(rule.rules, properties, filePath, source, contentOffset);
    } else if (rule.type === 'supports' && rule.rules) {
      processRules(rule.rules, properties, filePath, source, contentOffset);
    }
  }
}

function parseCSSFallback(
  cssContent: string,
  properties: CSSProperty[],
  filePath: string,
  source: CSSSource,
  contentOffset: number
): void {
  const ruleRegex = /([^{]+)\{([^}]+)\}/g;
  let match;
  
  while ((match = ruleRegex.exec(cssContent)) !== null) {
    const selector = match[1].trim();
    const body = match[2];
    
    if (selector && !selector.startsWith('@')) {
      const line = getLineNumber(cssContent, match.index) + contentOffset;
      extractDeclarations(body, selector, properties, filePath, source, line);
    }
  }
}

function extractDeclarations(
  body: string,
  selector: string,
  properties: CSSProperty[],
  filePath: string,
  source: CSSSource,
  baseLine: number
): void {
  const declRegex = /([a-zA-Z-]+)\s*:\s*([^;]+);?/g;
  let declMatch;
  
  while ((declMatch = declRegex.exec(body)) !== null) {
    const property = declMatch[1].trim();
    const value = declMatch[2].trim();
    
    if (property && value) {
      properties.push({
        property,
        value,
        selector,
        source,
        filePath,
        line: baseLine + getLineNumber(body, declMatch.index) - 1
      });
    }
  }
}

export function stripCSSComments(content: string): string {
  return content.replace(/\/\*[\s\S]*?\*\//g, '');
}

export function getLineNumber(content: string, index: number): number {
  return content.substring(0, index).split('\n').length;
}

export function createSource(type: SourceType): CSSSource {
  const sourceMap: Record<SourceType, { label: string; icon: string }> = {
    'css-in-js': { label: 'CSS-in-JS', icon: '💅' },
    'css': { label: 'CSS', icon: '🎨' },
    'scss': { label: 'SCSS', icon: '🌈' },
    'html': { label: 'HTML', icon: '🌏' },
    'angular': { label: 'Angular', icon: '🌛' },
    'vue': { label: 'Vue', icon: '🌟' },
    'svelte': { label: 'Svelte', icon: '💍' }
  };
  
  return {
    type,
    ...sourceMap[type]
  };
}

export function createParsedResult(
  properties: CSSProperty[],
  type: SourceType
): ParsedCSSResult {
  return {
    properties,
    source: createSource(type)
  };
}
