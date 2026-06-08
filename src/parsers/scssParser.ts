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
    result = this.removeBlockDirective(result, '@mixin');
    result = this.removeBlockDirective(result, '@function');
    result = result.replace(/@include\s+[^;]+;/g, '');
    result = result.replace(/@extend\s+[^;]+;/g, '');
    result = result.replace(/\$[\w-]+\s*:\s*[^;]+;/g, '');
    result = this.unwrapNesting(result);
    return result;
  }

  /**
   * Remove block directives like @mixin and @function, properly handling nested braces.
   */
  private removeBlockDirective(content: string, directive: string): string {
    let result = '';
    let i = 0;

    while (i < content.length) {
      // Check if we're at the start of the directive
      if (content.substring(i, i + directive.length) === directive) {
        // Find the opening brace
        let j = i + directive.length;
        let foundBrace = false;
        while (j < content.length) {
          if (content[j] === '{') {
            foundBrace = true;
            break;
          }
          if (content[j] === ';') {
            // It's a single-line directive declaration, skip to semicolon
            j++;
            break;
          }
          j++;
        }

        if (!foundBrace) {
          // No brace found, skip past the semicolon
          result += content.substring(i, j);
          i = j;
          continue;
        }

        // Count braces to find the matching closing brace
        let braceCount = 1;
        let k = j + 1;
        while (k < content.length && braceCount > 0) {
          if (content[k] === '{') {
            braceCount++;
          } else if (content[k] === '}') {
            braceCount--;
          }
          k++;
        }

        // Skip the entire directive block (replace with whitespace to preserve line numbers)
        const skipped = content.substring(i, k);
        result += skipped.replace(/[^\n]/g, ' ');
        i = k;
      } else {
        result += content[i];
        i++;
      }
    }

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
