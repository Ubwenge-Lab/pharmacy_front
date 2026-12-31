import { mergeMessages, chatSocketOrigin, currentUserId } from '@/lib/chat';
import Cookies from 'js-cookie';

const m = (id: string, at: string, content = id) => ({ id, content, senderId: 's', createdAt: at });

describe('chat helpers', () => {
  it('merges by id, keeps oldest first and does not duplicate a message that arrives twice', () => {
    const history = [m('a', '2026-12-14T10:00:00Z'), m('b', '2026-12-14T10:05:00Z')];
    const live = [m('b', '2026-12-14T10:05:00Z'), m('c', '2026-12-14T10:06:00Z')];
    expect(mergeMessages(history, live).map((x) => x.id)).toEqual(['a', 'b', 'c']);
  });

  it('puts a late-arriving older message back in order', () => {
    const out = mergeMessages([m('b', '2026-12-14T10:05:00Z')], [m('a', '2026-12-14T10:00:00Z')]);
    expect(out.map((x) => x.id)).toEqual(['a', 'b']);
  });

  it('derives the socket origin from the API url', () => {
    const prev = process.env.NEXT_PUBLIC_API_URL;
    process.env.NEXT_PUBLIC_API_URL = 'https://api.example.com/api';
    expect(chatSocketOrigin()).toBe('https://api.example.com');
    process.env.NEXT_PUBLIC_API_URL = prev;
  });

  it('reads the user id from the access token and tolerates a missing or bad one', () => {
    Cookies.remove('accessToken');
    expect(currentUserId()).toBeNull();
    Cookies.set('accessToken', 'not-a-jwt');
    expect(currentUserId()).toBeNull();
    Cookies.set('accessToken', `x.${Buffer.from(JSON.stringify({ sub: 'u-1' })).toString('base64url')}.y`);
    expect(currentUserId()).toBe('u-1');
    Cookies.remove('accessToken');
  });
});
