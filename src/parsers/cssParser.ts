import { CSSParser, ParsedCSSResult } from '../types';
import { parseCSSRules, createParsedResult } from '../utils/cssParser';

export class CSSFileParser implements CSSParser {
  sourceType = 'css' as const;

  canParse(filePath: string, _content?: string): boolean {
    return filePath.endsWith('.css');
  }

  parse(filePath: string, content: string): ParsedCSSResult {
    const properties = parseCSSRules(content, filePath, {
      type: 'css',
      label: 'CSS',
      icon: '🎨'
    });
    return createParsedResult(properties, 'css');
  }
}
