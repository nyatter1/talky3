import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Check, Folder, Pin, Search, Trash2, X } from 'lucide-react';
import type { ServerProfile } from '../lib/servers';
import {
  DEFAULT_FOLDER_COLOR,
  FOLDER_COLOR_PRESETS,
  type ServerFolder,
} from '../lib/serverFolders';
import { hexToRgba } from '../lib/serverStyles';

interface ServerFolderModalProps {
  mode: 'create' | 'edit';
  folder?: ServerFolder | null;
  initialServerIds?: string[];
  servers: ServerProfile[];
  allFolders: ServerFolder[];
  onSave: (data: {
    name: string;
    color: string;
    serverIds: string[];
    pinned: boolean;
  }) => void;
  onDissolve?: (folderId: string) => void;
  onClose: () => void;
}

export function ServerFolderModal({
  mode,
  folder,
  initialServerIds,
  servers,
  allFolders,
  onSave,
  onDissolve,
  onClose,
}: ServerFolderModalProps) {
  const [name, setName] = useState(() =>
    mode === 'edit' && folder ? folder.name : 'My Folder',
  );
  const [color, setColor] = useState(() =>
    mode === 'edit' && folder ? folder.color : DEFAULT_FOLDER_COLOR,
  );
  const [pinned, setPinned] = useState(() =>
    mode === 'edit' && folder ? folder.pinned : false,
  );
  const [selectedIds, setSelectedIds] = useState<string[]>(() => {
    if (mode === 'edit' && folder) return [...folder.serverIds];
    return initialServerIds ? [...initialServerIds] : [];
  });
  const [query, setQuery] = useState('');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const toggleServer = (serverId: string) => {
    setSelectedIds((prev) =>
      prev.includes(serverId)
        ? prev.filter((id) => id !== serverId)
        : [...prev, serverId],
    );
  };

  const filteredServers = servers.filter((srv) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return srv.name.toLowerCase().includes(q);
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedIds.length === 0) return;
    onSave({
      name: name.trim() || 'Folder',
      color,
      serverIds: selectedIds,
      pinned,
    });
  };

  return (
    <div className="fixed inset-0 z-[105] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
      <div
        className="absolute inset-0"
        onClick={onClose}
        aria-hidden="true"
      />
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label={mode === 'edit' ? 'Edit Server Folder' : 'Create Server Folder'}
        initial={{ opacity: 0, scale: 0.96, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 8 }}
        transition={{ duration: 0.14, ease: [0.2, 0, 0, 1] }}
        className="relative z-10 w-full max-w-md discord-glass-modal rounded-2xl border border-white/15 overflow-hidden shadow-2xl"
      >
        <form onSubmit={handleSubmit} className="flex flex-col max-h-[85dvh]">
          <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                className="w-9 h-9 rounded-xl flex items-center justify-center border shrink-0"
                style={{
                  backgroundColor: hexToRgba(color, 0.2),
                  borderColor: hexToRgba(color, 0.5),
                  color,
                }}
              >
                <Folder className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <h2 className="text-sm font-bold text-white truncate">
                  {mode === 'edit' ? 'Edit Server Folder' : 'Create Server Folder'}
                </h2>
                <p className="text-[11px] text-white/50">
                  Group servers cleanly in your rail
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="w-8 h-8 rounded-lg flex items-center justify-center text-white/60 hover:text-white hover:bg-white/[0.1] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-5 space-y-4 overflow-y-auto no-scrollbar">
            <div className="space-y-1.5">
              <label
                htmlFor="server-folder-name"
                className="block text-[11px] font-bold uppercase tracking-wider text-white/55"
              >
                Folder Name
              </label>
              <input
                id="server-folder-name"
                type="text"
                maxLength={32}
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Gaming, Community, Friends"
                className="w-full h-10 px-3 rounded-xl discord-glass-input border text-[16px] sm:text-sm text-white placeholder:text-white/35"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-white/55">
                  Folder Color
                </span>
                <label className="inline-flex items-center gap-1.5 text-[11px] text-white/60 cursor-pointer">
                  <span>Custom</span>
                  <input
                    type="color"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                    className="w-6 h-6 rounded border border-white/20 bg-transparent cursor-pointer"
                  />
                </label>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {FOLDER_COLOR_PRESETS.map((preset) => {
                  const active = color.toLowerCase() === preset.toLowerCase();
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setColor(preset)}
                      aria-label={`Select color ${preset}`}
                      className={`w-7 h-7 rounded-full border-2 flex items-center justify-center transition-transform cursor-pointer ${
                        active ? 'scale-110 border-white' : 'border-white/15 hover:scale-105'
                      }`}
                      style={{ backgroundColor: preset }}
                    >
                      {active && <Check className="w-3.5 h-3.5 text-black" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setPinned((p) => !p)}
              className={`w-full px-3 py-2.5 rounded-xl border flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                pinned
                  ? 'bg-white/[0.12] border-white/30 text-white'
                  : 'bg-white/[0.04] border-white/10 text-white/75 hover:bg-white/[0.08]'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Pin className="w-4 h-4 shrink-0 text-white/80" />
                <span className="min-w-0">
                  <span className="block text-xs font-semibold">Pin Folder to Top</span>
                  <span className="block text-[11px] text-white/50">
                    Keep this folder anchored above unpinned servers
                  </span>
                </span>
              </span>
              <span
                className={`w-9 h-5 rounded-full p-0.5 transition-colors shrink-0 ${
                  pinned ? 'bg-white' : 'bg-white/20'
                }`}
              >
                <span
                  className={`block w-4 h-4 rounded-full transition-transform ${
                    pinned ? 'translate-x-4 bg-black' : 'translate-x-0 bg-white'
                  }`}
                />
              </span>
            </button>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-white/55">
                  Servers ({selectedIds.length} selected)
                </span>
                {servers.length > 5 && (
                  <div className="relative w-36">
                    <Search className="w-3 h-3 text-white/40 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Filter..."
                      className="w-full h-7 pl-6 pr-2 rounded-lg bg-white/[0.05] border border-white/10 text-xs text-white placeholder:text-white/35 outline-none"
                    />
                  </div>
                )}
              </div>

              <div className="max-h-48 overflow-y-auto space-y-1 pr-0.5 no-scrollbar">
                {filteredServers.map((srv) => {
                  const checked = selectedIds.includes(srv.id);
                  const otherFolder = allFolders.find(
                    (f) => f.id !== folder?.id && f.serverIds.includes(srv.id),
                  );
                  const initials = srv.name
                    .trim()
                    .split(/\s+/)
                    .slice(0, 2)
                    .map((w) => w[0]?.toUpperCase() || '')
                    .join('');
                  return (
                    <button
                      key={srv.id}
                      type="button"
                      onClick={() => toggleServer(srv.id)}
                      className={`w-full px-2.5 py-2 rounded-xl border flex items-center gap-2.5 text-left transition-colors cursor-pointer ${
                        checked
                          ? 'bg-white/[0.12] border-white/25 text-white'
                          : 'bg-white/[0.03] border-white/[0.08] text-white/75 hover:bg-white/[0.07]'
                      }`}
                    >
                      <span className="w-8 h-8 rounded-lg bg-white/[0.08] border border-white/10 overflow-hidden flex items-center justify-center shrink-0">
                        {srv.iconUrl ? (
                          <img
                            src={srv.iconUrl}
                            alt=""
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : srv.id === 'talky_hq' ? (
                          <img
                            src="/logo.png"
                            alt=""
                            referrerPolicy="no-referrer"
                            className="w-5 h-5 object-contain"
                          />
                        ) : (
                          <span className="text-[11px] font-bold text-white/85">
                            {initials || 'S'}
                          </span>
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold truncate">{srv.name}</p>
                        {otherFolder && (
                          <p className="text-[10px] text-white/45 truncate">
                            Moves from "{otherFolder.name}"
                          </p>
                        )}
                      </div>
                      <span
                        className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                          checked
                            ? 'bg-white border-white text-black'
                            : 'border-white/25 bg-transparent text-transparent'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                      </span>
                    </button>
                  );
                })}
              </div>
              {selectedIds.length === 0 && (
                <p className="text-[11px] text-rose-300">
                  Select at least 1 server for this folder.
                </p>
              )}
            </div>
          </div>

          <div className="px-5 py-3.5 border-t border-white/10 flex items-center justify-between gap-2 bg-black/25">
            {mode === 'edit' && folder && onDissolve ? (
              <button
                type="button"
                onClick={() => onDissolve(folder.id)}
                className="h-9 px-3 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/25 text-xs font-semibold text-rose-200 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Dissolve</span>
              </button>
            ) : (
              <div />
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="h-9 px-3.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-xs font-semibold text-white/80 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={selectedIds.length === 0}
                className="h-9 px-4 rounded-lg bg-white hover:bg-neutral-200 text-xs font-semibold text-black cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                {mode === 'edit' ? 'Save Folder' : 'Create Folder'}
              </button>
            </div>
          </div>
        </form>
      </motion.div>
    </div>
  );
}
