import * as vscode from 'vscode';
import { CSSPropertiesPanel } from './panels/CSSPropertiesPanel';

export function activate(context: vscode.ExtensionContext): void {
  console.log('CSS Properties Sidebar extension is now active!');

  const viewProvider = new (class implements vscode.WebviewViewProvider {
    private _panel?: CSSPropertiesPanel;

    resolveWebviewView(
      webviewView: vscode.WebviewView,
      _context: vscode.WebviewViewResolveContext,
      _token: vscode.CancellationToken
    ): void {
      this._panel = CSSPropertiesPanel.createForWebviewView(
        webviewView,
        context.extensionUri
      );

      webviewView.onDidDispose(() => {
        this._panel?.dispose();
        this._panel = undefined;
      });
    }
  })();

  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider(
      CSSPropertiesPanel.viewType,
      viewProvider
    )
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('cssPropertiesSidebar.refresh', () => {
      const panel = CSSPropertiesPanel['currentPanel'];
      if (panel) {
        panel.refresh();
      }
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('cssPropertiesSidebar.copyProperty', (text: string) => {
      vscode.env.clipboard.writeText(text);
      vscode.window.showInformationMessage('Property copied to clipboard!');
    })
  );

  context.subscriptions.push(
    vscode.workspace.onDidChangeConfiguration(e => {
      if (e.affectsConfiguration('cssPropertiesSidebar')) {
        const panel = CSSPropertiesPanel['currentPanel'];
        if (panel) {
          panel.refresh();
        }
      }
    })
  );
}

export function deactivate(): void {
  console.log('CSS Properties Sidebar extension is now deactivated.');
}
