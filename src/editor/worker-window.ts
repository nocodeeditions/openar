// MindAR s'inscrit dans `window.MINDAR` au chargement : dans un worker, `window` n'existe pas. Ce module est importé
// avant MindAR (ordre des imports) et fait de `self` la fenêtre attendue.
if (!("window" in globalThis)) Reflect.set(globalThis, "window", globalThis);
export {};
