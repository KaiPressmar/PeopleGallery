import { useLayoutEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import ActionPopover from "../shared/ActionPopover";

/** Keep optional setup out of the photo canvas until the person opens it. */
export default function ModelNotice({ label, children }: { label: string; children: ReactNode }) {
  const host = document.getElementById("model-upgrade-slot");
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const node = root.current;
    return () => {
      if (node?.contains(document.activeElement)) {
        document
          .querySelector<HTMLElement>('[data-help-anchor="activities"]')
          ?.focus({ preventScroll: true });
      }
    };
  }, []);
  if (!host) return null;
  return createPortal(
    <div ref={root} className="model-notice">
      <ActionPopover label={label} icon="layers" closeOnAction={false}>
        <aside className="model-upgrade" aria-label={label}>
          {children}
        </aside>
      </ActionPopover>
    </div>,
    host,
  );
}
