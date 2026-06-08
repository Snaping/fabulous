import { CSSParser, ParsedCSSResult } from '../types';
import { parseCSSRules, createParsedResult, getLineNumber, stripCSSComments } from '../utils/cssParser';

export class HTMLParser implements CSSParser {
  sourceType = 'html' as const;

  canParse(filePath: string, content: string): boolean {
    if (!filePath.endsWith('.html') && !filePath.endsWith('.htm')) {
      return false;
    }
    return this.hasHeadStyleTag(content);
  }

  parse(filePath: string, content: string): ParsedCSSResult {
    const styleBlocks = this.extractStyleFromHead(content);
    const allProperties = [];

    for (const block of styleBlocks) {
      const offset = getLineNumber(content, block.startIndex);
      const properties = parseCSSRules(block.css, filePath, {
        type: 'html',
        label: 'HTML',
        icon: '🌏'
      }, offset - 1);
      allProperties.push(...properties);
    }

    return createParsedResult(allProperties, 'html');
  }

  private hasHeadStyleTag(content: string): boolean {
    const headMatch = content.match(/<head[\s\S]*?<\/head>/i);
    if (!headMatch) {
      return false;
    }
    return /<style[\s>]/i.test(headMatch[0]);
  }

  private extractStyleFromHead(content: string): Array<{ css: string; startIndex: number }> {
    const results: Array<{ css: string; startIndex: number }> = [];
    const headRegex = /<head[\s\S]*?<\/head>/gi;
    let headMatch;

    while ((headMatch = headRegex.exec(content)) !== null) {
      const headContent = headMatch[0];
      const headStartIndex = headMatch.index;
      
      const styleRegex = /<style[^>]*>([\s\S]*?)<\/style>/gi;
      let styleMatch;

      while ((styleMatch = styleRegex.exec(headContent)) !== null) {
        const css = styleMatch[1] || '';
        const styleStartInHead = styleMatch.index;
        const cssStartInHead = styleStartInHead + (styleMatch[0].indexOf('>') + 1);
        
        results.push({
          css: stripCSSComments(css),
          startIndex: headStartIndex + cssStartInHead
        });
      }
    }

    return results;
  }
}
