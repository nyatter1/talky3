import { AtSign } from 'lucide-react';
import { DEFAULT_CROP } from '../lib/storage';
import { type MentionCandidate } from '../lib/mentions';
import { getMemberHoistedRole } from '../lib/roles';
import { type ServerProfile } from '../lib/servers';
import type { ServerChannelItem } from '../lib/serverStyles';
import { AvatarMedia } from './ProfileMedia';
import { renderChannelGlyph } from './ServerSidebarItemView';

interface MentionAutocompletePopupProps {
  query: string;
  candidates: MentionCandidate[];
  server: ServerProfile;
  selectedIndex: number;
  onHoverIndex: (idx: number) => void;
  onSelect: (candidate: MentionCandidate) => void;
}

export function MentionAutocompletePopup({
  query,
  candidates,
  server,
  selectedIndex,
  onHoverIndex,
  onSelect,
}: MentionAutocompletePopupProps) {
  if (candidates.length === 0) return null;

  return (
    <div
      data-mention-picker="true"
      className="mb-1.5 rounded-xl bg-[#0e0e0f] border border-white/15 shadow-2xl overflow-hidden"
    >
      <div className="px-3 py-1.5 border-b border-white/[0.08] flex items-center justify-between text-[11px] text-white/50">
        <span className="font-semibold uppercase tracking-wider">
          {query ? `Members matching @${query}` : 'Mention Someone'}
        </span>
        <span className="hidden sm:inline text-white/35">Tab or Enter to mention</span>
      </div>
      <div className="max-h-60 overflow-y-auto p-1 space-y-0.5">
        {candidates.map((candidate, idx) => {
          const active = idx === selectedIndex;

          if (candidate.kind === 'special') {
            return (
              <button
                key={candidate.id}
                type="button"
                onMouseEnter={() => onHoverIndex(idx)}
                onMouseDown={(e) => {
                  e.preventDefault();
                  onSelect(candidate);
                }}
                className={`w-full px-2.5 py-2 rounded-lg flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                  active ? 'bg-white/[0.14] text-white' : 'text-white/85 hover:bg-white/[0.07]'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-7 h-7 rounded-full bg-white/[0.12] border border-white/30 text-white flex items-center justify-center shrink-0">
                    <AtSign className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-xs font-semibold text-white block truncate">
                      {candidate.label}
                    </span>
                    <span className="text-[11px] text-white/50 block truncate">
                      {candidate.description}
                    </span>
                  </div>
                </div>
              </button>
            );
          }

          const member = candidate.user;
          const hoistedRole = getMemberHoistedRole(server, member.id);

          return (
            <button
              key={member.id}
              type="button"
              onMouseEnter={() => onHoverIndex(idx)}
              onMouseDown={(e) => {
                e.preventDefault();
                onSelect(candidate);
              }}
              className={`w-full px-2.5 py-1.5 rounded-lg flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                active ? 'bg-white/[0.14] text-white' : 'text-white/85 hover:bg-white/[0.07]'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <AvatarMedia
                  avatarUrl={member.avatarUrl}
                  avatarColor={member.avatarColor}
                  avatarCrop={member.avatarCrop ?? DEFAULT_CROP}
                  sizeClass="w-7 h-7"
                  logoClass="w-4 h-4"
                />
                <span
                  className="text-xs font-semibold truncate"
                  style={
                    hoistedRole?.colorStart &&
                    hoistedRole.colorStart.toLowerCase() !== '#ffffff'
                      ? { color: hoistedRole.colorStart }
                      : undefined
                  }
                >
                  {member.displayName || member.username}
                </span>
              </div>
              <span className="text-[11px] font-mono text-white/45 truncate shrink-0">
                @{member.username}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

interface ChannelMentionAutocompletePopupProps {
  query: string;
  channels: ServerChannelItem[];
  selectedIndex: number;
  onHoverIndex: (idx: number) => void;
  onSelect: (channel: ServerChannelItem) => void;
}

export function ChannelMentionAutocompletePopup({
  query,
  channels,
  selectedIndex,
  onHoverIndex,
  onSelect,
}: ChannelMentionAutocompletePopupProps) {
  if (channels.length === 0) return null;

  return (
    <div
      data-mention-picker="true"
      className="mb-1.5 rounded-xl discord-glass-popover border border-white/15 shadow-2xl overflow-hidden"
    >
      <div className="px-3 py-1.5 border-b border-white/[0.08] flex items-center justify-between text-[11px] text-white/50">
        <span className="font-semibold uppercase tracking-wider">
          {query ? `Channels matching #${query}` : 'Mention a Channel'}
        </span>
        <span className="hidden sm:inline text-white/35">Tab or Enter to select</span>
      </div>
      <div className="max-h-60 overflow-y-auto p-1 space-y-0.5">
        {channels.map((ch, idx) => {
          const active = idx === selectedIndex;
          return (
            <button
              key={ch.id}
              type="button"
              onMouseEnter={() => onHoverIndex(idx)}
              onMouseDown={(e) => {
                e.preventDefault();
                onSelect(ch);
              }}
              className={`w-full px-2.5 py-2 rounded-lg flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                active ? 'bg-white/[0.14] text-white' : 'text-white/85 hover:bg-white/[0.07]'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-6 h-6 rounded-md bg-white/[0.08] border border-white/12 flex items-center justify-center shrink-0">
                  {renderChannelGlyph(ch, 'w-3.5 h-3.5')}
                </span>
                <span className="text-xs font-semibold text-white truncate">
                  {ch.name}
                </span>
              </div>
              {ch.topic && (
                <span className="text-[11px] text-white/45 truncate max-w-[180px] shrink-0">
                  {ch.topic}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
