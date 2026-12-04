import type { AuthorRole, TikTokEventType, TikTokMessage } from '../types/chat';
import { getAuthorAccentColor } from './presets';

interface SampleTikTokEntry {
  author: string;
  role: AuthorRole;
  type: TikTokEventType;
  text: string;
  giftName?: string;
  giftCount?: number;
  diamondValue?: number;
  isFollower?: boolean;
  isFriend?: boolean;
  teamLevel?: number;
  isTopGifter?: boolean;
}

const TIKTOK_SAMPLE_POOL: SampleTikTokEntry[] = [
  {
    author: 'Normal User',
    role: 'viewer',
    type: 'chat',
    text: 'Ini komentar saya.',
    isFollower: true,
  },
  {
    author: 'Jerry26',
    role: 'viewer',
    type: 'join',
    text: 'joined',
  },
  {
    author: 'dinda.azzahra',
    role: 'viewer',
    type: 'chat',
    text: 'Baru lewat FYP langsung mampir, mainnya rapi banget!',
    isFollower: true,
    teamLevel: 3,
  },
  {
    author: 'bang_alif99',
    role: 'viewer',
    type: 'gift',
    giftName: 'Mawar',
    giftCount: 5,
    diamondValue: 5,
    text: 'Mengirim Mawar ×5',
    isTopGifter: true,
  },
  {
    author: 'mod.syifa',
    role: 'moderator',
    type: 'chat',
    text: 'Bantu tap-tap layarnya guys biar makin ramai live-nya!',
    isFollower: true,
    isFriend: true,
    teamLevel: 12,
  },
  {
    author: '@nadia_pratiwi',
    role: 'viewer',
    type: 'follow',
    text: 'Baru saja mengikuti host!',
  },
  {
    author: 'reyhan_mlbb',
    role: 'subscriber',
    type: 'chat',
    text: 'Mabar abis match ini dong bang, ID sudah dikirim.',
    isFollower: true,
    teamLevel: 8,
    isTopGifter: true,
  },
  {
    author: 'bintang.live',
    role: 'viewer',
    type: 'share',
    text: 'Membagikan siaran live ini!',
  },
  {
    author: 'sultan_kecil',
    role: 'viewer',
    type: 'gift',
    giftName: 'Topi Koboi',
    giftCount: 1,
    diamondValue: 99,
    text: 'Mengirim Topi Koboi ×1',
    isTopGifter: true,
  },
  {
    author: 'kevin.wijaya',
    role: 'viewer',
    type: 'chat',
    text: 'Suara mic-nya jernih banget bang, pakai setting apa?',
    isFriend: true,
    isFollower: true,
  },
  {
    author: 'fajar_id',
    role: 'viewer',
    type: 'gift',
    giftName: 'Corgi',
    giftCount: 1,
    diamondValue: 299,
    text: 'Mengirim Corgi ×1',
    isTopGifter: true,
  },
  {
    author: 'putra.gaming',
    role: 'viewer',
    type: 'join',
    text: 'joined',
  },
  {
    author: 'salsa_fyp',
    role: 'viewer',
    type: 'join',
    text: 'joined',
  },
  {
    author: 'arief_stream',
    role: 'viewer',
    type: 'join',
    text: 'joined',
  },
];

const SAMPLE_JOIN_AUTHORS = [
  'Jerry26',
  'dinda.live',
  'bang_alif99',
  'reyhan_mlbb',
  'nadia.fyp',
  'putra.gaming',
];
let joinCursor = 0;

export function nextSampleJoinAuthor(): string {
  const author = SAMPLE_JOIN_AUTHORS[joinCursor % SAMPLE_JOIN_AUTHORS.length];
  joinCursor += 1;
  return author;
}

let cursor = 0;

function nowTimeString(): string {
  return new Date().toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export function createNextTikTokSimulatedMessage(): TikTokMessage {
  const entry = TIKTOK_SAMPLE_POOL[cursor % TIKTOK_SAMPLE_POOL.length];
  cursor += 1;

  return {
    id: `tt-sim-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    author: entry.author,
    role: entry.role,
    type: entry.type,
    text: entry.text,
    giftName: entry.giftName,
    giftCount: entry.giftCount,
    diamondValue: entry.diamondValue,
    authorColor: getAuthorAccentColor(entry.author),
    isFollower: entry.isFollower,
    isFriend: entry.isFriend,
    teamLevel: entry.teamLevel,
    isTopGifter: entry.isTopGifter,
    timestamp: nowTimeString(),
    createdAt: Date.now(),
  };
}

export function createCustomTikTokMessage(params: {
  author: string;
  text: string;
  role: AuthorRole;
  type: TikTokEventType;
  giftName?: string;
  giftCount?: number;
  diamondValue?: number;
  isFollower?: boolean;
  isFriend?: boolean;
  teamLevel?: number;
  isTopGifter?: boolean;
}): TikTokMessage {
  const count = params.giftCount || 1;
  const cleanAuthor = params.author.trim() || 'Penonton';
  const displayAuthor =
    params.type === 'follow' && !cleanAuthor.startsWith('@') ? `@${cleanAuthor}` : cleanAuthor;
  return {
    id: `tt-custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    author: displayAuthor,
    role: params.role,
    type: params.type,
    text:
      params.type === 'gift'
        ? params.text.trim() || `Mengirim ${params.giftName || 'Mawar'} ×${count}`
        : params.type === 'follow'
          ? params.text.trim() || 'Baru saja mengikuti host!'
          : params.type === 'share'
            ? params.text.trim() || 'Membagikan siaran live ini!'
            : params.type === 'join'
              ? params.text.trim() || 'joined'
              : params.text.trim(),
    giftName: params.type === 'gift' ? params.giftName || 'Mawar' : undefined,
    giftCount: params.type === 'gift' ? count : undefined,
    diamondValue: params.type === 'gift' ? params.diamondValue || count : undefined,
    authorColor: getAuthorAccentColor(params.author.trim() || 'Penonton'),
    isFollower: params.isFollower ?? true,
    isFriend: params.isFriend,
    teamLevel: params.teamLevel,
    isTopGifter: params.isTopGifter,
    timestamp: nowTimeString(),
    createdAt: Date.now(),
  };
}
