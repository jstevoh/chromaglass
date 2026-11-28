/**
 * Comments, for `npm run youtube` (PLAN 44i-2e). A module of scripts/youtube.mjs,
 * which is past 40 KB, so this part lives beside it, as youtubeAnalytics.mjs does.
 *
 * The stand-in Google here answers the Data API's comment endpoints the way
 * the API's reference pages say they do (read 2026-11-28): `commentThreads`
 * takes exactly one of `videoId`, `allThreadsRelatedToChannelId` or `id`,
 * at most 100 a page, `order` time or relevance, `moderationStatus` only
 * among its three words; the text is HTML unless `textFormat=plainText`
 * (so "&" arrives as "&amp;" and a new line as "<br>" to a server that
 * forgot); a thread's `replies` carries at most five of its replies, and the
 * rest are read from `comments` by `parentId`; a video with comments off is
 * refused 403 `commentsDisabled`; a reply (`comments` POST) is refused
 * without words (`commentTextRequired`), past 10,000 characters
 * (`commentTextTooLong`), to a thread closed to replies (403 `forbidden`)
 * and to a missing parent (404 `parentCommentNotFound`), and is otherwise
 * posted, on any channel's video, as the real API posts it. Every endpoint
 * refuses a key without `youtube.force-ssl` as Google does (403,
 * insufficientPermissions). So every guard the server keeps before a reply
 * is measured by what reached the stand-in, not by what the server says.
 *
 * What it holds:
 *  - before `login --add comments` both tools are refused with that command
 *    and nothing is asked; a key with no scope list is tried and Google's
 *    403 read as the same words; `login --add comments` asks for both
 *    scopes and a later `login --add analytics` keeps it; `setup` says off,
 *    then on.
 *  - one video's threads: only that video's, as plain text, each answered
 *    or not as the channel's own words say (its own thread, a reply among
 *    the five shown, a reply that is the seventh), the full replies read only
 *    for a busy thread with no channel reply shown, a link to each comment.
 *  - the channel's unanswered threads, newest first, from the second page of
 *    100 when the first is all answered, named by manifest key or YouTube's
 *    title, with whether there are more; held ones only when asked; a video
 *    with comments off said in words; a limit past 100 and an unknown order
 *    refused with nothing asked; relevance passed on.
 *  - `textOriginal` only on the channel's own comments, as the API promises it
 *    only to a comment's author; `comments.list` needs `part` as
 *    `commentThreads` does.
 *  - a reply: the words trimmed, posted once to that thread, the thread then
 *    answered; the same words again refused (also when the channel's reply is
 *    the seventh), posted with `again`; no words, too many words, a thread on
 *    another channel, one closed to replies and one that is not there all
 *    refused with nothing posted.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const FS = 'https://www.googleapis.com/auth/youtube.force-ssl';
const YT = 'https://www.googleapis.com/auth/youtube';
const AN = 'https://www.googleapis.com/auth/yt-analytics.readonly';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, ms) => { const end = Date.now() + ms; while (Date.now() < end) { if (await fn()) return true; await sleep(50); } return false; };
const html = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;').replace(/\n/g, '<br>');
const ME = 'UC1';

/* The channel's comments this run makes up. Times count down from T0, so "newest first" is a known order. */
const T0 = Date.parse('2026-11-27T12:00:00Z');
const at = (min) => new Date(T0 - min * 60_000).toISOString();
function makeThreads() {
  const threads = new Map();
  let n = 0;
  const c = (author, channelId, text, min, likes = 0) => ({ id: `c${++n}`, author, channelId, text, published: at(min), likes });
  const thread = (id, videoId, top, { replies = [], mod = 'published', canReply = true, channelId = ME } = {}) => {
    threads.set(id, { id, videoId, channelId, top: { ...top, id }, replies, mod, canReply });
  };
  // vidB, Lava Pop: 120 answered threads, the newest on the channel, then two waiting.
  for (let i = 0; i < 120; i++) thread(`tB${i}`, 'vidB', c(`Fan ${i}`, `UCf${i}`, `Nice ${i}`, i), { replies: [c('Stand-in Channel', ME, `Thanks ${i}`, i - 0.5)] });
  thread('tBu1', 'vidB', c('Gil', 'UCg', 'Which oil is this?', 130));
  thread('tBu2', 'vidB', c('Hal', 'UCh', 'Where can I see it live?', 131), { replies: [c('Kim', 'UCk', 'See you there!', 130.5)] });
  // vidA, Night Sea.
  thread('tA1', 'vidA', c('Ana', 'UCa', "What's the music? & where's the oil from?\nLove it", 200, 3));
  const busy = (who, k, mine) => Array.from({ length: 7 }, (_, i) => (i === mine ? c('Stand-in Channel', ME, `Thanks ${who}!`, 199 - i) : c(`Viewer ${k}${i}`, `UCv${k}${i}`, `+1 ${i}`, 199 - i)));
  thread('tA2', 'vidA', c('Ben', 'UCb', 'Gorgeous', 201, 9), { replies: busy('Ben', 'b', 2) });
  thread('tA3', 'vidA', c('Stand-in Channel', ME, 'Made with ChromaGlass, ask me anything', 202, 1));
  thread('tA4', 'vidA', c('Cy', 'UCc', 'How long did this take?', 203, 2), { replies: busy('Cy', 'c', 6) });
  thread('tA5', 'vidA', c('Dee', 'UCd', 'Tutorial please', 204, 4), { replies: busy('Dee', 'd', -1) });
  thread('tNo', 'vidA', c('Eve', 'UCe', 'first', 205), { canReply: false });
  thread('tH1', 'vidA', c('Spammy', 'UCs', 'cheap views here', 206), { mod: 'heldForReview' });
  // vidC is on the channel but not in the manifest; vidZ is another channel's.
  thread('tC1', 'vidC', c('Ivy', 'UCi', 'Song?', 300));
  thread('tZ1', 'vidZ', c('Jo', 'UCj', 'Hello', 10), { channelId: 'UC2' });
  return threads;
}

const comment = (x, { plain, videoId, parentId }) => ({
  kind: 'youtube#comment', id: x.id,
  snippet: { authorDisplayName: x.author, authorChannelId: { value: x.channelId }, textDisplay: plain ? x.text : html(x.text), ...(x.channelId === ME ? { textOriginal: x.text } : {}), likeCount: x.likes, publishedAt: x.published, updatedAt: x.published, videoId, ...(parentId ? { parentId } : {}) },
});
const threadOut = (t, { plain, replies }) => ({
  kind: 'youtube#commentThread', id: t.id,
  snippet: { channelId: t.channelId, videoId: t.videoId, topLevelComment: comment(t.top, { plain, videoId: t.videoId }), canReply: t.canReply, totalReplyCount: t.replies.length, isPublic: true },
  ...(replies && t.replies.length ? { replies: { comments: t.replies.slice(0, 5).map((r) => comment(r, { plain, videoId: t.videoId, parentId: t.id })) } } : {}),
});

export async function commentRoutes(g, req, res, p, q, { json, err, body }) {
  if (p !== '/youtube/v3/commentThreads' && p !== '/youtube/v3/comments') return false;
  g.cm ??= { tried: 0, asks: [], posts: [], threads: makeThreads(), disabled: new Set() };
  g.cm.tried++;
  const bearer = (req.headers.authorization ?? '').replace(/^Bearer /, '');
  if (!(g.scopeOf.get(bearer) ?? '').split(' ').includes(FS)) {
    if (req.method === 'POST') await body(req);
    json(res, 403, { error: { code: 403, message: 'Request had insufficient authentication scopes.', errors: [{ reason: 'insufficientPermissions' }], status: 'PERMISSION_DENIED' } });
    return true;
  }
  const a = Object.fromEntries(q);
  const bad = (reason, m) => { err(res, 400, reason, m); return true; };
  const plain = a.textFormat === 'plainText';
  if (a.textFormat && !['plainText', 'html'].includes(a.textFormat)) return bad('invalidTextFormat', a.textFormat);
  const page = (list, max) => {
    const off = a.pageToken ? Number(a.pageToken.slice(1)) : 0;
    const items = list.slice(off, off + max);
    return { items, ...(off + max < list.length ? { nextPageToken: `p${off + max}` } : {}) };
  };
  const max = a.maxResults === undefined ? 20 : Number(a.maxResults);

  if (p === '/youtube/v3/commentThreads' && req.method === 'GET') {
    g.cm.asks.push({ path: 'commentThreads', ...a });
    if (!(a.part ?? '').split(',').includes('snippet')) return bad('missingRequiredParameter', 'part');
    const by = ['videoId', 'allThreadsRelatedToChannelId', 'id'].filter((k) => a[k] !== undefined);
    if (by.length !== 1) return bad('incompatibleParameters', 'Exactly one of id, videoId, allThreadsRelatedToChannelId');
    if (a.id !== undefined && (a.moderationStatus || a.order || a.maxResults || a.pageToken)) return bad('incompatibleParameters', 'id takes no paging, order or moderation filter');
    if (!(Number.isInteger(max) && max >= 1 && max <= 100)) return bad('invalidValue', 'maxResults');
    if (a.order && !['time', 'relevance'].includes(a.order)) return bad('invalidValue', 'order');
    if (a.moderationStatus && !['heldForReview', 'likelySpam', 'published'].includes(a.moderationStatus)) return bad('invalidValue', 'moderationStatus');
    if (a.videoId !== undefined) {
      if (g.cm.disabled.has(a.videoId)) { json(res, 403, { error: { code: 403, message: 'The video identified by the videoId parameter has disabled comments.', errors: [{ reason: 'commentsDisabled' }] } }); return true; }
      if (!g.videos.has(a.videoId)) { err(res, 404, 'videoNotFound', a.videoId); return true; }
    }
    const replies = (a.part ?? '').split(',').includes('replies');
    let list = [...g.cm.threads.values()];
    if (a.id !== undefined) list = a.id.split(',').map((x) => g.cm.threads.get(x)).filter(Boolean);
    else {
      list = list.filter((t) => (a.videoId !== undefined ? t.videoId === a.videoId : t.channelId === a.allThreadsRelatedToChannelId) && t.mod === (a.moderationStatus ?? 'published'));
      list.sort(a.order === 'relevance' ? (x, y) => y.top.likes - x.top.likes : (x, y) => (x.top.published < y.top.published ? 1 : -1));
    }
    const pg = a.id !== undefined ? { items: list } : page(list, max);
    json(res, 200, { kind: 'youtube#commentThreadListResponse', ...pg, items: pg.items.map((t) => threadOut(t, { plain, replies })) });
    return true;
  }
  if (p === '/youtube/v3/comments' && req.method === 'GET') {
    g.cm.asks.push({ path: 'comments', ...a });
    const t = g.cm.threads.get(a.parentId ?? '');
    if (!a.parentId) return bad('missingRequiredParameter', 'parentId');
    if (!(a.part ?? '').split(',').includes('snippet')) return bad('missingRequiredParameter', 'part');
    if (!(Number.isInteger(max) && max >= 1 && max <= 100)) return bad('invalidValue', 'maxResults');
    const pg = page(t ? t.replies : [], max);
    json(res, 200, { kind: 'youtube#commentListResponse', ...pg, items: pg.items.map((r) => comment(r, { plain, videoId: t.videoId, parentId: t.id })) });
    return true;
  }
  if (p === '/youtube/v3/comments' && req.method === 'POST') {
    let b = {};
    try { b = JSON.parse((await body(req)).toString() || '{}'); } catch { /* none */ }
    const s = b.snippet ?? {};
    g.cm.posts.push({ part: a.part, parentId: s.parentId, text: s.textOriginal });
    if (a.part !== 'snippet') return bad('missingRequiredParameter', 'part');
    if (!s.parentId) return bad('parentIdMissing', 'snippet.parentId');
    const t = g.cm.threads.get(s.parentId);
    if (!t) { err(res, 404, 'parentCommentNotFound', s.parentId); return true; }
    if (!s.textOriginal) return bad('commentTextRequired', 'snippet.textOriginal');
    if ([...s.textOriginal].length > 10_000) return bad('commentTextTooLong', 'snippet.textOriginal');
    if (!t.canReply) { err(res, 403, 'forbidden', 'The comment cannot be created due to insufficient permissions.'); return true; }
    const r = { id: `${t.id}.r${t.replies.length + 1}`, author: 'Stand-in Channel', channelId: ME, text: s.textOriginal, published: new Date().toISOString(), likes: 0 };
    t.replies.push(r);
    json(res, 200, comment(r, { plain: false, videoId: t.videoId, parentId: t.id }));
    return true;
  }
  return false;
}

export async function commentsScenario({ server, start, env, conf, dir, g, line, logs }) {
  g.cm ??= { tried: 0, asks: [], posts: [], threads: makeThreads(), disabled: new Set() };
  g.cm.disabled.add('vidD');
  const readJson = (f) => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch { return {}; } };
  const cconf = join(dir, 'conf-comments');
  mkdirSync(cconf, { recursive: true, mode: 0o700 });
  for (const f of ['client_secret.json', 'token.json']) writeFileSync(join(cconf, f), readFileSync(join(conf, f)));
  writeFileSync(join(cconf, 'settings.json'), JSON.stringify({ timeZone: 'America/Los_Angeles', categoryId: '10' }));
  writeFileSync(join(cconf, 'manifest.json'), JSON.stringify({ syncedAt: null, videos: [
    { videoId: 'vidA', key: 'night-sea', title: 'Night Sea (manifest)', status: 'ok' },
    { videoId: 'vidB', key: 'lava-pop', title: 'Lava Pop', status: 'ok' },
  ] }, null, 2));
  const film = (id, title, ch = ME) => g.videos.set(id, { id, snippet: { title, channelId: ch }, status: { privacyStatus: 'public' }, statistics: { viewCount: '0', likeCount: '0' }, contentDetails: { duration: 'PT2M' } });
  film('vidA', 'Night Sea'); film('vidB', 'Lava Pop'); film('vidC', 'Off The List'); film('vidD', 'Quiet One'); film('vidZ', 'Not Ours', 'UC2');
  const cenv = { ...env, CHROMAGLASS_YOUTUBE_DIR: cconf };
  const token = () => readJson(join(cconf, 'token.json'));
  const scopesAsked = () => (g.authAsked?.scope ?? '').split(' ');
  const session = async () => {
    const s = start(server, cenv); logs.push(s.out);
    await s.rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'check', version: '1' } });
    return s;
  };
  const end = async (s) => { s.child.stdin.end(); await Promise.race([s.exited, sleep(3000)]); };
  const setupLine = async () => { const su = start(server, cenv, ['setup']); logs.push(su.out); await Promise.race([su.exited, sleep(8000)]); return /^.*Comments: .*$/m.exec(su.out.all)?.[0] ?? ''; };
  const loginWith = async (args) => {
    const lg = start(server, cenv, ['login', ...args]);
    logs.push(lg.out);
    let url = null; let gone = false;
    lg.exited.then(() => { gone = true; });
    await until(() => { url = /(http:\/\/127\.0\.0\.1:\d+\/auth\?\S+)/.exec(lg.out.stderr)?.[1]; return url || gone; }, 4000);
    if (url) {
      const r = await fetch(url, { redirect: 'manual' }).catch(() => null);
      const back = r?.headers.get('location');
      if (back) await fetch(back).catch(() => null);
    }
    const code = await Promise.race([lg.exited, sleep(6000).then(() => 'running')]);
    if (code === 'running') await lg.kill();
    return { code, stderr: lg.out.stderr };
  };

  // Off: refused with the command, nothing asked.
  const s1 = await session();
  const tried0 = g.cm.tried;
  const off = await s1.tool('comments', {});
  const offR = await s1.tool('reply_comment', { thread_id: 'tA1', text: 'hi' });
  await end(s1);
  line('commentsOff', 'before login --add comments, comments and reply_comment are refused with that command and nothing is asked of YouTube',
    off.error && offR.error && /login --add comments/.test(off.text) && /login --add comments/.test(offR.text) && g.cm.tried === tried0, `${off.text.slice(0, 100)}; asked ${g.cm.tried - tried0}`);
  const setupOff = await setupLine();

  // A key with no scope list is tried; Google's 403 is the same words.
  const plainKey = token();
  const { scope: _drop, ...noList } = plainKey;
  writeFileSync(join(cconf, 'token.json'), JSON.stringify(noList));
  const s0 = await session();
  const tried1 = g.cm.tried;
  const fromGoogle = await s0.tool('comments', {});
  await end(s0);
  line('commentsFromGoogle', "a key that keeps no scope list is tried, and Google's insufficient-scope 403 is answered with login --add comments",
    fromGoogle.error && g.cm.tried > tried1 && /login --add comments/.test(fromGoogle.text), `${fromGoogle.text.slice(0, 120)}; tried ${g.cm.tried - tried1}`);
  writeFileSync(join(cconf, 'token.json'), JSON.stringify(plainKey));

  // On: both scopes asked, kept by a later opt-in.
  const add = await loginWith(['--add', 'comments']);
  const askedAdd = scopesAsked();
  const savedAdd = String(token().scope ?? '').split(' ');
  const more = await loginWith(['--add', 'analytics']);
  line('addComments', 'login --add comments asks Google for the upload and comment scopes and the key lists both; a later login --add analytics asks for comments again',
    add.code === 0 && askedAdd.includes(YT) && askedAdd.includes(FS) && savedAdd.includes(FS)
      && more.code === 0 && scopesAsked().includes(FS) && scopesAsked().includes(AN) && String(token().scope).split(' ').includes(FS),
    `exit ${add.code}/${more.code}, asked ${askedAdd.join(' ')} then ${scopesAsked().join(' ')}`);
  const setupOn = await setupLine();
  line('setupComments', 'setup says comments is an optional step that is off, then on once added',
    /ok\s+Comments: optional, off: .*login --add comments/.test(setupOff) && /ok\s+Comments: on/.test(setupOn), `${setupOff} / ${setupOn}`);

  const s = await session();
  const asked = (from) => g.cm.asks.slice(from);

  // One video.
  const a0 = g.cm.asks.length;
  const v = await s.tool('comments', { key: 'night-sea' });
  const vs = asked(a0); const th = v.v?.threads ?? []; const of = (id) => th.find((t) => t.thread_id === id);
  const lists = vs.filter((x) => x.path === 'commentThreads');
  line('videoThreads', "one video's threads are that video's alone, published ones only, with a link to each comment",
    !v.error && lists.length === 1 && lists[0].videoId === 'vidA' && !lists[0].allThreadsRelatedToChannelId && th.length === 6 && th.every((t) => t.video_id === 'vidA') && !of('tH1')
      && of('tA1')?.url === 'https://www.youtube.com/watch?v=vidA&lc=tA1' && v.v?.key === 'night-sea' && v.v?.title === 'Night Sea' && v.v?.more === false,
    v.error ? v.text.slice(0, 160) : `${th.length} threads, asks ${JSON.stringify(lists[0] ?? {}).slice(0, 120)}`);
  line('plainText', 'comment text arrives as the person wrote it (plain text, not "&amp;" and "<br>")',
    of('tA1')?.text === "What's the music? & where's the oil from?\nLove it" && of('tA2')?.replies_shown?.[0]?.text === '+1 0', JSON.stringify(of('tA1')?.text ?? null));
  line('answered', "a thread the channel wrote, or one with the channel's reply among those shown, is answered; one without is not",
    of('tA3')?.answered === true && of('tA2')?.answered === true && of('tA1')?.answered === false && of('tA5')?.answered === false && of('tNo')?.can_reply === false,
    th.map((t) => `${t.thread_id}:${t.answered}`).join(' '));
  line('deepReply', "a thread whose channel reply is the seventh, past the five the list carries, is answered (its replies read in full)",
    of('tA4')?.answered === true && of('tA4')?.replies === 7, `tA4 ${of('tA4')?.answered}`);
  const parents = vs.filter((x) => x.path === 'comments').map((x) => x.parentId).sort();
  line('readsOnlyBusy', "a thread's full replies are read only when the list showed fewer than there are and none of them the channel's (tA4, tA5; not tA2)",
    parents.join(',') === 'tA4,tA5' && vs.filter((x) => x.path === 'comments').every((x) => x.textFormat === 'plainText'), parents.join(','));
  const lp = await s.tool('comments', { key: 'lava-pop', limit: 5 });
  line('listMore', 'a listing that stops at its limit says there are more (Lava Pop has 122 threads)',
    !lp.error && lp.v?.threads?.length === 5 && lp.v?.more === true, lp.error ? lp.text.slice(0, 120) : `${lp.v?.threads?.length} threads, more ${lp.v?.more}`);
  const aZ = g.cm.asks.length;
  const notOurs = await s.tool('comments', { video_id: 'vidZ' });
  line('commentsOwnVideo', "another channel's video is refused, with no comments asked for", notOurs.error && /No video vidZ on this channel/.test(notOurs.text) && asked(aZ).length === 0, `${notOurs.text.slice(0, 100)}; asked ${asked(aZ).length}`);

  // The channel's unanswered, across pages.
  const a1 = g.cm.asks.length;
  const u = await s.tool('comments', { unanswered: true, limit: 3 });
  const us = asked(a1).filter((x) => x.path === 'commentThreads'); const ut = u.v?.threads ?? [];
  line('unansweredChannel', "the channel's unanswered threads, newest first, come from the second page of 100 when the first is all answered, and say there are more",
    !u.error && ut.map((t) => t.thread_id).join(',') === 'tBu1,tBu2,tA1' && us.length === 2 && us.every((x) => x.allThreadsRelatedToChannelId === 'UC1' && x.maxResults === '100' && !x.videoId) && us[1].pageToken && u.v?.more === true
      && ut[0].key === 'lava-pop' && ut[2].key === 'night-sea',
    u.error ? u.text.slice(0, 160) : `${ut.map((t) => t.thread_id).join(',')}; pages ${us.length}; more ${u.v?.more}`);
  line('units', "the units a listing says it spent are the requests it made: two pages and two busy threads' replies (vidA: one page, two threads)",
    u.v?.units === 4 && asked(a1).length === 4 && v.v?.units === 3, `said ${u.v?.units}, asked ${asked(a1).length}; vidA said ${v.v?.units}`);
  const all = await s.tool('comments', { unanswered: true, limit: 50 });
  const at2 = all.v?.threads ?? [];
  line('titles', "off the manifest, a thread's video is named by its YouTube title; every unanswered one is listed and nothing answered, and no more is promised",
    !all.error && at2.find((t) => t.thread_id === 'tC1')?.video_title === 'Off The List' && at2.find((t) => t.thread_id === 'tA1')?.video_title === 'Night Sea (manifest)'
      && at2.map((t) => t.thread_id).sort().join(',') === 'tA1,tA5,tBu1,tBu2,tC1,tNo' && all.v?.more === false,
    all.error ? all.text.slice(0, 160) : at2.map((t) => `${t.thread_id}:${t.video_title}`).join(' '));

  // The cap: 520 answered threads on one video, then one waiting, read at most five pages deep.
  const capIds = [];
  for (let i = 0; i < 521; i++) {
    const id = `tE${i}`; capIds.push(id);
    const top = { id, author: `Many ${i}`, channelId: `UCm${i}`, text: `Hi ${i}`, published: at(400 + i), likes: 0 };
    g.cm.threads.set(id, { id, videoId: 'vidE', channelId: ME, top, mod: 'published', canReply: true, replies: i < 520 ? [{ id: `${id}r`, author: 'Stand-in Channel', channelId: ME, text: 'Thanks', published: at(399 + i), likes: 0 }] : [] });
  }
  film('vidE', 'Busy One');
  const aE = g.cm.asks.length;
  const cap = await s.tool('comments', { video_id: 'vidE', unanswered: true });
  const capPages = asked(aE).filter((x) => x.path === 'commentThreads').length;
  for (const id of capIds) g.cm.threads.delete(id);
  line('pagesCap', 'looking for unanswered threads reads at most five pages of 100, and says there may be more past them',
    !cap.error && capPages === 5 && (cap.v?.threads ?? []).length === 0 && cap.v?.more === true && cap.v?.units === 5, cap.error ? cap.text.slice(0, 120) : `pages ${capPages}, threads ${cap.v?.threads?.length}, more ${cap.v?.more}, units ${cap.v?.units}`);

  const a2 = g.cm.asks.length;
  const h = await s.tool('comments', { key: 'night-sea', held: true });
  line('held', 'held: true asks for the ones held for review, and lists only those',
    !h.error && asked(a2).find((x) => x.path === 'commentThreads')?.moderationStatus === 'heldForReview' && (h.v?.threads ?? []).map((t) => t.thread_id).join(',') === 'tH1',
    h.error ? h.text.slice(0, 120) : (h.v?.threads ?? []).map((t) => t.thread_id).join(','));
  const d = await s.tool('comments', { video_id: 'vidD' });
  line('disabled', 'a video with comments turned off is said in words', d.error && /turned off on this video/.test(d.text), d.text.slice(0, 120));
  const a3 = g.cm.asks.length;
  const big = await s.tool('comments', { limit: 101 });
  const zero = await s.tool('comments', { limit: 0 });
  const half = await s.tool('comments', { limit: 2.5 });
  const odd = await s.tool('comments', { order: 'oldest' });
  line('commentsLimit', 'a limit past 100, of 0 or not whole, and an order YouTube does not know are refused with nothing asked',
    [big, zero, half].every((x) => x.error && /1 to 100/.test(x.text)) && odd.error && /time or relevance/.test(odd.text) && asked(a3).length === 0, `${big.text.slice(0, 40)} / ${zero.text.slice(0, 40)} / ${half.text.slice(0, 40)} / ${odd.text.slice(0, 40)}; asked ${asked(a3).length}`);
  const a4 = g.cm.asks.length;
  const rel = await s.tool('comments', { key: 'night-sea', order: 'relevance' });
  line('relevance', 'order relevance is passed on, and the most liked comes first',
    !rel.error && asked(a4).find((x) => x.path === 'commentThreads')?.order === 'relevance' && rel.v?.threads?.[0]?.thread_id === 'tA2', rel.error ? rel.text.slice(0, 120) : rel.v?.threads?.[0]?.thread_id);

  // A reply.
  const p0 = g.cm.posts.length;
  const r = await s.tool('reply_comment', { thread_id: 'tA1', text: '  It is Scott Buckley, "Hymn to the Dawn".\n' });
  const sent = g.cm.posts.slice(p0);
  const after = await s.tool('comments', { key: 'night-sea', unanswered: true });
  line('reply', 'a reply posts the words, trimmed, once, to that thread, answers with a link to it, and the thread is answered after',
    !r.error && sent.length === 1 && sent[0].parentId === 'tA1' && sent[0].text === 'It is Scott Buckley, "Hymn to the Dawn".' && sent[0].part === 'snippet'
      && r.v?.url === `https://www.youtube.com/watch?v=vidA&lc=${r.v?.reply_id}` && r.v?.to === 'Ana' && r.v?.units === 51 && !(after.v?.threads ?? []).some((t) => t.thread_id === 'tA1'),
    r.error ? r.text.slice(0, 160) : `${JSON.stringify(sent)}; after ${(after.v?.threads ?? []).map((t) => t.thread_id).join(',')}`);
  const p1 = g.cm.posts.length;
  const twice = await s.tool('reply_comment', { thread_id: 'tA1', text: 'It is Scott Buckley,   "Hymn to the Dawn".' });
  const deep = await s.tool('reply_comment', { thread_id: 'tA4', text: 'Thanks Cy!' });
  const p2 = g.cm.posts.length;
  line('replyTwice', "the same words again are refused with nothing posted, also when the channel's reply is the seventh in the thread",
    twice.error && /already replied/.test(twice.text) && deep.error && /already replied/.test(deep.text) && p2 === p1, `${twice.text.slice(0, 80)} / ${deep.text.slice(0, 80)}; posted ${p2 - p1}`);
  const again = await s.tool('reply_comment', { thread_id: 'tA1', text: 'It is Scott Buckley, "Hymn to the Dawn".', again: true });
  line('replyAgain', 'again: true posts it all the same', !again.error && g.cm.posts.length === p2 + 1, again.text.slice(0, 120));
  const pK = g.cm.posts.length;
  const theirs = await s.tool('reply_comment', { thread_id: 'tBu2', text: 'See you there!' });
  line('replyOthersWords', "a viewer's reply with the same words does not stop the channel's", !theirs.error && g.cm.posts.length === pK + 1 && g.cm.posts[pK]?.parentId === 'tBu2', theirs.text.slice(0, 120));

  const a5 = g.cm.asks.length; const p3 = g.cm.posts.length;
  const empty = await s.tool('reply_comment', { thread_id: 'tA5', text: '   ' });
  const long = await s.tool('reply_comment', { thread_id: 'tA5', text: 'x'.repeat(10_001) });
  const asked5 = asked(a5).length;
  const other = await s.tool('reply_comment', { thread_id: 'tZ1', text: 'hi' });
  const closed = await s.tool('reply_comment', { thread_id: 'tNo', text: 'hi' });
  const none = await s.tool('reply_comment', { thread_id: 'tNope', text: 'hi' });
  line('replyGuards', 'no words and too many words are refused before anything is asked; a thread on another channel, one closed to replies and one not there are refused with nothing posted',
    empty.error && /no words/.test(empty.text) && long.error && /at most 10000/.test(long.text) && asked5 === 0
      && other.error && /another channel/.test(other.text) && closed.error && /closed/.test(closed.text) && none.error && /No comment thread tNope/.test(none.text) && g.cm.posts.length === p3,
    `${empty.text.slice(0, 40)} | ${long.text.slice(0, 40)} | ${other.text.slice(0, 50)} | ${closed.text.slice(0, 50)} | ${none.text.slice(0, 50)}; asked ${asked5}, posted ${g.cm.posts.length - p3}`);
  await end(s);
}

/* Each rule taken out of a copy of the server; each must fail its own line. */
export const COMMENTS_MUTANTS = [
  { rule: 'commentsOff', find: 'if (granted(loadToken(), COMMENTS_SCOPE) === false) throw', replace: 'if (false) throw' },
  { rule: 'commentsFromGoogle', in: 'youtube/comments.js', find: '/insufficientPermissions|ACCESS_TOKEN_SCOPE_INSUFFICIENT|insufficient authentication scopes/i.test(r)) return COMMENTS_OFF', replace: '/never-said/.test(r)) return COMMENTS_OFF' },
  { rule: 'addComments', in: 'youtube/analytics.js', find: ', comments: COMMENTS_SCOPE }', replace: ' }' },
  { rule: 'setupComments', in: 'youtube/setup.js', find: "cm === true ? 'on (read and reply)'", replace: "cm !== true ? 'on (read and reply)'" },
  { rule: 'videoThreads', in: 'youtube/comments.js', find: '...(video ? { videoId: video.id } : { allThreadsRelatedToChannelId: channelId }),', replace: 'allThreadsRelatedToChannelId: channelId,' },
  { rule: 'plainText', in: 'youtube/comments.js', find: "part: 'snippet,replies', textFormat: 'plainText', order", replace: "part: 'snippet,replies', order" },
  { rule: 'answered', in: 'youtube/comments.js', find: 'if (byUs(t.snippet?.topLevelComment)) return', replace: 'if (false) return' },
  { rule: 'deepReply', in: 'youtube/comments.js', find: 'if (shown.length >= Number(t.snippet?.totalReplyCount ?? 0)) return', replace: 'if (true) return' },
  { rule: 'readsOnlyBusy', in: 'youtube/comments.js', find: 'if ((t.replies?.comments ?? []).some(byUs)) return { answered: true, units: 0 };', replace: '' },
  { rule: 'unansweredChannel', in: 'youtube/comments.js', find: 'if (unanswered && answered) continue;', replace: '' },
  { rule: 'unansweredChannel', in: 'youtube/comments.js', find: '} while (pageToken && pages < PAGES_MAX);', replace: '} while (false);', as: 'pages' },
  { rule: 'unansweredChannel', in: 'youtube/comments.js', find: 'if (threads.length >= n) { more = true; break; }', replace: 'if (threads.length >= n) { break; }', as: 'moreFlag' },
  { rule: 'titles', in: 'youtube/comments.js', find: 'if (nm?.title) t.video_title = nm.title;', replace: '' },
  { rule: 'held', in: 'youtube/comments.js', find: "...(held ? { moderationStatus: 'heldForReview' } : {}),", replace: '' },
  { rule: 'disabled', in: 'youtube/comments.js', find: "/commentsDisabled/i.test(r)) return 'Comments are turned off", replace: "/never-said/.test(r)) return 'Comments are turned off" },
  { rule: 'commentsLimit', in: 'youtube/comments.js', find: 'n > COMMENTS_MAX) throw', replace: 'n > 1e9) throw' },
  { rule: 'commentsLimit', in: 'youtube/comments.js', find: 'if (!ORDERS.includes(order)) throw', replace: 'if (false) throw', as: 'orderWord' },
  { rule: 'relevance', in: 'youtube/comments.js', find: "textFormat: 'plainText', order, maxResults", replace: "textFormat: 'plainText', order: 'time', maxResults" },
  { rule: 'reply', in: 'youtube/comments.js', find: 'textOriginal: words } });', replace: 'textOriginal: String(text) } });', as: 'replyTrim' },
  { rule: 'replyTwice', in: 'youtube/comments.js', find: 'if (said && !again) throw', replace: 'if (false) throw' },
  { rule: 'replyTwice', in: 'youtube/comments.js', find: 'const { all, units: u } = await repliesOf(t, ask);\n  units += u;\n  const said', replace: 'const all = t.replies?.comments ?? []; const u = 0;\n  units += u;\n  const said', as: 'replyDeepDup' },
  { rule: 'replyAgain', in: 'youtube/comments.js', find: 'if (said && !again) throw', replace: 'if (said) throw' },
  { rule: 'pagesCap', in: 'youtube/comments.js', find: '} while (pageToken && pages < PAGES_MAX);', replace: '} while (pageToken);' },
  { rule: 'pagesCap', in: 'youtube/comments.js', find: 'if (pageToken && pages >= PAGES_MAX && unanswered && threads.length < n) more = true;', replace: '', as: 'capMore' },
  { rule: 'listMore', in: 'youtube/comments.js', find: 'more = more || Boolean(pageToken);', replace: 'more = more;' },
  { rule: 'units', in: 'youtube/comments.js', find: 'pages++; units++;', replace: 'pages++;' },
  { rule: 'reply', in: 'youtube/comments.js', find: 'units += REPLY_UNITS;', replace: '', as: 'replyUnits' },
  { rule: 'commentsOwnVideo', find: 'const video = await ownVideo(a, m);\n  const channelId', replace: "const video = a.video_id ? { id: String(a.video_id), title: '' } : await ownVideo(a, m);\n  const channelId" },
  { rule: 'replyOthersWords', in: 'youtube/comments.js', find: 'c?.snippet?.authorChannelId?.value === channelId && same(', replace: 'same(' },
  { rule: 'commentsLimit', in: 'youtube/comments.js', find: '|| n < 1 ||', replace: '||', as: 'limitLow' },
  { rule: 'commentsLimit', in: 'youtube/comments.js', find: 'if (!Number.isInteger(n) ||', replace: 'if (', as: 'limitWhole' },
  { rule: 'replyGuards', in: 'youtube/comments.js', find: "if (!words) throw new Error('The reply has no words.');", replace: '', as: 'replyEmpty' },
  { rule: 'replyGuards', in: 'youtube/comments.js', find: 'if ([...words].length > TEXT_MAX) throw', replace: 'if (false) throw', as: 'replyLong' },
  { rule: 'replyGuards', in: 'youtube/comments.js', find: 'if (t.snippet?.channelId !== channelId) throw', replace: 'if (false) throw', as: 'replyOtherChannel' },
  { rule: 'replyGuards', in: 'youtube/comments.js', find: 'if (t.snippet?.canReply === false) throw', replace: 'if (false) throw', as: 'replyClosed' },
];
