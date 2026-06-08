import * as vscode from 'vscode';
import { CSSProperty, SourceType } from '../types';
import { CSSAnalyzer, AnalyzedProperties } from '../services/cssAnalyzer';

export class CSSPropertiesPanel {
  public static readonly viewType = 'cssPropertiesSidebar';
  private static currentPanel: CSSPropertiesPanel | undefined;
  private readonly _webview: vscode.Webview;
  private readonly _extensionUri: vscode.Uri;
  private readonly _analyzer: CSSAnalyzer;
  private _disposables: vscode.Disposable[] = [];
  private _analyzedData: AnalyzedProperties | null = null;
  private _viewMode: 'active' | 'workspace' = 'active';
  private _searchQuery: string = '';
  private _filterSource: SourceType | 'all' = 'all';
  private _isLoading: boolean = false;
  private _refreshTimer: ReturnType<typeof setTimeout> | undefined;
  private readonly _isWebviewView: boolean;
  private readonly _view?: vscode.WebviewView;

  public static createOrShow(extensionUri: vscode.Uri): CSSPropertiesPanel {
    const column = vscode.ViewColumn.One;

    if (CSSPropertiesPanel.currentPanel) {
      CSSPropertiesPanel.currentPanel.reveal(column);
      return CSSPropertiesPanel.currentPanel;
    }

    const panel = vscode.window.createWebviewPanel(
      CSSPropertiesPanel.viewType,
      'CSS Properties',
      column,
      {
        enableScripts: true,
        localResourceRoots: [vscode.Uri.joinPath(extensionUri, 'media')]
      }
    );

    CSSPropertiesPanel.currentPanel = new CSSPropertiesPanel(panel, extensionUri);
    return CSSPropertiesPanel.currentPanel;
  }

  public static createForWebviewView(
    webviewView: vscode.WebviewView,
    extensionUri: vscode.Uri
  ): CSSPropertiesPanel {
    webviewView.webview.options = {
      enableScripts: true,
      localResourceRoots: [vscode.Uri.joinPath(extensionUri, 'media')]
    };

    CSSPropertiesPanel.currentPanel = new CSSPropertiesPanel(webviewView, extensionUri);
    return CSSPropertiesPanel.currentPanel;
  }

  public static revive(panel: vscode.WebviewPanel, extensionUri: vscode.Uri): CSSPropertiesPanel {
    CSSPropertiesPanel.currentPanel = new CSSPropertiesPanel(panel, extensionUri);
    return CSSPropertiesPanel.currentPanel;
  }

  private constructor(
    container: vscode.WebviewPanel | vscode.WebviewView,
    extensionUri: vscode.Uri
  ) {
    this._extensionUri = extensionUri;
    this._analyzer = new CSSAnalyzer();
    this._isWebviewView = 'onDidChangeVisibility' in container;
    
    if (this._isWebviewView) {
      this._view = container as vscode.WebviewView;
      this._webview = this._view.webview;
    } else {
      this._webview = (container as vscode.WebviewPanel).webview;
    }

    this._isLoading = true;
    this._update();
    this.refresh();

    const webviewContainer = container as any;
    
    if ('onDidDispose' in webviewContainer) {
      webviewContainer.onDidDispose(() => this.dispose(), null, this._disposables);
    }

    this._webview.onDidReceiveMessage(
      message => {
        switch (message.command) {
          case 'refresh':
            this.refresh();
            break;
          case 'search':
            this._searchQuery = message.query;
            this._update();
            break;
          case 'filterSource':
            this._filterSource = message.source;
            this._update();
            break;
          case 'switchView':
            this._viewMode = message.mode;
            this.refresh();
            break;
          case 'copy':
            this.copyToClipboard(message.text);
            break;
          case 'goToLine':
            this.goToLine(message.filePath, message.line);
            break;
        }
      },
      null,
      this._disposables
    );

    vscode.window.onDidChangeActiveTextEditor(
      () => {
        if (this._viewMode === 'active' && this._isVisible()) {
          this.refresh();
        }
      },
      null,
      this._disposables
    );

    vscode.workspace.onDidChangeTextDocument(
      (e) => {
        if (this._viewMode === 'active' &&
            this._isVisible() &&
            vscode.window.activeTextEditor?.document === e.document) {
          if (this._refreshTimer) {
            clearTimeout(this._refreshTimer);
          }
          this._refreshTimer = setTimeout(() => {
            this.refresh();
          }, 300);
        }
      },
      null,
      this._disposables
    );

    if (this._isWebviewView && this._view) {
      this._view.onDidChangeVisibility(
        () => {
          if (this._view?.visible) {
            this.refresh();
          }
        },
        null,
        this._disposables
      );
    }
  }

  private _isVisible(): boolean {
    if (this._isWebviewView && this._view) {
      return this._view.visible;
    }
    return true;
  }

  public reveal(column: vscode.ViewColumn): void {
    if (!this._isWebviewView && 'reveal' in (this as any)) {
      (this as any).reveal(column);
    }
  }

  public async refresh(): Promise<void> {
    this._isLoading = true;
    this._update();
    try {
      if (this._viewMode === 'active') {
        this._analyzedData = await this._analyzer.analyzeActiveEditor();
      } else {
        this._analyzedData = await this._analyzer.analyzeWorkspace();
      }
    } catch (e) {
      console.error('CSS Properties: refresh failed', e);
    } finally {
      this._isLoading = false;
      this._update();
    }
  }

  private _update(): void {
    this._webview.html = this._getHtmlForWebview();
  }

  private _getHtmlForWebview(): string {
    const properties = this._getFilteredProperties();
    const sourceStats = this._getSourceStats();

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>CSS Properties</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: var(--vscode-font-family);
      font-size: var(--vscode-font-size);
      color: var(--vscode-foreground);
      background: var(--vscode-editor-background);
      padding: 12px;
    }
    .header { margin-bottom: 16px; }
    .title {
      font-size: 16px;
      font-weight: 600;
      margin-bottom: 12px;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .view-toggle {
      display: flex;
      gap: 4px;
      margin-bottom: 12px;
    }
    .toggle-btn {
      flex: 1;
      padding: 6px 12px;
      border: 1px solid var(--vscode-input-border);
      background: var(--vscode-input-background);
      color: var(--vscode-foreground);
      cursor: pointer;
      font-size: 12px;
      border-radius: 4px;
      transition: all 0.15s;
    }
    .toggle-btn.active {
      background: var(--vscode-button-background);
      color: var(--vscode-button-foreground);
      border-color: var(--vscode-button-background);
    }
    .toggle-btn:hover:not(.active) {
      background: var(--vscode-inputOption-hoverBackground);
    }
    .search-box {
      width: 100%;
      padding: 8px 12px;
      border: 1px solid var(--vscode-input-border);
      background: var(--vscode-input-background);
      color: var(--vscode-input-foreground);
      border-radius: 4px;
      margin-bottom: 12px;
      font-size: 13px;
    }
    .search-box:focus {
      outline: none;
      border-color: var(--vscode-focusBorder);
    }
    .source-filters {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-bottom: 16px;
    }
    .source-tag {
      padding: 4px 10px;
      font-size: 11px;
      border-radius: 12px;
      cursor: pointer;
      border: 1px solid transparent;
      transition: all 0.15s;
      user-select: none;
    }
    .source-tag.active {
      border-color: var(--vscode-focusBorder);
    }
    .source-tag:hover {
      opacity: 0.8;
    }
    .stats {
      display: flex;
      gap: 16px;
      margin-bottom: 16px;
      padding: 12px;
      background: var(--vscode-editor-inactiveSelectionBackground);
      border-radius: 6px;
    }
    .stat-item {
      display: flex;
      flex-direction: column;
      align-items: center;
    }
    .stat-value {
      font-size: 18px;
      font-weight: 600;
      color: var(--vscode-textLink-foreground);
    }
    .stat-label {
      font-size: 11px;
      color: var(--vscode-descriptionForeground);
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    .properties-list {
      max-height: calc(100vh - 320px);
      overflow-y: auto;
    }
    .property-group {
      margin-bottom: 16px;
    }
    .property-header {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 10px;
      background: var(--vscode-editor-lineHighlightBackground);
      border-radius: 4px;
      cursor: pointer;
      transition: background 0.15s;
    }
    .property-header:hover {
      background: var(--vscode-list-hoverBackground);
    }
    .property-name {
      font-weight: 600;
      color: var(--vscode-textPreformat-foreground);
      flex: 1;
    }
    .property-count {
      font-size: 11px;
      padding: 2px 8px;
      background: var(--vscode-badge-background);
      color: var(--vscode-badge-foreground);
      border-radius: 10px;
    }
    .property-items {
      margin-top: 4px;
      padding-left: 8px;
      border-left: 2px solid var(--vscode-textSeparator-foreground);
    }
    .property-item {
      display: flex;
      flex-direction: column;
      padding: 8px 10px;
      margin: 4px 0;
      background: var(--vscode-editor-background);
      border: 1px solid var(--vscode-input-border);
      border-radius: 4px;
      cursor: pointer;
      transition: all 0.15s;
    }
    .property-item:hover {
      border-color: var(--vscode-focusBorder);
      background: var(--vscode-list-hoverBackground);
    }
    .property-value {
      font-family: var(--vscode-editor-font-family);
      font-size: 12px;
      color: var(--vscode-textLink-foreground);
      margin-bottom: 4px;
    }
    .property-meta {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 11px;
      color: var(--vscode-descriptionForeground);
    }
    .property-selector {
      font-family: var(--vscode-editor-font-family);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      max-width: 150px;
    }
    .property-source {
      display: flex;
      align-items: center;
      gap: 4px;
    }
    .source-icon { font-size: 12px; }
    .empty-state {
      text-align: center;
      padding: 40px 20px;
      color: var(--vscode-descriptionForeground);
    }
    .empty-icon {
      font-size: 48px;
      margin-bottom: 16px;
      opacity: 0.5;
    }
    .empty-title {
      font-size: 14px;
      font-weight: 600;
      margin-bottom: 8px;
    }
    .empty-desc {
      font-size: 12px;
    }
    .loading-spinner {
      width: 36px;
      height: 36px;
      margin: 0 auto 16px;
      border: 3px solid var(--vscode-input-border);
      border-top-color: var(--vscode-textLink-foreground);
      border-radius: 50%;
      animation: spin 0.8s linear infinite;
    }
    @keyframes spin {
      to { transform: rotate(360deg); }
    }
    .toolbar {
      display: flex;
      gap: 8px;
      margin-bottom: 12px;
    }
    .action-btn {
      padding: 6px 12px;
      border: 1px solid var(--vscode-input-border);
      background: var(--vscode-input-background);
      color: var(--vscode-foreground);
      cursor: pointer;
      font-size: 12px;
      border-radius: 4px;
      display: flex;
      align-items: center;
      gap: 6px;
      transition: all 0.15s;
    }
    .action-btn:hover {
      background: var(--vscode-inputOption-hoverBackground);
    }
    ::-webkit-scrollbar { width: 8px; }
    ::-webkit-scrollbar-track { background: transparent; }
    ::-webkit-scrollbar-thumb {
      background: var(--vscode-scrollbarSlider-background);
      border-radius: 4px;
    }
    ::-webkit-scrollbar-thumb:hover {
      background: var(--vscode-scrollbarSlider-hoverBackground);
    }
  </style>
</head>
<body>
  <div class="header">
    <div class="title">
      <span>🎨</span>
      <span>CSS Properties</span>
    </div>
    
    <div class="view-toggle">
      <button class="toggle-btn ${this._viewMode === 'active' ? 'active' : ''}" onclick="switchView('active')">
        Current File
      </button>
      <button class="toggle-btn ${this._viewMode === 'workspace' ? 'active' : ''}" onclick="switchView('workspace')">
        Workspace
      </button>
    </div>

    <div class="toolbar">
      <button class="action-btn" onclick="refresh()">
        <span>🔄</span> Refresh
      </button>
    </div>

    <input 
      type="text" 
      class="search-box" 
      placeholder="Search properties, values, or selectors..."
      value="${this._escapeHtml(this._searchQuery)}"
      oninput="handleSearch(this.value)"
    />

    <div class="source-filters">
      <span class="source-tag ${this._filterSource === 'all' ? 'active' : ''}" onclick="filterSource('all')" style="background: var(--vscode-badge-background);">
        All
      </span>
      ${this._renderSourceTags(sourceStats)}
    </div>

    ${this._analyzedData ? `
    <div class="stats">
      <div class="stat-item">
        <span class="stat-value">${this._analyzedData.propertyCount}</span>
        <span class="stat-label">Total</span>
      </div>
      <div class="stat-item">
        <span class="stat-value">${this._analyzedData.uniqueProperties.length}</span>
        <span class="stat-label">Unique</span>
      </div>
      <div class="stat-item">
        <span class="stat-value">${this._analyzedData.byFile.size}</span>
        <span class="stat-label">Files</span>
      </div>
      <div class="stat-item">
        <span class="stat-value">${this._analyzedData.bySource.size}</span>
        <span class="stat-label">Sources</span>
      </div>
    </div>
    ` : ''}
  </div>

  <div class="properties-list" id="propertiesList">
    ${this._renderProperties(properties)}
  </div>

  <script>
    const vscode = acquireVsCodeApi();
    
    function handleSearch(query) {
      vscode.postMessage({ command: 'search', query });
    }
    
    function filterSource(source) {
      vscode.postMessage({ command: 'filterSource', source });
    }
    
    function switchView(mode) {
      vscode.postMessage({ command: 'switchView', mode });
    }
    
    function refresh() {
      vscode.postMessage({ command: 'refresh' });
    }
    
    function copyToClipboard(text) {
      vscode.postMessage({ command: 'copy', text });
    }
    
    function goToLine(filePath, line) {
      vscode.postMessage({ command: 'goToLine', filePath, line });
    }
    
    function toggleGroup(propertyName) {
      const safeId = propertyName.replace(/[^a-zA-Z0-9]/g, '-');
      const items = document.getElementById('group-' + safeId);
      if (items) {
        items.style.display = items.style.display === 'none' ? 'block' : 'none';
      }
    }
  </script>
</body>
</html>`;
  }

  private _renderSourceTags(stats: Array<{ type: SourceType; label: string; icon: string; count: number }>): string {
    const colors: Record<SourceType, string> = {
      'css-in-js': '#ff6b9d',
      'css': '#264de4',
      'scss': '#cd6799',
      'html': '#e34c26',
      'angular': '#dd0031',
      'vue': '#42b883',
      'svelte': '#ff3e00'
    };

    return stats.map(s => `
      <span 
        class="source-tag ${this._filterSource === s.type ? 'active' : ''}" 
        onclick="filterSource('${s.type}')"
        style="background: ${colors[s.type]}20; color: ${colors[s.type]};"
      >
        <span class="source-icon">${s.icon}</span>
        ${s.label} (${s.count})
      </span>
    `).join('');
  }

  private _renderProperties(properties: CSSProperty[]): string {
    if (this._isLoading) {
      return `
        <div class="empty-state">
          <div class="loading-spinner"></div>
          <div class="empty-title">Loading CSS properties...</div>
          <div class="empty-desc">Scanning ${this._viewMode === 'active' ? 'current file' : 'workspace files'}...</div>
        </div>
      `;
    }

    if (properties.length === 0) {
      return `
        <div class="empty-state">
          <div class="empty-icon">📭</div>
          <div class="empty-title">No CSS properties found</div>
          <div class="empty-desc">${this._viewMode === 'active' 
            ? 'Open a file with CSS styles to see properties here' 
            : 'No CSS files found in the workspace'}</div>
        </div>
      `;
    }

    const grouped = this._groupByProperty(properties);
    const colors: Record<SourceType, string> = {
      'css-in-js': '#ff6b9d',
      'css': '#264de4',
      'scss': '#cd6799',
      'html': '#e34c26',
      'angular': '#dd0031',
      'vue': '#42b883',
      'svelte': '#ff3e00'
    };

    return Array.from(grouped.entries()).map(([property, items]) => {
      const safeId = property.replace(/[^a-zA-Z0-9]/g, '-');
      return `
        <div class="property-group">
          <div class="property-header" onclick="toggleGroup('${property}')">
            <span class="property-name">${this._escapeHtml(property)}</span>
            <span class="property-count">${items.length}</span>
          </div>
          <div class="property-items" id="group-${safeId}">
            ${items.map(item => `
              <div 
                class="property-item" 
                onclick="goToLine('${item.filePath.replace(/'/g, "\\'")}', ${item.line})"
              >
                <div class="property-value" onclick="event.stopPropagation(); copyToClipboard('${this._escapeHtml(item.property)}: ${this._escapeHtml(item.value)}')">
                  ${this._escapeHtml(item.value)}
                </div>
                <div class="property-meta">
                  <span class="property-selector" title="${this._escapeHtml(item.selector)}">
                    ${this._escapeHtml(item.selector)}
                  </span>
                  <span class="property-source" style="color: ${colors[item.source.type]};">
                    <span class="source-icon">${item.source.icon}</span>
                    <span>L${item.line}</span>
                  </span>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    }).join('');
  }

  private _groupByProperty(properties: CSSProperty[]): Map<string, CSSProperty[]> {
    const grouped = new Map<string, CSSProperty[]>();
    
    for (const prop of properties) {
      if (!grouped.has(prop.property)) {
        grouped.set(prop.property, []);
      }
      grouped.get(prop.property)!.push(prop);
    }
    
    return grouped;
  }

  private _getFilteredProperties(): CSSProperty[] {
    if (!this._analyzedData) {
      return [];
    }

    let properties = [...this._analyzedData.allProperties];

    if (this._searchQuery.trim()) {
      const lowerQuery = this._searchQuery.toLowerCase();
      properties = properties.filter(prop =>
        prop.property.toLowerCase().includes(lowerQuery) ||
        prop.value.toLowerCase().includes(lowerQuery) ||
        prop.selector.toLowerCase().includes(lowerQuery)
      );
    }

    if (this._filterSource !== 'all') {
      properties = properties.filter(prop => prop.source.type === this._filterSource);
    }

    return properties.sort((a, b) => a.property.localeCompare(b.property));
  }

  private _getSourceStats(): Array<{ type: SourceType; label: string; icon: string; count: number }> {
    if (!this._analyzedData) {
      return [];
    }

    const sourceIcons: Record<SourceType, { label: string; icon: string }> = {
      'css-in-js': { label: 'CSS-in-JS', icon: '💅' },
      'css': { label: 'CSS', icon: '🎨' },
      'scss': { label: 'SCSS', icon: '🌈' },
      'html': { label: 'HTML', icon: '🌏' },
      'angular': { label: 'Angular', icon: '🌛' },
      'vue': { label: 'Vue', icon: '🌟' },
      'svelte': { label: 'Svelte', icon: '💍' }
    };

    return Array.from(this._analyzedData.bySource.entries())
      .map(([type, props]) => ({
        type,
        ...sourceIcons[type],
        count: props.length
      }))
      .sort((a, b) => b.count - a.count);
  }

  private _escapeHtml(text: string): string {
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  private async copyToClipboard(text: string): Promise<void> {
    await vscode.env.clipboard.writeText(text);
    vscode.window.showInformationMessage(`Copied: ${text}`);
  }

  private async goToLine(filePath: string, line: number): Promise<void> {
    try {
      const doc = await vscode.workspace.openTextDocument(filePath);
      const editor = await vscode.window.showTextDocument(doc, { preview: false });
      const position = new vscode.Position(line - 1, 0);
      editor.selection = new vscode.Selection(position, position);
      editor.revealRange(
        new vscode.Range(position, position),
        vscode.TextEditorRevealType.InCenter
      );
    } catch (e) {
      vscode.window.showErrorMessage(`Could not open file: ${filePath}`);
    }
  }

  public dispose(): void {
    CSSPropertiesPanel.currentPanel = undefined;
    if (this._refreshTimer) {
      clearTimeout(this._refreshTimer);
    }
    if ('dispose' in (this._view || {})) {
      (this._view as any).dispose();
    }
    while (this._disposables.length) {
      const disposable = this._disposables.pop();
      if (disposable) {
        disposable.dispose();
      }
    }
  }
}
