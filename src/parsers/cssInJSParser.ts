import { CSSParser, ParsedCSSResult } from '../types';
import { parseCSSRules, createParsedResult, getLineNumber, stripCSSComments } from '../utils/cssParser';

export class CSSInJSParser implements CSSParser {
  sourceType = 'css-in-js' as const;

  private readonly cssInJSPatterns = [
    /styled\s*\.\s*\w+\s*`([^`]*?)`/g,
    /styled\s*\(\s*\w+\s*\)\s*`([^`]*?)`/g,
    /css\s*`([^`]*?)`/g,
    /@emotion\/react.*?css\s*`([^`]*?)`/g,
    /@emotion\/styled.*?`([^`]*?)`/g,
    /linaria\s*`([^`]*?)`/g,
    /@linaria.*?`([^`]*?)`/g,
    /keyframes\s*`([^`]*?)`/g,
    /injectGlobal\s*`([^`]*?)`/g,
    /createGlobalStyle\s*`([^`]*?)`/g
  ];

  canParse(filePath: string, content: string): boolean {
    const isJSFile = filePath.endsWith('.ts') || 
                     filePath.endsWith('.tsx') || 
                     filePath.endsWith('.js') || 
                     filePath.endsWith('.jsx');
    
    if (!isJSFile) {
      return false;
    }
    
    if (filePath.endsWith('.component.ts')) {
      return false;
    }
    
    return this.hasCSSInJS(content);
  }

  parse(filePath: string, content: string): ParsedCSSResult {
    const styleBlocks = this.extractCSSInJS(content);
    const allProperties = [];

    for (const block of styleBlocks) {
      const offset = getLineNumber(content, block.startIndex);
      const cleanedCSS = this.processTemplateExpressions(block.css);
      const properties = parseCSSRules(cleanedCSS, filePath, {
        type: 'css-in-js',
        label: 'CSS-in-JS',
        icon: '💅'
      }, offset - 1);
      allProperties.push(...properties);
    }

    return createParsedResult(allProperties, 'css-in-js');
  }

  private hasCSSInJS(content: string): boolean {
    for (const pattern of this.cssInJSPatterns) {
      pattern.lastIndex = 0;
      if (pattern.test(content)) {
        return true;
      }
    }
    return false;
  }

  private extractCSSInJS(content: string): Array<{ css: string; startIndex: number }> {
    const results: Array<{ css: string; startIndex: number }> = [];
    
    for (const pattern of this.cssInJSPatterns) {
      pattern.lastIndex = 0;
      let match;
      
      while ((match = pattern.exec(content)) !== null) {
        const css = match[1] || '';
        const cssStart = match.index + match[0].indexOf('`') + 1;
        
        results.push({
          css: stripCSSComments(css),
          startIndex: cssStart
        });
      }
    }

    return results;
  }

  private processTemplateExpressions(css: string): string {
    return css.replace(/\$\{[^}]*\}/g, 'inherit');
  }
}
