import { CSSParser, ParsedCSSResult } from '../types';
import { parseCSSRules, createParsedResult, stripCSSComments } from '../utils/cssParser';

export class SCSSParser implements CSSParser {
  sourceType = 'scss' as const;

  canParse(filePath: string, _content?: string): boolean {
    return filePath.endsWith('.scss') || filePath.endsWith('.sass');
  }

  parse(filePath: string, content: string): ParsedCSSResult {
    const cleanedContent = this.preprocessSCSS(content);
    const properties = parseCSSRules(cleanedContent, filePath, {
      type: 'scss',
      label: 'SCSS',
      icon: '🌈'
    });
    return createParsedResult(properties, 'scss');
  }

  private preprocessSCSS(content: string): string {
    let result = stripCSSComments(content);
    result = result.replace(/@mixin\s+[^;]+?{[\s\S]*?}/g, '');
    result = result.replace(/@function\s+[^;]+?{[\s\S]*?}/g, '');
    result = result.replace(/@include\s+[^;]+;/g, '');
    result = result.replace(/@extend\s+[^;]+;/g, '');
    result = result.replace(/\$[\w-]+\s*:\s*[^;]+;/g, '');
    result = this.unwrapNesting(result);
    return result;
  }

  private unwrapNesting(content: string): string {
    const result: string[] = [];
    const selectorStack: string[] = [];
    let braceCount = 0;
    let currentSelector = '';
    let i = 0;

    while (i < content.length) {
      const char = content[i];

      if (char === '{') {
        if (braceCount === 0 && currentSelector.trim()) {
          const sel = currentSelector.trim();
          if (!sel.startsWith('@')) {
            selectorStack.push(sel);
          }
        }
        braceCount++;
        currentSelector = '';
        result.push(char);
      } else if (char === '}') {
        braceCount--;
        if (braceCount === 0) {
          selectorStack.pop();
        }
        result.push(char);
      } else if (braceCount === 0) {
        currentSelector += char;
        result.push(char);
      } else {
        result.push(char);
      }
      i++;
    }

    return result.join('');
  }
}
