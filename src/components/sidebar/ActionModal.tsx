"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Trash2, X } from "lucide-react";
import type { VaultNode } from "@/types/vault";

export type ModalState =
  | { type: "create-note"; parentId?: string; parentName?: string }
  | { type: "create-folder"; parentId?: string; parentName?: string }
  | { type: "rename"; node: VaultNode }
  | { type: "delete"; node: VaultNode }
  | null;

interface ActionModalProps {
  modal: ModalState;
  isSubmitting: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onConfirm: (value?: string) => Promise<void> | void;
}

export function ActionModal({
  modal,
  isSubmitting,
  errorMessage,
  onClose,
  onConfirm,
}: ActionModalProps) {
  const [inputValue, setInputValue] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!modal) return;
    if (modal.type === "rename") {
      setInputValue(modal.node.displayName);
    } else {
      setInputValue("");
    }

    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    }, 20);

    return () => window.clearTimeout(timer);
  }, [modal]);

  useEffect(() => {
    if (!modal) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [modal, isSubmitting, onClose]);

  if (!modal) return null;

  const isDelete = modal.type === "delete";

  let title = "";
  let subtitle = "";
  let placeholder = "";
  let confirmLabel = "Confirmar";

  if (modal.type === "create-note") {
    title = "Nueva nota";
    subtitle = modal.parentName
      ? `Se creará dentro de "${modal.parentName}"`
      : "Se creará en la raíz de MyMarkdownVault";
    placeholder = "Ej: Ideas de proyecto";
    confirmLabel = "Crear nota";
  } else if (modal.type === "create-folder") {
    title = "Nueva carpeta";
    subtitle = modal.parentName
      ? `Se creará dentro de "${modal.parentName}"`
      : "Se creará en la raíz de MyMarkdownVault";
    placeholder = "Ej: Proyectos";
    confirmLabel = "Crear carpeta";
  } else if (modal.type === "rename") {
    title = modal.node.isFolder ? "Renombrar carpeta" : "Renombrar nota";
    subtitle = `Nombre actual: ${modal.node.name}`;
    placeholder = "Nuevo nombre";
    confirmLabel = "Renombrar";
  } else if (modal.type === "delete") {
    title = modal.node.isFolder ? "Eliminar carpeta" : "Eliminar nota";
    subtitle = `"${modal.node.name}" se enviará a la papelera de Google Drive.`;
    confirmLabel = "Enviar a papelera";
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (isSubmitting) return;
    if (isDelete) {
      await onConfirm();
      return;
    }
    const trimmed = inputValue.trim();
    if (!trimmed) return;
    await onConfirm(trimmed);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 px-4 backdrop-blur-[2px]"
      onClick={() => {
        if (!isSubmitting) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      <div
        className="w-full max-w-md rounded-xl border border-[#333333] bg-[#252525] p-5 shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            <h2 id="modal-title" className="text-base font-semibold text-white">
              {title}
            </h2>
            <p className="mt-0.5 text-xs text-[#8b8d94]">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="rounded-md p-1 text-[#8b8d94] transition hover:bg-[#333333] hover:text-[#dcddde] disabled:opacity-50"
            aria-label="Cerrar diálogo"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {!isDelete ? (
            <div>
              <input
                ref={inputRef}
                type="text"
                value={inputValue}
                onChange={(event) => setInputValue(event.target.value)}
                placeholder={placeholder}
                disabled={isSubmitting}
                className="w-full rounded-lg border border-[#333333] bg-[#1e1e1e] px-3 py-2 text-sm text-[#dcddde] placeholder-[#6c6e75] outline-none transition focus:border-[#7c3aed] focus:ring-1 focus:ring-[#7c3aed]"
              />
              {(modal.type === "create-note" ||
                (modal.type === "rename" && !modal.node.isFolder)) && (
                <p className="mt-1.5 text-[11px] text-[#8b8d94]">
                  La extensión <code className="font-mono">.md</code> se
                  agrega automáticamente si no la incluís.
                </p>
              )}
            </div>
          ) : (
            <div className="flex items-start gap-2.5 rounded-lg border border-red-500/25 bg-red-500/10 p-3 text-xs text-red-200">
              <Trash2 className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
              <span>
                Podrás restaurar este elemento desde la papelera de Google Drive
                si lo necesitás más adelante.
              </span>
            </div>
          )}

          {errorMessage && (
            <p className="rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
              {errorMessage}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="rounded-lg border border-[#333333] bg-[#1e1e1e] px-3.5 py-2 text-xs font-medium text-[#dcddde] transition hover:bg-[#2c2c2c] disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting || (!isDelete && !inputValue.trim())}
              className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium text-white transition disabled:cursor-not-allowed disabled:opacity-50 ${
                isDelete
                  ? "bg-red-600 hover:bg-red-700"
                  : "bg-[#7c3aed] hover:bg-[#6d28d9]"
              }`}
            >
              {isSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>{confirmLabel}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
