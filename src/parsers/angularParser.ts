import { CSSParser, ParsedCSSResult } from '../types';
import { parseCSSRules, createParsedResult, getLineNumber, stripCSSComments } from '../utils/cssParser';

export class AngularParser implements CSSParser {
  sourceType = 'angular' as const;

  canParse(filePath: string, content: string): boolean {
    if (!filePath.endsWith('.ts') && !filePath.endsWith('.component.ts')) {
      return false;
    }
    return this.hasComponentStyles(content);
  }

  parse(filePath: string, content: string): ParsedCSSResult {
    const styleBlocks = this.extractComponentStyles(content);
    const allProperties = [];

    for (const block of styleBlocks) {
      const offset = getLineNumber(content, block.startIndex);
      const properties = parseCSSRules(block.css, filePath, {
        type: 'angular',
        label: 'Angular',
        icon: '🌛'
      }, offset - 1);
      allProperties.push(...properties);
    }

    return createParsedResult(allProperties, 'angular');
  }

  private hasComponentStyles(content: string): boolean {
    return /@Component\s*\(\s*{[\s\S]*?styles\s*:\s*\[/.test(content);
  }

  private extractComponentStyles(content: string): Array<{ css: string; startIndex: number }> {
    const results: Array<{ css: string; startIndex: number }> = [];
    const componentRegex = /@Component\s*\(\s*{([\s\S]*?)}\s*\)/g;
    let componentMatch;

    while ((componentMatch = componentRegex.exec(content)) !== null) {
      const componentBody = componentMatch[1];
      const componentStart = componentMatch.index;
      
      const stylesMatch = componentBody.match(/styles\s*:\s*\[([\s\S]*?)\]/);
      if (stylesMatch && stylesMatch.index !== undefined) {
        const stylesArrayContent = stylesMatch[1];
        const stylesStartInComponent = stylesMatch.index;
        const arrayStartInStyles = stylesArrayContent.indexOf('`');
        
        if (arrayStartInStyles !== -1) {
          const templateLiterals = this.extractTemplateLiterals(stylesArrayContent);
          
          for (const lit of templateLiterals) {
            const css = stripCSSComments(lit.content);
            const litStartInStyles = lit.startIndex;
            const cssStart = litStartInStyles + 1;
            
            results.push({
              css,
              startIndex: componentStart + stylesStartInComponent + arrayStartInStyles + cssStart
            });
          }
        }
      }
    }

    return results;
  }

  private extractTemplateLiterals(content: string): Array<{ content: string; startIndex: number }> {
    const results: Array<{ content: string; startIndex: number }> = [];
    const templateRegex = /`([^`]*?)`/g;
    let match;

    while ((match = templateRegex.exec(content)) !== null) {
      results.push({
        content: match[1] || '',
        startIndex: match.index
      });
    }

    return results;
  }
}
