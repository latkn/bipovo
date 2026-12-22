// A signal notifies only the readers that used its current value.
// Update arrays and records by replacement, never by observing arbitrary objects.
type Job = () => void;
type Source<T> = { readonly value: T } | (() => T);
type Listener = { schedule: Job; dependencies: Set<Set<Listener>> };
let reader: Listener | undefined;
const pending = new Set<Job>();
function enqueue(job: Job) {
  if (!pending.size)
    queueMicrotask(() => {
      const jobs = [...pending];
      pending.clear();
      for (const run of jobs) run();
    });
  pending.add(job);
}
export interface Signal<T> {
  value: T;
}
export function signal<T>(): Signal<T | undefined>;
export function signal<T>(value: T): Signal<T>;
export function signal<T>(value?: T) {
  const readers = new Set<Listener>();
  return {
    get value() {
      if (reader) {
        readers.add(reader);
        reader.dependencies.add(readers);
      }
      return value;
    },
    set value(next: T | undefined) {
      if (Object.is(value, next)) return;
      value = next;
      for (const subscriber of [...readers]) subscriber.schedule();
    },
  };
}

export function derived<T>(read: () => T) {
  return {
    get value() {
      return read();
    },
  };
}

export function effect(run: Job, sync = false) {
  let active = true;
  function clear() {
    for (const subscribers of listener.dependencies) subscribers.delete(listener);
    listener.dependencies.clear();
  }
  function execute() {
    if (!active) return;
    clear();
    const previous = reader;
    reader = listener;
    try {
      run();
    } finally {
      reader = previous;
    }
  }
  const listener: Listener = { schedule: sync ? execute : () => enqueue(execute), dependencies: new Set() };
  execute();
  return () => {
    active = false;
    clear();
  };
}

type Observer<T> = (value: T, previous: T, cleanup: (fn: Job) => void) => void;
type Timing = { flush?: "sync" };
export function watch<T>(source: Source<T>, changed: Observer<T>, timing?: Timing): Job;
export function watch<T extends unknown[]>(
  source: readonly [...{ [K in keyof T]: Source<T[K]> }],
  changed: Observer<T>,
  timing?: Timing,
): Job;
export function watch(
  source: Source<unknown> | readonly Source<unknown>[],
  changed: Observer<any>,
  timing?: Timing,
) {
  let before: unknown[] | undefined;
  let cleanup: Job | undefined;
  const many = Array.isArray(source);
  const sources: readonly Source<unknown>[] = many ? source : [source as Source<unknown>];
  const stop = effect(() => {
    const next = sources.map((s) => (typeof s === "function" ? s() : s.value));
    const previous = before;
    before = next;
    if (!previous || next.every((v, i) => Object.is(v, previous[i]))) return;
    const saved = reader;
    reader = undefined;
    try {
      cleanup?.();
      cleanup = undefined;
      changed(many ? next : next[0], many ? previous : previous[0], (fn) => (cleanup = fn));
    } finally {
      reader = saved;
    }
  }, timing?.flush === "sync");
  return () => {
    stop();
    cleanup?.();
  };
}
