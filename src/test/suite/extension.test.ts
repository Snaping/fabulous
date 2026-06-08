import * as assert from 'assert';
import * as vscode from 'vscode';
import { CSSInJSParser } from '../../parsers/cssInJSParser';
import { CSSFileParser } from '../../parsers/cssParser';
import { SCSSParser } from '../../parsers/scssParser';
import { HTMLParser } from '../../parsers/htmlParser';
import { AngularParser } from '../../parsers/angularParser';
import { VueParser } from '../../parsers/vueParser';
import { SvelteParser } from '../../parsers/svelteParser';

suite('CSS Parser Tests', () => {
  test('CSS-in-JS Parser - styled-components', () => {
    const parser = new CSSInJSParser();
    const content = `
      import styled from 'styled-components';
      
      const Button = styled.button\`
        background: blue;
        color: white;
        padding: 10px 20px;
        border-radius: 4px;
      \`;
    `;
    
    assert.strictEqual(parser.canParse('test.tsx', content), true);
    const result = parser.parse('test.tsx', content);
    assert.strictEqual(result.properties.length, 4);
    assert.strictEqual(result.source.type, 'css-in-js');
  });

  test('CSS File Parser', () => {
    const parser = new CSSFileParser();
    const content = `
      .container {
        display: flex;
        justify-content: center;
        align-items: center;
        min-height: 100vh;
      }
      
      .button {
        background-color: #007bff;
        color: white;
        padding: 10px 20px;
      }
    `;
    
    assert.strictEqual(parser.canParse('test.css', content), true);
    const result = parser.parse('test.css', content);
    assert.strictEqual(result.properties.length, 7);
    assert.strictEqual(result.source.type, 'css');
  });

  test('SCSS Parser', () => {
    const parser = new SCSSParser();
    const content = `
      $primary-color: #ff6b9d;
      
      .card {
        background: white;
        border-radius: 8px;
        box-shadow: 0 2px 8px rgba(0,0,0,0.1);
        
        &__title {
          font-size: 18px;
          font-weight: bold;
          color: $primary-color;
        }
        
        &__content {
          padding: 16px;
        }
      }
    `;
    
    assert.strictEqual(parser.canParse('test.scss', content), true);
    const result = parser.parse('test.scss', content);
    assert.ok(result.properties.length > 0);
    assert.strictEqual(result.source.type, 'scss');
  });

  test('HTML Parser - style in head', () => {
    const parser = new HTMLParser();
    const content = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Test</title>
        <style>
          body {
            margin: 0;
            font-family: Arial, sans-serif;
            background-color: #f5f5f5;
          }
          
          .header {
            background: #333;
            color: white;
            padding: 20px;
          }
        </style>
      </head>
      <body>
        <div class="header">Hello</div>
      </body>
      </html>
    `;
    
    assert.strictEqual(parser.canParse('test.html', content), true);
    const result = parser.parse('test.html', content);
    assert.strictEqual(result.properties.length, 6);
    assert.strictEqual(result.source.type, 'html');
  });

  test('Angular Parser', () => {
    const parser = new AngularParser();
    const content = `
      import { Component } from '@angular/core';
      
      @Component({
        selector: 'app-user',
        template: '<div class="user">{{ name }}</div>',
        styles: [\`
          .user {
            padding: 12px;
            border: 1px solid #e0e0e0;
            border-radius: 4px;
            margin-bottom: 8px;
          }
          
          .user:hover {
            background-color: #f5f5f5;
          }
        \`]
      })
      export class UserComponent {
        name = 'John Doe';
      }
    `;
    
    assert.strictEqual(parser.canParse('user.component.ts', content), true);
    const result = parser.parse('user.component.ts', content);
    assert.strictEqual(result.properties.length, 5);
    assert.strictEqual(result.source.type, 'angular');
  });

  test('Vue Parser', () => {
    const parser = new VueParser();
    const content = `
      <template>
        <div class="card">
          <h1 class="title">{{ title }}</h1>
          <p class="content">{{ content }}</p>
        </div>
      </template>
      
      <script setup lang="ts">
      const title = 'Hello Vue';
      const content = 'This is a Vue component';
      </script>
      
      <style scoped>
      .card {
        padding: 20px;
        border-radius: 8px;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
      }
      
      .title {
        font-size: 24px;
        color: #42b883;
        margin-bottom: 12px;
      }
      
      .content {
        font-size: 16px;
        line-height: 1.6;
      }
      </style>
    `;
    
    assert.strictEqual(parser.canParse('test.vue', content), true);
    const result = parser.parse('test.vue', content);
    assert.strictEqual(result.properties.length, 9);
    assert.strictEqual(result.source.type, 'vue');
  });

  test('Svelte Parser', () => {
    const parser = new SvelteParser();
    const content = `
      <script lang="ts">
        let count = 0;
        
        function increment() {
          count++;
        }
      </script>
      
      <div class="counter">
        <p class="count">Count: {count}</p>
        <button class="button" on:click={increment}>
          Increment
        </button>
      </div>
      
      <style>
        .counter {
          text-align: center;
          padding: 40px;
          background: #f9f9f9;
          border-radius: 8px;
        }
        
        .count {
          font-size: 32px;
          font-weight: bold;
          color: #ff3e00;
          margin-bottom: 20px;
        }
        
        .button {
          padding: 12px 24px;
          font-size: 16px;
          background: #ff3e00;
          color: white;
          border: none;
          border-radius: 4px;
          cursor: pointer;
        }
      </style>
    `;
    
    assert.strictEqual(parser.canParse('test.svelte', content), true);
    const result = parser.parse('test.svelte', content);
    assert.strictEqual(result.properties.length, 13);
    assert.strictEqual(result.source.type, 'svelte');
  });
});
