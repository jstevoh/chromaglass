/**
 * The comments on the channel's videos (PLAN 44i-2e): read them, find the
 * ones nobody on the channel has answered, and reply, from the assistant.
 *
 * What was asked. The owner picked everything for sendreel (2026-11-28), and
 * comments are the part of a channel that wants a person every day: someone
 * asks what the music was, or how the look was made, and an answer the same
 * evening is worth more than a better film next month. Studio's comment page
 * shows them one video at a time and mixes the answered with the unanswered;
 * the question a channel owner asks is "who is waiting on me?", across every
 * video. So the list can be the whole channel's, newest first, and
 * `unanswered` keeps only the threads with no reply from the channel.
 *
 * Why its own scope, asked only when wanted (as 44i-2d's analytics). Listing
 * comment threads and posting a reply need `youtube.force-ssl`, a scope the
 * upload sign-in never asked for and one whose consent line ("see, edit, and
 * permanently delete your YouTube videos, ratings, comments and captions")
 * nobody who only uploads should be shown. `login --add comments` asks for it
 * on top of what the saved key has; a later plain `login` keeps it
 * (analytics.js `scopesFor`, the same `OPT_IN` list). The key's own scope list
 * is read before any request, so a missing scope costs nothing and says which
 * command fixes it; a key saved before the list was kept is tried, and
 * Google's refusal is read the same way.
 *
 * What "answered" means, and why it is read rather than guessed. A thread is
 * answered when the channel wrote it, or when any reply in it is the
 * channel's. The thread list carries only a few of a thread's replies (the
 * API says so: `replies` is a subset, `totalReplyCount` the whole), so a busy
 * thread whose channel reply is the seventh would read as unanswered from the
 * list alone, and the owner would be told to answer a person already
 * answered. When the replies shown are fewer than the count and none is the
 * channel's, the thread's replies are read in full (`comments.list`, 1 unit
 * each). Text is asked for as `plainText`: the default is HTML, and an
 * assistant reading "&amp;" and "<br>" back to the owner is the bug.
 *
 * Why a reply is checked before it is sent. A reply is public and under the
 * channel's name; it cannot be taken back by this tool (no delete here, as
 * no video delete). The thread is read first: a thread on another channel's
 * video is refused (this is a tool for the owner's own channel, and a reply
 * there would speak for the owner somewhere they did not ask), one that
 * cannot be replied to is refused in words rather than by Google's 403, and
 * one the channel already answered with the same words is refused unless
 * `again: true`, so a call retried after a timeout does not post the answer
 * twice (as `upload_video` never makes a second copy). The text is
 * YouTube's limit, 10,000 characters, checked before any request.
 *
 * Costs (the Data API's 10,000 a day): a page of threads is 1 unit, a
 * thread's full replies 1, a reply 50. `unanswered` reads at most
 * PAGES_MAX pages of 100, so a search for the waiting ones on a large channel
 * costs at most that many units and says whether there were more.
 *
 * Pure apart from `ask` (the server's GET to the Data API) and `send` (its
 * POST), so the check drives it through the server.
 */
export const COMMENTS_SCOPE = 'https://www.googleapis.com/auth/youtube.force-ssl';
export const COMMENTS_MAX = 100;
export const PAGES_MAX = 5;
export const TEXT_MAX = 10_000;
export const REPLY_UNITS = 50;
const ORDERS = ['time', 'relevance'];

export const COMMENTS_OFF = (run) => `Comments are not switched on for this sign-in. Run: ${run} login --add comments (Google asks once more; tick "See, edit, and permanently delete your YouTube videos, ratings, comments and captions").`;

/** What a refusal from the comment endpoints means, or null for one this file has no words for. */
export function commentsFix(e, run) {
  const r = `${e?.reason ?? ''} ${e?.message ?? ''}`;
  if (/insufficientPermissions|ACCESS_TOKEN_SCOPE_INSUFFICIENT|insufficient authentication scopes/i.test(r)) return COMMENTS_OFF(run);
  if (/commentsDisabled/i.test(r)) return 'Comments are turned off on this video, so there are none to read or answer.';
  if (/parentCommentNotFound|commentNotFound/i.test(r)) return 'That comment is not on YouTube any more (deleted, or held for review).';
  if (/ineligibleAccount/i.test(r)) return 'YouTube will not let this sign-in comment: the Google account needs its YouTube channel set up for comments (open youtube.com, post one comment by hand once).';
  return null;
}

/** One comment as the owner reads it. */
function view(c, channelId) {
  const s = c?.snippet ?? {};
  return {
    id: c?.id, author: s.authorDisplayName ?? '', by_channel: s.authorChannelId?.value === channelId,
    text: s.textDisplay ?? s.textOriginal ?? '', likes: Number(s.likeCount ?? 0), published: s.publishedAt,
    ...(s.updatedAt && s.updatedAt !== s.publishedAt ? { edited: s.updatedAt } : {}),
  };
}

/** Every reply of a thread: the ones the list carried, or all of them when it carried fewer than there are. */
async function repliesOf(t, ask) {
  const shown = t.replies?.comments ?? [];
  if (shown.length >= Number(t.snippet?.totalReplyCount ?? 0)) return { all: shown, units: 0 };
  const all = []; let pageToken; let units = 0;
  do {
    const j = await ask('comments', { part: 'snippet', parentId: t.id, maxResults: 100, textFormat: 'plainText', pageToken });
    units++;
    all.push(...(j.items ?? []));
    pageToken = j.nextPageToken;
  } while (pageToken && units < PAGES_MAX);
  return { all, units };
}

/** Whether the channel already spoke in a thread, reading the full replies only when that can change the answer. */
async function answeredOf(t, channelId, ask) {
  const byUs = (c) => c?.snippet?.authorChannelId?.value === channelId;
  if (byUs(t.snippet?.topLevelComment)) return { answered: true, units: 0 };
  if ((t.replies?.comments ?? []).some(byUs)) return { answered: true, units: 0 };
  const { all, units } = await repliesOf(t, ask);
  return { answered: all.some(byUs), units };
}

const link = (videoId, commentId) => (videoId ? `https://www.youtube.com/watch?v=${videoId}&lc=${commentId}` : null);

/**
 * The threads on one video or on the whole channel, newest first (or by `relevance`), with
 * `held` for the ones YouTube holds for review and `unanswered` for the ones waiting on the channel.
 */
export async function listComments({ ask, names, channelId, video, held = false, unanswered = false, order = 'time', limit }) {
  const n = limit === undefined ? 20 : Number(limit);
  if (!Number.isInteger(n) || n < 1 || n > COMMENTS_MAX) throw new Error(`limit is a whole number from 1 to ${COMMENTS_MAX}.`);
  if (!ORDERS.includes(order)) throw new Error(`order is ${ORDERS.join(' or ')}, not ${JSON.stringify(order)}.`);
  const query = {
    part: 'snippet,replies', textFormat: 'plainText', order, maxResults: unanswered ? COMMENTS_MAX : n,
    ...(video ? { videoId: video.id } : { allThreadsRelatedToChannelId: channelId }),
    ...(held ? { moderationStatus: 'heldForReview' } : {}),
  };
  const threads = []; let pageToken; let pages = 0; let units = 0; let read = 0; let more = false;
  do {
    const j = await ask('commentThreads', { ...query, pageToken });
    pages++; units++;
    for (const t of j.items ?? []) {
      read++;
      const { answered, units: u } = await answeredOf(t, channelId, ask);
      units += u;
      if (unanswered && answered) continue;
      if (threads.length >= n) { more = true; break; }
      const top = view(t.snippet?.topLevelComment, channelId);
      const videoId = t.snippet?.videoId ?? t.snippet?.topLevelComment?.snippet?.videoId;
      threads.push({
        thread_id: t.id, video_id: videoId, url: link(videoId, t.id), author: top.author, text: top.text, likes: top.likes, published: top.published,
        ...(top.edited ? { edited: top.edited } : {}), replies: Number(t.snippet?.totalReplyCount ?? 0), answered, can_reply: t.snippet?.canReply !== false,
        ...(t.replies?.comments?.length ? { replies_shown: t.replies.comments.map((c) => view(c, channelId)) } : {}),
      });
    }
    pageToken = j.nextPageToken;
    if (more) break;
    if (!unanswered || threads.length >= n) { more = more || Boolean(pageToken); break; }
  } while (pageToken && pages < PAGES_MAX);
  if (pageToken && pages >= PAGES_MAX && unanswered && threads.length < n) more = true;
  if (!video && threads.length) {
    const ids = [...new Set(threads.map((t) => t.video_id).filter(Boolean))];
    const named = await names(ids);
    for (const t of threads) {
      const nm = named.get(t.video_id);
      if (nm?.key) t.key = nm.key;
      if (nm?.title) t.video_title = nm.title;
    }
  }
  return {
    ...(video ? { video_id: video.id, ...(video.key ? { key: video.key } : {}), title: video.title } : { channel: true }),
    order, ...(held ? { held: true } : {}), ...(unanswered ? { unanswered: true } : {}),
    threads, read, more, units,
    ...(threads.length ? {} : { note: unanswered ? 'Nobody is waiting on a reply.' : held ? 'Nothing is held for review.' : 'No comments.' }),
  };
}

const same = (a, b) => String(a ?? '').replace(/\s+/g, ' ').trim() === String(b ?? '').replace(/\s+/g, ' ').trim();

/** A reply under the channel's name, after the thread is read: on this channel, open to replies, not already said. */
export async function replyComment({ ask, send, channelId, threadId, text, again = false }) {
  const id = String(threadId ?? '').trim();
  if (!id) throw new Error('Pass thread_id (from comments).');
  const words = String(text ?? '').trim();
  if (!words) throw new Error('The reply has no words.');
  if ([...words].length > TEXT_MAX) throw new Error(`The reply is ${[...words].length} characters; YouTube takes at most ${TEXT_MAX}.`);
  const j = await ask('commentThreads', { part: 'snippet,replies', id, textFormat: 'plainText' });
  let units = 1;
  const t = j.items?.[0];
  if (!t) throw new Error(`No comment thread ${id} (deleted, held for review, or not a thread id: pass thread_id from comments).`);
  if (t.snippet?.channelId !== channelId) throw new Error('That comment is on another channel\'s video; replies go only to comments on this channel.');
  if (t.snippet?.canReply === false) throw new Error('YouTube does not let this channel reply to that comment (its replies are closed).');
  const { all, units: u } = await repliesOf(t, ask);
  units += u;
  const said = all.find((c) => c?.snippet?.authorChannelId?.value === channelId && same(c.snippet?.textOriginal ?? c.snippet?.textDisplay, words));
  const videoId = t.snippet?.videoId ?? t.snippet?.topLevelComment?.snippet?.videoId;
  if (said && !again) throw new Error(`The channel already replied with these words (${link(videoId, said.id) ?? said.id}). Pass again: true only if the owner wants it posted twice.`);
  const r = await send('comments', { snippet: { parentId: id, textOriginal: words } });
  units += REPLY_UNITS;
  return { replied: true, reply_id: r.id, thread_id: id, video_id: videoId, url: link(videoId, r.id), to: view(t.snippet?.topLevelComment, channelId).author, text: words, units };
}

/* The two tools as the assistant sees them (beside the server, which is near its 100 KB ceiling). */
const str = { type: 'string' };
export const COMMENT_TOOLS = [
  {
    name: 'comments',
    description: "The comment threads on one video (video_id or the manifest's key) or on every video of the channel (after login --add comments): who wrote, what, when, likes, the replies, whether the channel has answered, and a link to each. unanswered: true keeps only the threads with no reply from the channel; held: true lists the ones YouTube holds for review. 1 quota unit a page of threads, 1 more for each busy thread whose replies are read in full.",
    inputSchema: {
      type: 'object',
      properties: {
        video_id: str, key: { type: 'string', description: 'A manifest key in place of video_id.' },
        unanswered: { type: 'boolean', description: 'Only threads nobody on the channel has replied to.' },
        held: { type: 'boolean', description: 'Comments held for review instead of the published ones.' },
        order: { type: 'string', enum: ['time', 'relevance'], description: 'Newest first (time, the default) or by relevance.' },
        limit: { type: 'integer', minimum: 1, maximum: COMMENTS_MAX, description: 'Threads to return, 20 by default.' },
      },
    },
  },
  {
    name: 'reply_comment',
    description: `Reply to a comment thread on this channel, in public, under the channel's name (after login --add comments). Only when the owner said so in this conversation, with the words shown to them first. Refused when the channel already replied with the same words (again: true posts it anyway). ${REPLY_UNITS} quota units, plus 1 or 2 to read the thread first.`,
    inputSchema: { type: 'object', required: ['thread_id', 'text'], properties: { thread_id: { type: 'string', description: 'thread_id from comments.' }, text: { type: 'string', description: 'The reply, as plain text (up to 10,000 characters).' }, again: { type: 'boolean' } } },
  },
];
