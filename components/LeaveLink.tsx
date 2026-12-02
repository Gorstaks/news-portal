"use client";
import { useRef } from "react";

/**
 * Link to the original publisher. Clicking it first opens a dialog that says the reader is leaving trach.info,
 * so the source is a deliberate extra step. Without JavaScript it works as a plain link.
 */
export default function LeaveLink({
  url,
  label,
  title,
  text,
  go,
  stay,
}: {
  url: string;
  label: string;
  title: string;
  text: string;
  go: string;
  stay: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <a
        className="source"
        href={url}
        target="_blank"
        rel="noopener noreferrer nofollow"
        onClick={(e) => {
          if (!dialog.current?.showModal) return;
          e.preventDefault();
          dialog.current.showModal();
        }}
      >
        {label}
      </a>
      <dialog ref={dialog} className="leave" onClick={(e) => e.target === dialog.current && dialog.current?.close()}>
        <h2>{title}</h2>
        <p>{text}</p>
        <div className="leave-actions">
          <button type="button" className="stay" onClick={() => dialog.current?.close()} autoFocus>
            {stay}
          </button>
          <a
            className="go"
            href={url}
            target="_blank"
            rel="noopener noreferrer nofollow"
            onClick={() => dialog.current?.close()}
          >
            {go}
          </a>
        </div>
      </dialog>
    </>
  );
}
