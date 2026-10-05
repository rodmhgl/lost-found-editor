import { useState } from 'react';
import { MAX_NAME_LENGTH } from '../../model/schema';
import {
  MODIFIED_HELP,
  folderAccessAvailable,
  useLibraryStore,
  useWorkingStateModified,
  type LibraryEntry,
} from '../../store/library';
import { useArmedConfirm } from '../useArmedConfirm';

type Editing = { kind: 'saveAs' } | { kind: 'rename'; id: string } | null;

/**
 * The Library folder, the Working State's file actions and its Presets (SPEC.md §5.6). Every action here
 * writes to disk at once and can't be undone.
 */
export function LibraryTab() {
  const {
    folderName,
    presets,
    problems,
    source,
    pickFolder,
    newWorkingState,
    save,
    saveAs,
    rename,
    duplicate,
    deletePreset,
    recall,
  } = useLibraryStore();
  const modified = useWorkingStateModified();
  const [editing, setEditing] = useState<Editing>(null);
  const [error, setError] = useState<string | null>(null);

  /** Runs a file action, showing what went wrong instead of failing silently. Resolves whether it worked. */
  const runFileAction = async (action: () => Promise<unknown>) => {
    setError(null);
    try {
      await action();
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      return false;
    }
  };
  const closeIfDone = (ok: boolean) => ok && setEditing(null);

  if (!folderAccessAvailable) {
    return (
      <p className="library-note" role="status">
        This browser can’t keep a Library folder — use Chrome or Edge.
      </p>
    );
  }

  return (
    <div className="library-tab">
      <section className="slot-card" aria-label="Working State">
        <div className="slot-card-reach">Working State</div>
        <div className="slot-card-name">
          {source.name}
          {modified && (
            <span className="modified-marker" title={MODIFIED_HELP}>
              {' '}
              •
            </span>
          )}
        </div>
        <div className="slot-card-actions">
          <button type="button" className="outline-button" onClick={() => runFileAction(newWorkingState)}>
            New
          </button>
          <button
            type="button"
            className="solid-button"
            disabled={!folderName}
            onClick={() =>
              runFileAction(async () => {
                if (!(await save())) setEditing({ kind: 'saveAs' });
              })
            }
          >
            Save
          </button>
          <button
            type="button"
            className="outline-button"
            disabled={!folderName}
            onClick={() => setEditing({ kind: 'saveAs' })}
          >
            Save As…
          </button>
        </div>
        {editing?.kind === 'saveAs' && (
          <NameForm
            label="Save As"
            initial={source.name}
            onCancel={() => setEditing(null)}
            onSubmit={(name) => runFileAction(() => saveAs(name)).then(closeIfDone)}
          />
        )}
      </section>

      <div className="library-folder">
        <span>{folderName ? `Folder · ${folderName}` : 'No Library folder yet'}</span>
        <button type="button" className="outline-button" onClick={() => runFileAction(pickFolder)}>
          {folderName ? 'Change folder…' : 'Choose folder…'}
        </button>
      </div>

      {error && (
        <p className="library-error" role="alert">
          {error}
        </p>
      )}
      {problems.length > 0 && (
        <details className="library-problems">
          <summary>
            {problems.length} file {problems.length === 1 ? 'problem' : 'problems'}
          </summary>
          <ul>
            {problems.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </details>
      )}

      {folderName && (
        <ul className="preset-list" aria-label="Presets">
          {presets.length === 0 && <li className="preset-empty">No Presets in this folder yet.</li>}
          {presets.map((entry) => (
            <PresetRow
              key={entry.preset.id}
              entry={entry}
              current={entry.preset.id === source.presetId}
              renaming={editing?.kind === 'rename' && editing.id === entry.preset.id}
              onRecall={() => runFileAction(() => recall(entry.preset.id))}
              onRename={() => setEditing({ kind: 'rename', id: entry.preset.id })}
              onRenamed={(name) => runFileAction(() => rename(entry.preset.id, name)).then(closeIfDone)}
              onCancelRename={() => setEditing(null)}
              onDuplicate={() => runFileAction(() => duplicate(entry.preset.id))}
              onDelete={() => runFileAction(() => deletePreset(entry.preset.id))}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function PresetRow(props: {
  entry: LibraryEntry;
  current: boolean;
  renaming: boolean;
  onRecall(): void;
  onRename(): void;
  onRenamed(name: string): void;
  onCancelRename(): void;
  onDuplicate(): void;
  onDelete(): void;
}) {
  const { preset, fileName } = props.entry;
  const { armed, click: clickDelete } = useArmedConfirm(props.onDelete);

  if (props.renaming) {
    return (
      <li className="preset-row">
        <NameForm
          label={`Rename ${preset.name}`}
          initial={preset.name}
          onSubmit={props.onRenamed}
          onCancel={props.onCancelRename}
        />
      </li>
    );
  }

  return (
    <li className={`preset-row${props.current ? ' is-active' : ''}`} aria-current={props.current ? 'true' : undefined}>
      <button
        type="button"
        className="preset-name"
        aria-label={`Recall ${preset.name}`}
        title={`Makes ${fileName} the Working State and sends it to the pedal.`}
        onClick={props.onRecall}
      >
        {preset.name}
      </button>
      <button type="button" className="text-button" aria-label={`Rename ${preset.name}`} onClick={props.onRename}>
        Rename
      </button>
      <button type="button" className="text-button" aria-label={`Duplicate ${preset.name}`} onClick={props.onDuplicate}>
        Duplicate
      </button>
      <button
        type="button"
        className={`text-button${armed ? ' is-armed' : ''}`}
        aria-label={armed ? `Delete ${preset.name}? Click again` : `Delete ${preset.name}`}
        title={`Deletes ${fileName} from the Library folder. This can’t be undone.`}
        onClick={clickDelete}
      >
        {armed ? 'Delete? Click again' : 'Delete'}
      </button>
    </li>
  );
}

/** A Preset name field: trimmed, non-empty, at most 64 characters (SPEC.md §5.6). */
function NameForm(props: { label: string; initial: string; onSubmit(name: string): void; onCancel(): void }) {
  const [name, setName] = useState(props.initial);
  return (
    <form
      className="name-form"
      aria-label={props.label}
      onSubmit={(e) => {
        e.preventDefault();
        if (name.trim()) props.onSubmit(name);
      }}
      onKeyDown={(e) => e.key === 'Escape' && props.onCancel()}
    >
      <input
        aria-label="Preset name"
        value={name}
        maxLength={MAX_NAME_LENGTH}
        autoFocus
        onFocus={(e) => e.target.select()}
        onChange={(e) => setName(e.target.value)}
      />
      <button type="submit" className="solid-button" disabled={!name.trim()}>
        OK
      </button>
      <button type="button" className="outline-button" onClick={props.onCancel}>
        Cancel
      </button>
    </form>
  );
}
