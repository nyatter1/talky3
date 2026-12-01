import { useMemo, useState } from 'react';
import { BarChart2, Check, Clock, Eye } from 'lucide-react';
import {
  closePollEarly,
  voteOnPoll,
  type ChannelMessage,
  type MessagePoll,
} from '../lib/messages';
import type { UserProfile } from '../lib/storage';
import { TwemojiImg, TwemojiText } from './Twemoji';

interface PollMessageCardProps {
  serverId: string;
  channelId: string;
  message: ChannelMessage;
  poll: MessagePoll;
  currentUser: UserProfile;
  canModerate: boolean;
}

function formatPollRemaining(closesAt: number | null, closed?: boolean): string {
  if (closed) return 'Poll ended';
  if (closesAt === null) return 'No expiry';
  const diff = closesAt - Date.now();
  if (diff <= 0) return 'Poll ended';
  const mins = Math.ceil(diff / 60_000);
  if (mins < 60) return `${mins}m left`;
  const hrs = Math.ceil(mins / 60);
  if (hrs < 48) return `${hrs}h left`;
  const days = Math.ceil(hrs / 24);
  return `${days}d left`;
}

export function PollMessageCard({
  serverId,
  channelId,
  message,
  poll,
  currentUser,
  canModerate,
}: PollMessageCardProps) {
  const [votingOptionId, setVotingOptionId] = useState<string | null>(null);
  const [closing, setClosing] = useState(false);
  const [showResultsWithoutVote, setShowResultsWithoutVote] = useState(false);
  const [error, setError] = useState('');

  const isEnded =
    Boolean(poll.closed) ||
    (poll.closesAt !== null && Date.now() >= poll.closesAt);

  const stats = useMemo(() => {
    const votes = poll.votes ?? {};
    const uniqueVoters = new Set<string>();
    const perOption: Record<string, { count: number; userVoted: boolean }> = {};
    let userVotedAny = false;

    for (const opt of poll.options) {
      const voters = votes[opt.id] ?? {};
      const ids = Object.keys(voters).filter((uid) => voters[uid]);
      for (const uid of ids) uniqueVoters.add(uid);
      const userVoted = Boolean(voters[currentUser.id]);
      if (userVoted) userVotedAny = true;
      perOption[opt.id] = { count: ids.length, userVoted };
    }

    const totalVotesCount = Object.values(perOption).reduce(
      (sum, o) => sum + o.count,
      0,
    );

    return {
      uniqueVoterCount: uniqueVoters.size,
      totalVotesCount,
      perOption,
      userVotedAny,
    };
  }, [poll, currentUser.id]);

  const showResults =
    isEnded || stats.userVotedAny || showResultsWithoutVote;
  const canEndEarly =
    !isEnded && (message.authorId === currentUser.id || canModerate);

  async function handleVote(optionId: string) {
    if (isEnded || votingOptionId) return;
    setVotingOptionId(optionId);
    setError('');
    const res = await voteOnPoll(
      serverId,
      channelId,
      message,
      currentUser.id,
      optionId,
    );
    setVotingOptionId(null);
    if (!res.ok && res.error) {
      setError(res.error);
    }
  }

  async function handleEndEarly() {
    if (!canEndEarly || closing) return;
    setClosing(true);
    setError('');
    const res = await closePollEarly(
      serverId,
      channelId,
      message,
      currentUser,
      canModerate,
    );
    setClosing(false);
    if (!res.ok && res.error) {
      setError(res.error);
    }
  }

  return (
    <div className="mt-1.5 max-w-md rounded-xl bg-[#111319]/95 border border-white/15 p-3.5 space-y-3 shadow-lg">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 space-y-0.5">
          <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-indigo-300">
            <BarChart2 className="w-3.5 h-3.5 shrink-0" />
            <span>Poll</span>
            <span className="text-white/30">•</span>
            <span className="text-white/55 font-semibold">
              {poll.allowMultiple ? 'Select multiple' : 'Select one'}
            </span>
          </div>
          <h4 className="text-[14.5px] font-semibold text-white leading-snug break-words">
            <TwemojiText text={poll.question} />
          </h4>
        </div>
      </div>

      <div className="space-y-1.5">
        {poll.options.map((opt) => {
          const entry = stats.perOption[opt.id] ?? { count: 0, userVoted: false };
          const pct =
            stats.totalVotesCount > 0
              ? Math.round((entry.count / stats.totalVotesCount) * 100)
              : 0;
          const isBusy = votingOptionId === opt.id;

          return (
            <button
              key={opt.id}
              type="button"
              disabled={isEnded || Boolean(votingOptionId)}
              onClick={() => handleVote(opt.id)}
              className={`relative w-full min-h-[38px] px-3 py-2 rounded-lg border text-left overflow-hidden flex items-center justify-between gap-2.5 transition-colors ${
                isEnded ? 'cursor-default' : 'cursor-pointer'
              } ${
                entry.userVoted
                  ? 'border-indigo-400/65 bg-indigo-500/15 text-white'
                  : 'border-white/12 bg-white/[0.04] hover:bg-white/[0.08] text-white/90'
              }`}
            >
              {showResults && (
                <div
                  aria-hidden="true"
                  style={{ width: `${pct}%` }}
                  className={`pointer-events-none absolute inset-y-0 left-0 transition-all duration-300 ${
                    entry.userVoted ? 'bg-indigo-500/30' : 'bg-white/[0.08]'
                  }`}
                />
              )}

              <div className="relative z-10 flex items-center gap-2 min-w-0">
                <span
                  className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                    entry.userVoted
                      ? 'bg-indigo-400 border-indigo-300 text-black'
                      : 'border-white/30 bg-black/30'
                  }`}
                >
                  {entry.userVoted && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                </span>
                {opt.emoji && (
                  <TwemojiImg emoji={opt.emoji} className="w-4 h-4 shrink-0" />
                )}
                <span className="text-[13.5px] font-medium break-words">
                  <TwemojiText text={opt.text} />
                </span>
              </div>

              {showResults && (
                <div className="relative z-10 flex items-center gap-1.5 shrink-0 text-xs tabular-nums">
                  <span className="text-white/55">{entry.count}</span>
                  <span className="font-bold text-white min-w-[34px] text-right">
                    {isBusy ? '...' : `${pct}%`}
                  </span>
                </div>
              )}
            </button>
          );
        })}
      </div>

      {error && <p className="text-[11px] font-medium text-rose-300">{error}</p>}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[11px] text-white/50">
        <div className="flex items-center gap-2 tabular-nums">
          <span>
            {stats.uniqueVoterCount}{' '}
            {stats.uniqueVoterCount === 1 ? 'vote' : 'votes'}
          </span>
          <span>•</span>
          <span className="inline-flex items-center gap-1">
            <Clock className="w-3 h-3" />
            {formatPollRemaining(poll.closesAt, poll.closed)}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {!showResults && (
            <button
              type="button"
              onClick={() => setShowResultsWithoutVote(true)}
              className="inline-flex items-center gap-1 text-white/65 hover:text-white transition-colors cursor-pointer"
            >
              <Eye className="w-3 h-3" />
              <span>Show results</span>
            </button>
          )}
          {canEndEarly && (
            <button
              type="button"
              disabled={closing}
              onClick={handleEndEarly}
              className="text-rose-300/85 hover:text-rose-200 font-semibold transition-colors cursor-pointer disabled:opacity-50"
            >
              {closing ? 'Ending...' : 'End Poll'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
