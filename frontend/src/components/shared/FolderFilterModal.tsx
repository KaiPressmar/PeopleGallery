import { useTranslation } from "react-i18next";
import SearchField from "./SearchField";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useModalFocus } from "../../hooks/useModalFocus";
import { fetchFolders, FolderNode, FolderTree } from "../../utils/api";
import { pathBasename } from "../../utils/pathDisplay";

interface FolderFilterModalProps {
  selected: string[];
  onApply: (folders: string[]) => void;
  onClose: () => void;
  onManageFolders?: () => void;
}

const collectMatchingPaths = (node: FolderNode, query: string): Set<string> => {
  const matches = new Set<string>();
  const childMatches = node.children.flatMap((child) =>
    Array.from(collectMatchingPaths(child, query)),
  );
  if (
    node.name.toLocaleLowerCase().includes(query) ||
    node.path.toLocaleLowerCase().includes(query) ||
    childMatches.length > 0
  ) {
    matches.add(node.path);
  }
  childMatches.forEach((path) => matches.add(path));
  return matches;
};

const expandCommonPath = (node: FolderNode, expanded: Set<string>) => {
  expanded.add(node.path);
  if (node.direct_image_count === 0 && node.children.length === 1) {
    expandCommonPath(node.children[0], expanded);
  }
};

const FolderRow: React.FC<{
  node: FolderNode;
  depth: number;
  selected: Set<string>;
  expanded: Set<string>;
  visiblePaths: Set<string> | null;
  onToggleFolder: (path: string) => void;
  onToggleExpanded: (path: string) => void;
}> = ({ node, depth, selected, expanded, visiblePaths, onToggleFolder, onToggleExpanded }) => {
  const { t: copy } = useTranslation("workspace");

  if (visiblePaths && !visiblePaths.has(node.path)) return null;

  const hasChildren = node.children.length > 0;
  const isExpanded = expanded.has(node.path) || visiblePaths !== null;
  const isSelected = selected.has(node.path);

  return (
    <>
      <div
        className={`folder-tree-row${isSelected ? " folder-tree-row--selected" : ""}`}
        style={{ "--folder-depth": depth } as React.CSSProperties}
      >
        {hasChildren ? (
          <button
            type="button"
            className="folder-expand-button"
            onClick={() => onToggleExpanded(node.path)}
            aria-label={copy("subfoldersOfValue", { value: node.path })}
            aria-expanded={isExpanded}
            disabled={visiblePaths !== null}
          />
        ) : (
          <span className="folder-expand-button" aria-hidden="true" />
        )}
        <button
          type="button"
          className="folder-select-button"
          onClick={() => onToggleFolder(node.path)}
          aria-pressed={isSelected}
        >
          <span className="folder-icon" aria-hidden="true" />
          <span className="folder-row-label">
            <strong>{node.name}</strong>
            <small title={node.path}>{node.path}</small>
          </span>
          <span className="folder-count">{node.image_count}</span>
          <span
            className={`folder-checkbox${isSelected ? " folder-checkbox--checked" : ""}`}
            aria-hidden="true"
          >
            {isSelected ? "✓" : ""}
          </span>
        </button>
      </div>
      {hasChildren &&
        isExpanded &&
        node.children.map((child) => (
          <FolderRow
            key={child.path}
            node={child}
            depth={depth + 1}
            selected={selected}
            expanded={expanded}
            visiblePaths={visiblePaths}
            onToggleFolder={onToggleFolder}
            onToggleExpanded={onToggleExpanded}
          />
        ))}
    </>
  );
};

const FolderFilterModal: React.FC<FolderFilterModalProps> = ({
  selected,
  onApply,
  onClose,
  onManageFolders,
}) => {
  const { t: copy } = useTranslation("workspace");

  const dialogRef = useRef<HTMLElement>(null);
  const searchField = useRef<HTMLInputElement>(null);
  useModalFocus(dialogRef, onClose);
  const [tree, setTree] = useState<FolderTree | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [retryLoad, setRetryLoad] = useState(0);
  const [draft, setDraft] = useState(() => new Set(selected));
  const [expanded, setExpanded] = useState(() => new Set<string>());
  const [search, setSearch] = useState("");

  useEffect(() => {
    let isMounted = true;
    setIsLoading(true);
    setLoadError(false);
    void fetchFolders()
      .then((data) => {
        if (!isMounted) return;
        setTree(data);
        setExpanded((current) => {
          const next = new Set(current);
          data.roots.forEach((root) => expandCommonPath(root, next));
          return next;
        });
      })
      .catch((error) => {
        if (!isMounted) return;
        console.error(copy("couldntLoadFolders"), error);
        setLoadError(true);
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });
    return () => {
      isMounted = false;
    };
  }, [retryLoad]);

  const visiblePaths = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    if (!query || !tree) return null;
    const paths = new Set<string>();
    tree.roots.forEach((root) =>
      collectMatchingPaths(root, query).forEach((path) => paths.add(path)),
    );
    return paths;
  }, [search, tree]);

  const toggleFolder = (path: string) => {
    setDraft((current) => {
      const next = new Set(current);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  };

  const toggleExpanded = (path: string) => {
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  };

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <section
        className="folder-browser"
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="folder-browser-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="folder-browser-header">
          <div>
            <h2 id="folder-browser-title">{copy("selectFolders")}</h2>
            <p>{copy("selectedFoldersAutomaticallyIncludeAllSubfolders")}</p>
            {onManageFolders && (
              <button type="button" className="text-button" onClick={onManageFolders}>
                {copy("managePhotoFolders")}
              </button>
            )}
          </div>
          <button
            type="button"
            className="modal-close-button"
            onClick={onClose}
            aria-label={copy("close")}
          >
            ×
          </button>
        </header>

        <div className="folder-browser-toolbar">
          <SearchField
            className="folder-search"
            inputRef={searchField}
            initialFocus
            label={copy("searchFoldersOrPaths")}
            value={search}
            onChange={setSearch}
          />
          <button
            type="button"
            disabled={draft.size === 0}
            onClick={() => {
              searchField.current?.focus({ preventScroll: true });
              setDraft(new Set());
            }}
          >
            {copy("clearSelection")}
          </button>
        </div>

        {draft.size > 0 && (
          <div className="selected-folder-strip" role="group" aria-label={copy("selectedFolders")}>
            {Array.from(draft).map((path) => (
              <button
                key={path}
                type="button"
                title={path}
                aria-label={copy("removeFolderFromSelectionValue", { value: path })}
                onClick={(event) => {
                  const chip = event.currentTarget;
                  if (document.activeElement === chip) {
                    const fallback =
                      chip.nextElementSibling ?? chip.previousElementSibling ?? searchField.current;
                    if (fallback instanceof HTMLElement) fallback.focus({ preventScroll: true });
                  }
                  toggleFolder(path);
                }}
              >
                <span>{pathBasename(path)}</span>
                <b aria-hidden="true">×</b>
              </button>
            ))}
          </div>
        )}

        <div className="folder-tree">
          {loadError && !tree ? (
            <div className="folder-browser-state" role="alert">
              {copy("couldntLoadFoldersLabel")}{" "}
              <button type="button" onClick={() => setRetryLoad((value) => value + 1)}>
                {copy("tryAgain")}
              </button>
            </div>
          ) : !tree ? (
            <div className="folder-browser-state" role="status">
              {copy("loadingFolders")}
            </div>
          ) : tree.roots.length === 0 ? (
            <div className="folder-browser-state">{copy("noFoldersFoundYet")}</div>
          ) : visiblePaths && visiblePaths.size === 0 ? (
            <div className="folder-browser-state" role="status">
              {copy("noMatchingFolder")}
            </div>
          ) : (
            tree.roots.map((root) => (
              <FolderRow
                key={root.path}
                node={root}
                depth={0}
                selected={draft}
                expanded={expanded}
                visiblePaths={visiblePaths}
                onToggleFolder={toggleFolder}
                onToggleExpanded={toggleExpanded}
              />
            ))
          )}
        </div>

        {isLoading && tree && (
          <div className="folder-browser-state" role="status">
            {copy("updatingFolderList")}
          </div>
        )}
        {loadError && tree && (
          <div className="folder-browser-state" role="alert">
            {copy("couldntRefreshTheFolderList")}{" "}
            <button type="button" onClick={() => setRetryLoad((value) => value + 1)}>
              {copy("tryAgain")}
            </button>
          </div>
        )}
        <footer className="folder-browser-footer">
          <div>
            <strong>{draft.size || copy("all")}</strong>
            <span>
              {draft.size === 1
                ? copy("foldersSelected")
                : draft.size
                  ? copy("foldersSelected")
                  : copy("foldersVisible")}
            </span>
            {tree && (
              <small>
                {tree.image_count} {copy("photosInLibrary")}
              </small>
            )}
          </div>
          <button type="button" className="secondary-button" onClick={onClose}>
            {copy("cancel")}
          </button>
          <button
            type="button"
            className="primary-button"
            onClick={() => onApply(Array.from(draft))}
            disabled={!tree}
          >
            {copy("applyFilters")}
          </button>
        </footer>
      </section>
    </div>
  );
};

export default FolderFilterModal;
