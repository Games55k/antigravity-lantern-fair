// A small DOM for the theme and teardown tests. Canvas rendering runs in Chrome.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import type { ComposerController } from '../src/shared/types.ts';

export function runtimeContext(globals: object): { __agCny27Voxel?: ComposerController } {
  return vm.createContext(globals);
}

type Rectangle = Pick<DOMRect, 'left' | 'top' | 'right' | 'bottom' | 'width' | 'height'>;
type NodeInit = Partial<Pick<FixtureNode,
  'tagName' | 'parentElement' | 'matches' | 'closest' | 'getBoundingClientRect'
>>;

export class FixtureNode {
  readonly attrs = new Map<string, string>();
  readonly classes = new Set<string>();
  readonly children: FixtureNode[] = [];
  readonly nodeType = 1;
  isConnected = true;
  tagName = 'DIV';
  id = '';
  className = '';
  dataset: Record<string, string> = {};
  textContent = '';
  parentElement: FixtureNode | null = null;
  clientWidth: number;
  clientHeight: number;
  private properties = new Map<string, string>();

  readonly ownerDocument: { createElement(tag: string): FixtureNode };

  constructor(width: number, height: number, init: NodeInit, ownerDocument: FixtureNode['ownerDocument']) {
    this.ownerDocument = ownerDocument;
    this.clientWidth = width;
    this.clientHeight = height;
    Object.assign(this, init);
  }

  get firstElementChild() { return this.children[0] ?? null; }
  classList = { contains: (name: string) => this.classes.has(name) };
  style = {
    length: 0,
    color: '',
    setProperty: (k: string, v: string) => this.properties.set(k, String(v)),
    removeProperty: (k: string) => this.properties.delete(k),
    getPropertyValue: (k: string) => this.properties.get(k) || '',
  };
  setAttribute(k: string, v: string) { this.attrs.set(k, String(v)); }
  removeAttribute(k: string) { this.attrs.delete(k); }
  toggleAttribute(k: string, on: boolean) { if (on) this.setAttribute(k, ''); else this.removeAttribute(k); }
  hasAttribute(k: string) { return this.attrs.has(k); }
  getAttribute(k: string) { return this.attrs.get(k) ?? null; }
  getBoundingClientRect(): Rectangle {
    const { clientWidth: width, clientHeight: height } = this;
    return { left: 0, top: 0, right: width, bottom: height, width, height };
  }
  appendChild(child: FixtureNode) {
    child.parentElement = this;
    this.children.push(child);
    return child;
  }
  remove() {
    const siblings = this.parentElement?.children;
    const index = siblings?.indexOf(this) ?? -1;
    if (siblings && index >= 0) siblings.splice(index, 1);
    this.parentElement = null;
    this.isConnected = false;
  }
  contains(other: FixtureNode | null) {
    for (let node = other; node; node = node.parentElement) {
      if (node === this) return true;
    }
    return false;
  }
  closest(_selector: string): FixtureNode | null { return null; }
  matches(_selector: string) { return false; }
  getContext() { return null; }
  querySelector() { return null; }
  querySelectorAll() { return []; }
}

type Mouseover = (event: { target: FixtureNode }) => void;
type Observe = (records: Array<{ target: FixtureNode; addedNodes: FixtureNode[] }>) => void;

interface ThemeOptions {
  card: FixtureNode;
  now?: () => number;
  getComputedStyle?: (node: FixtureNode) => Partial<CSSStyleDeclaration> | undefined;
  styleSheets?: object[];
  extraMatches?: (selector: string) => FixtureNode[];
}

export function themeFixture(width: number, height: number) {
  const ownerDocument = {
    createElement: (tag: string): FixtureNode => makeNode({ tagName: tag.toUpperCase() }),
  };
  const makeNode = (init: NodeInit = {}) => new FixtureNode(width, height, init, ownerDocument);
  const html = makeNode({ tagName: 'HTML' });
  const head = makeNode({ tagName: 'HEAD', parentElement: html });
  const body = makeNode({ tagName: 'BODY', parentElement: html });
  const styleMap = new Map<FixtureNode, Partial<CSSStyleDeclaration>>();
  const hooks: { poll?: () => void; mouseover?: Mouseover; mutation?: Observe } = {};

  function createContext({ card, now, getComputedStyle, styleSheets, extraMatches }: ThemeOptions) {
    return runtimeContext({
      performance: { now: now ?? (() => 1000) },
      matchMedia: () => ({ matches: true, addEventListener() {}, removeEventListener() {} }),
      ResizeObserver: class { observe() {} unobserve() {} disconnect() {} },
      MutationObserver: class {
        callback: Observe;
        constructor(callback: Observe) { this.callback = callback; }
        observe(target: FixtureNode) { if (target === body) hooks.mutation = this.callback; }
        disconnect() { if (hooks.mutation === this.callback) delete hooks.mutation; }
      },
      IntersectionObserver: class { observe() {} unobserve() {} disconnect() {} },
      Path2D: class { moveTo() {} lineTo() {} quadraticCurveTo() {} bezierCurveTo() {} arc() {} closePath() {} },
      Image: class { addEventListener() {} },
      innerWidth: 1200,
      innerHeight: 800,
      devicePixelRatio: 1,
      getComputedStyle: getComputedStyle ?? ((node: FixtureNode) => styleMap.get(node) ?? {
        backgroundColor: 'rgba(0, 0, 0, 0)', position: 'static', colorScheme: 'normal', color: '',
      }),
      requestAnimationFrame: () => 1,
      cancelAnimationFrame() {},
      setInterval(fn: () => void) { hooks.poll = fn; return 1; },
      clearInterval() { delete hooks.poll; },
      setTimeout,
      clearTimeout,
      addEventListener() {},
      removeEventListener() {},
      document: {
        readyState: 'complete',
        hidden: false,
        location: { pathname: '/' },
        documentElement: html,
        head, body, styleSheets,
        ...ownerDocument,
        getElementById: (id: string) => head.children.find(n => n.id === id) ?? null,
        elementFromPoint: () => null,
        elementsFromPoint: () => [],
        querySelectorAll: (sel: string) => sel.includes('surface-composer-card') ? [card] : extraMatches?.(sel) ?? [],
        addEventListener(name: string, fn: Mouseover) { if (name === 'mouseover') hooks.mouseover = fn; },
        removeEventListener(name: string, fn: Mouseover) {
          if (name === 'mouseover' && fn === hooks.mouseover) delete hooks.mouseover;
        },
      },
    });
  }

  const poll = () => {
    assert.ok(hooks.poll, 'Expected a live poll timer');
    hooks.poll();
  };
  return { makeNode, html, htmlAttrs: html.attrs, body, headChildren: head.children, styleMap, createContext, hooks, poll };
}
