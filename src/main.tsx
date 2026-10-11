import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { useEditorStore } from './store/editorStore';
import { useLibraryStore } from './store/library';
import { indexedDbSessionStorage, startSession } from './store/persistence';
import { useSettingsStore } from './store/settingsStore';
import { App } from './ui/App';
import './ui/app.css';

const render = () =>
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );

// The last session is restored before the first render, so the editor never shows defaults first. Without IndexedDB
// the editor starts from defaults and keeps nothing.
if (typeof indexedDB === 'undefined') render();
else
  void startSession(indexedDbSessionStorage(), { editor: useEditorStore, library: useLibraryStore, settings: useSettingsStore })
    .catch(() => {})
    .finally(render);
