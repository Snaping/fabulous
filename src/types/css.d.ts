declare module 'css' {
  interface Position {
    start?: { line?: number; column?: number };
    end?: { line?: number; column?: number };
    source?: string;
  }

  interface Declaration {
    type: 'declaration';
    property: string;
    value: string;
    position?: Position;
  }

  interface Rule {
    type: 'rule';
    selectors: string[];
    declarations: Declaration[];
    position?: Position;
  }

  interface Media {
    type: 'media';
    media: string;
    rules: Array<Rule | Media | Supports>;
    position?: Position;
  }

  interface Supports {
    type: 'supports';
    supports: string;
    rules: Array<Rule | Media | Supports>;
    position?: Position;
  }

  interface Comment {
    type: 'comment';
    comment: string;
    position?: Position;
  }

  interface Stylesheet {
    rules: Array<Rule | Media | Supports | Comment>;
    parsingErrors?: Array<{ message: string; line: number; column: number }>;
  }

  interface AST {
    type: 'stylesheet';
    stylesheet: Stylesheet;
  }

  function parse(css: string, options?: { silent?: boolean; source?: string }): AST;
  function stringify(ast: AST, options?: { compress?: boolean; sourcemap?: boolean }): string;
}
