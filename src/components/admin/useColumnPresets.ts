import { useCallback, useEffect, useState } from 'react';

/** A named set of visible columns, kept in this browser */
export interface ColumnPreset {
  name: string;
  columns: string[];
}

interface Stored {
  visible: string[];
  presets: ColumnPreset[];
}

const sameSet = (a: string[], b: string[]): boolean =>
  a.length === b.length && a.every((key) => b.includes(key));

/** Unknown keys (a column removed since) are dropped; the order follows the table */
const known = (keys: unknown, allKeys: string[]): string[] =>
  Array.isArray(keys) ? allKeys.filter((key) => keys.includes(key)) : [];

const read = (storageKey: string, allKeys: string[], defaults: string[]): Stored => {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return { visible: defaults, presets: [] };
    const parsed = JSON.parse(raw) as Partial<Stored>;
    const presets = Array.isArray(parsed.presets)
      ? parsed.presets
          .filter((preset): preset is ColumnPreset => typeof preset?.name === 'string')
          .map((preset) => ({ name: preset.name, columns: known(preset.columns, allKeys) }))
      : [];
    return { visible: known(parsed.visible, allKeys), presets };
  } catch {
    // Storage is off or the value is broken: start from the defaults
    return { visible: defaults, presets: [] };
  }
};

/**
 * Which columns of a table are shown, and the presets saved by the administrator.
 * Both live in localStorage: the choice survives a reload, and every change is saved at once.
 */
export const useColumnPresets = (storageKey: string, allKeys: string[], defaults: string[]) => {
  const [state, setState] = useState<Stored>(() => read(storageKey, allKeys, defaults));

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(state));
    } catch {
      // Private mode or a full storage: the choice lives until the tab is closed
    }
  }, [storageKey, state]);

  const setVisible = useCallback(
    (keys: string[]) => setState((prev) => ({ ...prev, visible: known(keys, allKeys) })),
    [allKeys],
  );

  /** A preset with the same name is replaced */
  const savePreset = useCallback((name: string) => {
    setState((prev) => ({
      ...prev,
      presets: [
        ...prev.presets.filter((preset) => preset.name !== name),
        { name, columns: prev.visible },
      ],
    }));
  }, []);

  const deletePreset = useCallback((name: string) => {
    setState((prev) => ({ ...prev, presets: prev.presets.filter((preset) => preset.name !== name) }));
  }, []);

  /** The saved preset the visible columns match now, if any */
  const activePreset = state.presets.find((preset) => sameSet(preset.columns, state.visible))?.name;

  return {
    visible: state.visible,
    presets: state.presets,
    activePreset,
    setVisible,
    savePreset,
    deletePreset,
  };
};
