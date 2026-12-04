import express from 'express';
import type { Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';

dotenv.config();

const PORT = 3000;
const DESKTOP_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

interface ParsedChatMessage {
  id: string;
  author: string;
  role: 'viewer' | 'member' | 'moderator' | 'owner' | 'verified';
  type: 'text' | 'superchat' | 'membership' | 'sticker';
  text: string;
  timestamp: string;
  createdAt: number;
  avatarUrl?: string;
  memberLabel?: string;
  superChatAmount?: string;
  superChatColor?: string;
}

function extractVideoId(rawInput: string): string | null {
  const input = rawInput.trim();
  if (!input) return null;

  if (/^[a-zA-Z0-9_-]{11}$/.test(input)) {
    return input;
  }

  try {
    const normalized = input.startsWith('http') ? input : `https://${input}`;
    const url = new URL(normalized);
    const hostname = url.hostname.replace(/^www\./, '');

    if (hostname === 'youtu.be') {
      const candidate = url.pathname.split('/').filter(Boolean)[0];
      if (candidate && /^[a-zA-Z0-9_-]{11}$/.test(candidate)) return candidate;
    }

    if (hostname.endsWith('youtube.com')) {
      const vParam = url.searchParams.get('v');
      if (vParam && /^[a-zA-Z0-9_-]{11}$/.test(vParam)) return vParam;

      const segments = url.pathname.split('/').filter(Boolean);
      const liveIdx = segments.findIndex((s) => s === 'live' || s === 'embed' || s === 'shorts');
      if (liveIdx !== -1 && segments[liveIdx + 1] && /^[a-zA-Z0-9_-]{11}$/.test(segments[liveIdx + 1])) {
        return segments[liveIdx + 1];
      }
      if (segments[0] === 'video' && segments[1] && /^[a-zA-Z0-9_-]{11}$/.test(segments[1])) {
        return segments[1];
      }
    }
  } catch {
    return null;
  }

  return null;
}

function extractRunsText(runs: unknown): string {
  if (!Array.isArray(runs)) return '';
  return runs
    .map((run) => {
      if (run && typeof run === 'object') {
        const record = run as Record<string, unknown>;
        if (typeof record.text === 'string') return record.text;
        const emoji = record.emoji as Record<string, unknown> | undefined;
        if (emoji) {
          const shortcuts = emoji.shortcuts as string[] | undefined;
          if (Array.isArray(shortcuts) && shortcuts.length > 0) {
            return shortcuts[0];
          }
        }
      }
      return '';
    })
    .join('');
}

function formatMessageTime(usec?: string): string {
  const ms = usec ? Math.floor(Number(usec) / 1000) : Date.now();
  const date = Number.isFinite(ms) && ms > 0 ? new Date(ms) : new Date();
  return date.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

function detectRole(badges: unknown): {
  role: 'viewer' | 'member' | 'moderator' | 'owner' | 'verified';
  memberLabel?: string;
} {
  if (!Array.isArray(badges)) return { role: 'viewer' };

  let role: 'viewer' | 'member' | 'moderator' | 'owner' | 'verified' = 'viewer';
  let memberLabel: string | undefined;

  for (const b of badges) {
    const renderer = (b as Record<string, unknown>)?.liveChatAuthorBadgeRenderer as
      | Record<string, unknown>
      | undefined;
    if (!renderer) continue;
    const iconType = ((renderer.icon as Record<string, unknown> | undefined)?.iconType as string) || '';
    const tooltip = typeof renderer.tooltip === 'string' ? renderer.tooltip : '';

    if (iconType === 'OWNER') {
      return { role: 'owner' };
    }
    if (iconType === 'MODERATOR') {
      role = 'moderator';
    } else if (renderer.customThumbnail) {
      if (role === 'viewer') role = 'member';
      if (tooltip) memberLabel = tooltip;
    } else if (iconType === 'VERIFIED' && role === 'viewer') {
      role = 'verified';
    }
  }

  return { role, memberLabel };
}

function argbToHex(argb: unknown): string | undefined {
  if (typeof argb !== 'number') return undefined;
  const unsigned = argb >>> 0;
  const hex = (unsigned & 0x00ffffff).toString(16).padStart(6, '0');
  return `#${hex}`;
}

function parseActions(actions: unknown): ParsedChatMessage[] {
  if (!Array.isArray(actions)) return [];
  const results: ParsedChatMessage[] = [];

  for (const action of actions) {
    const act = action as Record<string, unknown>;
    const addAction = act.addChatItemAction as Record<string, unknown> | undefined;
    const item = addAction?.item as Record<string, unknown> | undefined;
    if (!item) continue;

    if (item.liveChatTextMessageRenderer) {
      const r = item.liveChatTextMessageRenderer as Record<string, unknown>;
      const id = typeof r.id === 'string' ? r.id : `yt-${Date.now()}-${Math.random()}`;
      const author = ((r.authorName as Record<string, unknown> | undefined)?.simpleText as string) || 'Penonton';
      const msgRuns = (r.message as Record<string, unknown> | undefined)?.runs;
      const text = extractRunsText(msgRuns).trim();
      if (!text) continue;

      const thumbnails = (r.authorPhoto as Record<string, unknown> | undefined)?.thumbnails as
        | Array<{ url?: string }>
        | undefined;
      const avatarUrl = thumbnails?.[thumbnails.length - 1]?.url;
      const { role, memberLabel } = detectRole(r.authorBadges);

      results.push({
        id,
        author,
        role,
        type: 'text',
        text,
        timestamp: formatMessageTime(r.timestampUsec as string | undefined),
        createdAt: Date.now(),
        avatarUrl,
        memberLabel,
      });
    } else if (item.liveChatPaidMessageRenderer) {
      const r = item.liveChatPaidMessageRenderer as Record<string, unknown>;
      const id = typeof r.id === 'string' ? r.id : `yt-sc-${Date.now()}-${Math.random()}`;
      const author = ((r.authorName as Record<string, unknown> | undefined)?.simpleText as string) || 'Supporter';
      const msgRuns = (r.message as Record<string, unknown> | undefined)?.runs;
      const text = extractRunsText(msgRuns).trim() || 'Super Chat!';
      const amount =
        ((r.purchaseAmountText as Record<string, unknown> | undefined)?.simpleText as string) || 'Super Chat';
      const thumbnails = (r.authorPhoto as Record<string, unknown> | undefined)?.thumbnails as
        | Array<{ url?: string }>
        | undefined;
      const avatarUrl = thumbnails?.[thumbnails.length - 1]?.url;
      const { role, memberLabel } = detectRole(r.authorBadges);

      results.push({
        id,
        author,
        role,
        type: 'superchat',
        text,
        superChatAmount: amount,
        superChatColor: argbToHex(r.headerBackgroundColor) || '#ffb300',
        timestamp: formatMessageTime(r.timestampUsec as string | undefined),
        createdAt: Date.now(),
        avatarUrl,
        memberLabel,
      });
    } else if (item.liveChatMembershipItemRenderer) {
      const r = item.liveChatMembershipItemRenderer as Record<string, unknown>;
      const id = typeof r.id === 'string' ? r.id : `yt-mem-${Date.now()}-${Math.random()}`;
      const author = ((r.authorName as Record<string, unknown> | undefined)?.simpleText as string) || 'Member Baru';
      const subtext = extractRunsText((r.headerSubtext as Record<string, unknown> | undefined)?.runs);
      const bodyText = extractRunsText((r.message as Record<string, unknown> | undefined)?.runs);
      const text = [subtext, bodyText].filter(Boolean).join(' — ') || 'Bergabung sebagai Member!';
      const thumbnails = (r.authorPhoto as Record<string, unknown> | undefined)?.thumbnails as
        | Array<{ url?: string }>
        | undefined;
      const avatarUrl = thumbnails?.[thumbnails.length - 1]?.url;

      results.push({
        id,
        author,
        role: 'member',
        type: 'membership',
        text,
        timestamp: formatMessageTime(r.timestampUsec as string | undefined),
        createdAt: Date.now(),
        avatarUrl,
      });
    } else if (item.liveChatPaidStickerRenderer) {
      const r = item.liveChatPaidStickerRenderer as Record<string, unknown>;
      const id = typeof r.id === 'string' ? r.id : `yt-stk-${Date.now()}-${Math.random()}`;
      const author = ((r.authorName as Record<string, unknown> | undefined)?.simpleText as string) || 'Supporter';
      const amount =
        ((r.purchaseAmountText as Record<string, unknown> | undefined)?.simpleText as string) || 'Super Sticker';
      const thumbnails = (r.authorPhoto as Record<string, unknown> | undefined)?.thumbnails as
        | Array<{ url?: string }>
        | undefined;

      results.push({
        id,
        author,
        role: 'viewer',
        type: 'sticker',
        text: 'Mengirim Super Sticker',
        superChatAmount: amount,
        superChatColor: argbToHex(r.backgroundColor) || '#00e5ff',
        timestamp: formatMessageTime(r.timestampUsec as string | undefined),
        createdAt: Date.now(),
        avatarUrl: thumbnails?.[thumbnails.length - 1]?.url,
      });
    }
  }

  return results;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      runtime: 'express',
      uptimeSec: Math.round(process.uptime()),
      ts: Date.now(),
    });
  });

  app.post('/api/youtube/resolve', async (req: Request, res: Response) => {
    try {
      const rawInput = typeof req.body?.input === 'string' ? req.body.input : '';
      const videoId = extractVideoId(rawInput);

      if (!videoId) {
        res.status(400).json({
          error: 'URL atau Video ID YouTube tidak valid. Contoh: https://youtube.com/live/xxxxx',
        });
        return;
      }

      const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;
      const response = await fetch(watchUrl, {
        headers: {
          'User-Agent': DESKTOP_UA,
          'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
        },
      });

      if (!response.ok) {
        res.status(502).json({
          error: `Gagal menghubungi YouTube (HTTP ${response.status}).`,
        });
        return;
      }

      const html = await response.text();

      const apiKeyMatch = html.match(/"INNERTUBE_API_KEY":"([^"]+)"/);
      const clientVersionMatch = html.match(/"clientVersion":"([^"]+)"/);
      const titleMatch =
        html.match(/<meta property="og:title" content="([^"]+)"/) ||
        html.match(/"title":"([^"]+)"/);
      const authorMatch = html.match(/"author":"([^"]+)"/);

      // Prefer liveChatRenderer initial continuation
      const liveChatSection = html.match(/"liveChatRenderer":\{[\s\S]{0,4000}?"continuation":"([^"]+)"/);
      const fallbackCont = html.match(/"continuation":"([^"]{40,})"/);
      const continuation = liveChatSection?.[1] || fallbackCont?.[1] || '';

      if (!continuation) {
        res.status(404).json({
          error:
            'Live chat tidak ditemukan pada video ini. Pastikan siaran sedang berlangsung (Live) dan fitur chat aktif.',
        });
        return;
      }

      const decodeEscaped = (val: string) =>
        val
          .replace(/\\u0026/g, '&')
          .replace(/\\"/g, '"')
          .replace(/&amp;/g, '&')
          .replace(/&quot;/g, '"');

      res.json({
        videoId,
        title: titleMatch?.[1] ? decodeEscaped(titleMatch[1]) : `YouTube Live (${videoId})`,
        channelName: authorMatch?.[1] ? decodeEscaped(authorMatch[1]) : 'Channel YouTube',
        continuation,
        apiKey: apiKeyMatch?.[1] || '',
        clientVersion: clientVersionMatch?.[1] || '2.20250101.00.00',
        isLive: true,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Terjadi kesalahan saat memproses URL YouTube.';
      res.status(500).json({ error: msg });
    }
  });

  app.post('/api/youtube/poll', async (req: Request, res: Response) => {
    try {
      const continuation = typeof req.body?.continuation === 'string' ? req.body.continuation : '';
      const apiKey = typeof req.body?.apiKey === 'string' ? req.body.apiKey : '';
      const clientVersion =
        typeof req.body?.clientVersion === 'string' && req.body.clientVersion
          ? req.body.clientVersion
          : '2.20250101.00.00';

      if (!continuation) {
        res.status(400).json({ error: 'Token continuation chat tidak valid.' });
        return;
      }

      const endpoint = apiKey
        ? `https://www.youtube.com/youtubei/v1/live_chat/get_live_chat?key=${encodeURIComponent(apiKey)}`
        : 'https://www.youtube.com/youtubei/v1/live_chat/get_live_chat';

      const ytRes = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': DESKTOP_UA,
          Origin: 'https://www.youtube.com',
          Referer: 'https://www.youtube.com/',
        },
        body: JSON.stringify({
          context: {
            client: {
              clientName: 'WEB',
              clientVersion,
            },
          },
          continuation,
        }),
      });

      if (!ytRes.ok) {
        res.status(502).json({ error: `YouTube chat poll gagal (HTTP ${ytRes.status}).` });
        return;
      }

      const data = (await ytRes.json()) as Record<string, unknown>;
      const liveChatCont = (data.continuationContents as Record<string, unknown> | undefined)
        ?.liveChatContinuation as Record<string, unknown> | undefined;

      const messages = parseActions(liveChatCont?.actions);

      let nextContinuation = '';
      let timeoutMs = 4500;
      const continuations = liveChatCont?.continuations;
      if (Array.isArray(continuations) && continuations.length > 0) {
        const first = continuations[0] as Record<string, unknown>;
        const inv = first.invalidationContinuationData as Record<string, unknown> | undefined;
        const timed = first.timedContinuationData as Record<string, unknown> | undefined;
        const reload = first.reloadContinuationData as Record<string, unknown> | undefined;
        const chosen = inv || timed || reload;
        if (chosen && typeof chosen.continuation === 'string') {
          nextContinuation = chosen.continuation;
        }
        if (chosen && typeof chosen.timeoutMs === 'number') {
          timeoutMs = Math.min(Math.max(chosen.timeoutMs, 2000), 10000);
        }
      }

      res.json({
        messages,
        nextContinuation,
        timeoutMs,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal mengambil pesan live chat.';
      res.status(500).json({ error: msg });
    }
  });

  app.post('/api/tiktok/resolve', async (req: Request, res: Response) => {
    try {
      const rawUser = typeof req.body?.username === 'string' ? req.body.username : '';
      const cleanUsername = rawUser
        .trim()
        .replace(/^https?:\/\/(www\.)?tiktok\.com\/@?/i, '')
        .replace(/\/live.*$/i, '')
        .replace(/^@/, '')
        .replace(/[^a-zA-Z0-9._]/g, '');

      if (!cleanUsername) {
        res.status(400).json({ error: 'Username TikTok tidak valid. Contoh: @username' });
        return;
      }

      const liveUrl = `https://www.tiktok.com/@${encodeURIComponent(cleanUsername)}/live`;
      const response = await fetch(liveUrl, {
        headers: {
          'User-Agent': DESKTOP_UA,
          'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
        },
      });

      if (!response.ok) {
        res.status(502).json({ error: `Gagal memeriksa room TikTok (HTTP ${response.status}).` });
        return;
      }

      const html = await response.text();
      const roomMatch =
        html.match(/"roomId":"(\d+)"/) ||
        html.match(/room_id=(\d+)/);
      const statusMatch = html.match(/"status":(\d+)/);
      const roomId = roomMatch?.[1] || '';
      const isLive = Boolean(roomId) && statusMatch?.[1] !== '4';

      res.json({
        username: cleanUsername,
        roomId,
        isLive,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menghubungi TikTok Live.';
      res.status(500).json({ error: msg });
    }
  });

  app.get('/api/tiktok/stream', async (req: Request, res: Response) => {
    const rawUser = typeof req.query.username === 'string' ? req.query.username : '';
    const cleanUsername = rawUser
      .trim()
      .replace(/^https?:\/\/(www\.)?tiktok\.com\/@?/i, '')
      .replace(/\/live.*$/i, '')
      .replace(/^@/, '')
      .replace(/[^a-zA-Z0-9._]/g, '');

    if (!cleanUsername) {
      res.status(400).json({ error: 'Username TikTok tidak valid.' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const sendEvent = (event: string, data: Record<string, unknown>) => {
      if (res.writableEnded) return;
      res.write(`data: ${JSON.stringify({ event, data })}\n\n`);
    };

    let closed = false;
    let connection: { disconnect: () => void } | null = null;
    const heartbeat = setInterval(() => {
      if (!closed && !res.writableEnded) {
        res.write(': ping\n\n');
      }
    }, 20000);

    const cleanup = () => {
      if (closed) return;
      closed = true;
      clearInterval(heartbeat);
      try {
        connection?.disconnect();
      } catch {
        // Ignore disconnect error
      }
    };

    req.on('close', cleanup);

    try {
      const { TikTokLiveConnection, WebcastEvent, ControlEvent } = await import(
        'tiktok-live-connector'
      );
      if (closed) return;

      const client = new TikTokLiveConnection(cleanUsername, {
        processInitialData: true,
        enableExtendedGiftInfo: false,
        fetchRoomInfoOnConnect: false,
      });
      connection = client;

      const extractAvatar = (user?: { avatarThumb?: { urlList?: string[] }; avatarMedium?: { urlList?: string[] } }) =>
        user?.avatarThumb?.urlList?.[0] || user?.avatarMedium?.urlList?.[0] || undefined;

      client.on(ControlEvent.CONNECTED, (state) => {
        sendEvent('connected', {
          username: cleanUsername,
          roomId: state?.roomId || '',
        });
      });

      client.on(ControlEvent.DISCONNECTED, (ev) => {
        sendEvent('disconnected', { reason: ev?.reason || 'Koneksi terputus' });
      });

      client.on(ControlEvent.ERROR, (err: unknown) => {
        if (client.isConnected) return;
        const msg =
          err instanceof Error
            ? err.message
            : typeof err === 'object' && err && 'info' in err
              ? String((err as { info?: unknown }).info || 'Gagal terhubung ke TikTok Live.')
              : 'Gagal terhubung ke TikTok Live.';
        sendEvent('error', { message: msg });
      });

      client.on(WebcastEvent.ROOM_USER, (ev) => {
        sendEvent('roomUser', { viewerCount: Number(ev.total || 0) });
      });

      client.on(WebcastEvent.LIKE, (ev) => {
        const totalNum = Number(ev.total || 0);
        sendEvent('like', {
          likeCount: Number(ev.count || 1),
          ...(totalNum > 0 ? { totalLikeCount: totalNum } : {}),
        });
      });

      client.on(WebcastEvent.FOLLOW, (ev) => {
        const userObj = ev.user as { nickname?: string; displayId?: string; uniqueId?: string } | undefined;
        const handle = userObj?.uniqueId || userObj?.displayId || '';
        sendEvent('follow', {
          nickname: userObj?.nickname || handle || 'Follower',
          uniqueId: handle,
          profilePictureUrl: extractAvatar(ev.user),
        });
      });

      client.on(WebcastEvent.SHARE, (ev) => {
        const userObj = ev.user as { nickname?: string; displayId?: string; uniqueId?: string } | undefined;
        const handle = userObj?.uniqueId || userObj?.displayId || '';
        sendEvent('share', {
          nickname: userObj?.nickname || handle || 'Penonton',
          uniqueId: handle,
          profilePictureUrl: extractAvatar(ev.user),
        });
      });

      client.on(WebcastEvent.MEMBER, (ev) => {
        const userObj = ev.user as { nickname?: string; displayId?: string; uniqueId?: string } | undefined;
        const handle = userObj?.uniqueId || userObj?.displayId || '';
        sendEvent('member', {
          nickname: userObj?.nickname || handle || 'Penonton',
          uniqueId: handle,
          profilePictureUrl: extractAvatar(ev.user),
        });
      });

      client.on(WebcastEvent.CHAT, (ev) => {
        if (!ev.content) return;
        const rawUser = ev.user as Record<string, any> | undefined;
        const rawId = ev.userIdentity as Record<string, any> | undefined;
        const followStatus = Number(rawUser?.followInfo?.followStatus ?? 0);
        const fansClubData = rawUser?.fansClub?.data as Record<string, any> | undefined;
        const teamLevel = Number(fansClubData?.level ?? rawId?.fansLevel ?? 0);
        const topGifterRank = Number(rawUser?.topGifterRank ?? 0);
        sendEvent('chat', {
          nickname: ev.user?.nickname || ev.user?.displayId || 'Penonton',
          uniqueId: ev.user?.displayId || '',
          comment: ev.content,
          isOwner: Boolean(ev.userIdentity?.isAnchor),
          isModerator: Boolean(ev.userIdentity?.isModeratorOfAnchor),
          isSubscriber: Boolean(ev.userIdentity?.isSubscriberOfAnchor),
          isFollower: Boolean(rawId?.isFollowerOfAnchor || followStatus >= 1),
          isFriend: Boolean(rawId?.isMutualFollowingWithAnchor || followStatus === 2),
          teamLevel: Number.isFinite(teamLevel) ? teamLevel : 0,
          isTopGifter: topGifterRank > 0 || Boolean(rawId?.isGiftTop),
          profilePictureUrl: extractAvatar(ev.user),
        });
      });

      client.on(WebcastEvent.GIFT, (ev) => {
        const giftName = ev.gift?.name || `Gift #${ev.giftId || ''}`;
        const giftType = Number(ev.gift?.type || 0);
        const repeatEnd = Boolean(ev.repeatEnd);
        sendEvent('gift', {
          msgId: ev.common?.msgId || '',
          giftId: String(ev.giftId || ''),
          groupId: String(ev.groupId || ''),
          giftName,
          repeatCount: Number(ev.repeatCount || 1),
          diamondCount: Number(ev.gift?.diamondCount || 0),
          giftType: giftType === 1 ? 1 : 0,
          repeatEnd,
          nickname: ev.user?.nickname || ev.user?.displayId || 'Supporter',
          uniqueId: ev.user?.displayId || '',
          profilePictureUrl: extractAvatar(ev.user),
        });
      });

      await client.connect();
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : String(err || 'Gagal terhubung ke room TikTok.');
      const friendly =
        /offline|not found|LIVE has ended/i.test(rawMsg)
          ? `Akun @${cleanUsername} sedang tidak Live saat ini.`
          : /Sign|rate|Euler|429/i.test(rawMsg)
            ? `TikTok membatasi koneksi langsung (${rawMsg}). Coba lagi beberapa saat atau gunakan mode WebSocket IndoFinity.`
            : rawMsg;
      sendEvent('error', { message: friendly });
      cleanup();
      if (!res.writableEnded) res.end();
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(process.cwd(), 'dist');

  if (isProd && fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer();
