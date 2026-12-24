// Hooks React minimaux pour exécuter un hook ou un composant dans Node, sans navigateur ni DOM.
// Usage : vi.mock('react', async () => (await import('./helpers/miniReact')).reactMock);
interface Cell { value?: unknown; deps?: unknown[]; cleanup?: () => void }

let cells: Cell[] = [];
let index = 0;
let effects: (() => void)[] = [];

const changed = (a?: unknown[], b?: unknown[]) => !a || !b || a.some((v, i) => !Object.is(v, b[i]));
const cell = (): Cell => {
  cells[index] ??= {};
  return cells[index++];
};

const useMemo = (make: () => unknown, deps?: unknown[]) => {
  const c = cell();
  if (changed(c.deps, deps)) {
    c.value = make();
    c.deps = deps;
  }
  return c.value;
};

const hooks = {
  useState: (initial: unknown) => {
    const c = cell();
    if (!('value' in c)) c.value = typeof initial === 'function' ? initial() : initial;
    return [c.value, (next: unknown) => { c.value = typeof next === 'function' ? next(c.value) : next; }];
  },
  useRef: (initial: unknown) => {
    const c = cell();
    c.value ??= { current: initial };
    return c.value;
  },
  useMemo,
  useCallback: (fn: unknown, deps?: unknown[]) => useMemo(() => fn, deps),
  useEffect: (run: () => void | (() => void), deps?: unknown[]) => {
    const c = cell();
    if (!changed(c.deps, deps)) return;
    c.deps = deps;
    effects.push(() => {
      c.cleanup?.();
      c.cleanup = run() ?? undefined;
    });
  },
};

export const reactMock = { ...hooks, default: hooks };

export function resetHooks(): void {
  cells = [];
  index = 0;
  effects = [];
}

/** Un rendu : appelle le composant, puis ses effets. */
export function renderHooks<T>(component: () => T): T {
  index = 0;
  const out = component();
  const pending = effects;
  effects = [];
  pending.forEach((run) => run());
  return out;
}
