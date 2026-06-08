import * as vscode from 'vscode';
import { CSSParser, CSSProperty, SourceType } from '../types';
import { CSSFileParser } from './cssParser';
import { SCSSParser } from './scssParser';
import { HTMLParser } from './htmlParser';
import { AngularParser } from './angularParser';
import { VueParser } from './vueParser';
import { SvelteParser } from './svelteParser';
import { CSSInJSParser } from './cssInJSParser';

export class ParserManager {
  private parsers: CSSParser[] = [];

  constructor() {
    this.parsers = [
      new CSSFileParser(),
      new SCSSParser(),
      new HTMLParser(),
      new AngularParser(),
      new VueParser(),
      new SvelteParser(),
      new CSSInJSParser()
    ];
  }

  public parseFile(filePath: string, content: string): CSSProperty[] {
    const allProperties: CSSProperty[] = [];

    for (const parser of this.parsers) {
      if (this.isParserEnabled(parser.sourceType) && parser.canParse(filePath, content)) {
        const result = parser.parse(filePath, content);
        allProperties.push(...result.properties);
      }
    }

    return allProperties;
  }

  public parseWorkspaceFiles(): Promise<CSSProperty[]> {
    return new Promise((resolve) => {
      const allProperties: CSSProperty[] = [];
      const workspaceFolders = vscode.workspace.workspaceFolders;

      if (!workspaceFolders) {
        resolve(allProperties);
        return;
      }

      const patterns = [
        '**/*.css',
        '**/*.scss',
        '**/*.sass',
        '**/*.html',
        '**/*.htm',
        '**/*.ts',
        '**/*.tsx',
        '**/*.js',
        '**/*.jsx',
        '**/*.vue',
        '**/*.svelte'
      ];

      const excludePatterns = [
        '**/node_modules/**',
        '**/dist/**',
        '**/build/**',
        '**/.git/**',
        '**/out/**'
      ];

      vscode.workspace.findFiles(
        `{${patterns.join(',')}}`,
        `{${excludePatterns.join(',')}}`
      ).then(async (files) => {
        for (const file of files) {
          try {
            const doc = await vscode.workspace.openTextDocument(file);
            const content = doc.getText();
            const properties = this.parseFile(file.fsPath, content);
            allProperties.push(...properties);
          } catch (e) {
            console.error(`Error parsing ${file.fsPath}:`, e);
          }
        }
        resolve(allProperties);
      });
    });
  }

  private isParserEnabled(sourceType: SourceType): boolean {
    const config = vscode.workspace.getConfiguration('cssPropertiesSidebar');
    const configMap: Record<SourceType, string> = {
      'css-in-js': 'includeCSSinJS',
      'css': 'includeCSS',
      'scss': 'includeSCSS',
      'html': 'includeHTML',
      'angular': 'includeAngular',
      'vue': 'includeVue',
      'svelte': 'includeSvelte'
    };

    const configKey = configMap[sourceType];
    return config.get<boolean>(configKey, true);
  }
}
