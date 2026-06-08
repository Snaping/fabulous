import { CSSParser, ParsedCSSResult } from '../types';
import { parseCSSRules, createParsedResult, getLineNumber, stripCSSComments } from '../utils/cssParser';

export class SvelteParser implements CSSParser {
  sourceType = 'svelte' as const;

  canParse(filePath: string, content: string): boolean {
    if (!filePath.endsWith('.svelte')) {
      return false;
    }
    return this.hasRootStyleTag(content);
  }

  parse(filePath: string, content: string): ParsedCSSResult {
    const styleBlocks = this.extractRootStyleTags(content);
    const allProperties = [];

    for (const block of styleBlocks) {
      const offset = getLineNumber(content, block.startIndex);
      const properties = parseCSSRules(block.css, filePath, {
        type: 'svelte',
        label: 'Svelte',
        icon: '💍'
      }, offset - 1);
      allProperties.push(...properties);
    }

    return createParsedResult(allProperties, 'svelte');
  }

  private hasRootStyleTag(content: string): boolean {
    const rootLevel = this.getRootLevelContent(content);
    return /<style[\s>]/i.test(rootLevel);
  }

  private getRootLevelContent(content: string): string {
    let depth = 0;
    let result = '';
    let inScript = false;
    let inTemplateTag = false;
    let i = 0;

    while (i < content.length) {
      if (content.substring(i, i + 7) === '<script') {
        inScript = true;
        depth++;
        i += 7;
        continue;
      }
      if (content.substring(i, i + 9) === '</script>') {
        inScript = false;
        depth = Math.max(0, depth - 1);
        i += 9;
        continue;
      }
      if (content.substring(i, i + 8) === '<template') {
        inTemplateTag = true;
        depth++;
        i += 8;
        continue;
      }
      if (content.substring(i, i + 9) === '</template>') {
        inTemplateTag = false;
        depth = Math.max(0, depth - 1);
        i += 9;
        continue;
      }
      if (!inScript && !inTemplateTag && depth === 0) {
        result += content[i];
      }
      i++;
    }

    return result;
  }

  private extractRootStyleTags(content: string): Array<{ css: string; startIndex: number }> {
    const results: Array<{ css: string; startIndex: number }> = [];
    const rootContent = this.getRootLevelContent(content);
    
    const styleRegex = /<style[^>]*>([\s\S]*?)<\/style>/gi;
    let styleMatch;

    while ((styleMatch = styleRegex.exec(rootContent)) !== null) {
      const css = styleMatch[1] || '';
      const tagStartIndex = this.findOriginalIndex(content, styleMatch.index, rootContent);
      const cssStartInTag = styleMatch[0].indexOf('>') + 1;
      
      results.push({
        css: stripCSSComments(css),
        startIndex: tagStartIndex + cssStartInTag
      });
    }

    return results;
  }

  private findOriginalIndex(content: string, rootIndex: number, rootContent: string): number {
    let depth = 0;
    let inScript = false;
    let inTemplateTag = false;
    let rootPos = 0;
    let i = 0;

    while (i < content.length && rootPos < rootIndex) {
      if (content.substring(i, i + 7) === '<script') {
        inScript = true;
        depth++;
        i += 7;
        continue;
      }
      if (content.substring(i, i + 9) === '</script>') {
        inScript = false;
        depth = Math.max(0, depth - 1);
        i += 9;
        continue;
      }
      if (content.substring(i, i + 8) === '<template') {
        inTemplateTag = true;
        depth++;
        i += 8;
        continue;
      }
      if (content.substring(i, i + 9) === '</template>') {
        inTemplateTag = false;
        depth = Math.max(0, depth - 1);
        i += 9;
        continue;
      }
      if (!inScript && !inTemplateTag && depth === 0) {
        rootPos++;
      }
      i++;
    }

    return i;
  }
}
