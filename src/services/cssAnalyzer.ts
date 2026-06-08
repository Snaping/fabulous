import * as vscode from 'vscode';
import { CSSProperty, SourceType } from '../types';
import { ParserManager } from '../parsers/parserManager';

export interface AnalyzedProperties {
  byProperty: Map<string, CSSProperty[]>;
  bySource: Map<SourceType, CSSProperty[]>;
  byFile: Map<string, CSSProperty[]>;
  allProperties: CSSProperty[];
  propertyCount: number;
  uniqueProperties: string[];
}

export class CSSAnalyzer {
  private parserManager: ParserManager;

  constructor() {
    this.parserManager = new ParserManager();
  }

  public async analyzeActiveEditor(): Promise<AnalyzedProperties | null> {
    const editor = vscode.window.activeTextEditor;
    if (!editor) {
      return null;
    }

    const doc = editor.document;
    const content = doc.getText();
    const properties = this.parserManager.parseFile(doc.fileName, content);
    
    return this.analyzeProperties(properties);
  }

  public async analyzeWorkspace(): Promise<AnalyzedProperties> {
    const properties = await this.parserManager.parseWorkspaceFiles();
    return this.analyzeProperties(properties);
  }

  public analyzeProperties(properties: CSSProperty[]): AnalyzedProperties {
    const byProperty = new Map<string, CSSProperty[]>();
    const bySource = new Map<SourceType, CSSProperty[]>();
    const byFile = new Map<string, CSSProperty[]>();

    for (const prop of properties) {
      if (!byProperty.has(prop.property)) {
        byProperty.set(prop.property, []);
      }
      byProperty.get(prop.property)!.push(prop);

      if (!bySource.has(prop.source.type)) {
        bySource.set(prop.source.type, []);
      }
      bySource.get(prop.source.type)!.push(prop);

      if (!byFile.has(prop.filePath)) {
        byFile.set(prop.filePath, []);
      }
      byFile.get(prop.filePath)!.push(prop);
    }

    const uniqueProperties = Array.from(byProperty.keys()).sort();

    return {
      byProperty,
      bySource,
      byFile,
      allProperties: properties,
      propertyCount: properties.length,
      uniqueProperties
    };
  }

  public searchProperties(
    analyzed: AnalyzedProperties,
    query: string
  ): CSSProperty[] {
    if (!query.trim()) {
      return analyzed.allProperties;
    }

    const lowerQuery = query.toLowerCase();
    return analyzed.allProperties.filter(prop =>
      prop.property.toLowerCase().includes(lowerQuery) ||
      prop.value.toLowerCase().includes(lowerQuery) ||
      prop.selector.toLowerCase().includes(lowerQuery)
    );
  }

  public getPropertiesByName(
    analyzed: AnalyzedProperties,
    propertyName: string
  ): CSSProperty[] {
    return analyzed.byProperty.get(propertyName) || [];
  }

  public getPropertiesBySource(
    analyzed: AnalyzedProperties,
    sourceType: SourceType
  ): CSSProperty[] {
    return analyzed.bySource.get(sourceType) || [];
  }

  public getPropertiesByFile(
    analyzed: AnalyzedProperties,
    filePath: string
  ): CSSProperty[] {
    return analyzed.byFile.get(filePath) || [];
  }

  public getPropertyUsageCount(
    analyzed: AnalyzedProperties,
    propertyName: string
  ): number {
    return analyzed.byProperty.get(propertyName)?.length || 0;
  }

  public getTopProperties(analyzed: AnalyzedProperties, limit: number = 10): Array<{
    property: string;
    count: number;
    values: string[];
  }> {
    return analyzed.uniqueProperties
      .map(prop => ({
        property: prop,
        count: this.getPropertyUsageCount(analyzed, prop),
        values: Array.from(new Set(
          analyzed.byProperty.get(prop)!.map(p => p.value)
        ))
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, limit);
  }
}
