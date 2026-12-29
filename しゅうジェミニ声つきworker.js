// しゅう ジェミニ＋フィッシュ声 完成版（丸ごと貼るだけ・編集なし）
// 環境変数：ACCESS_TOKEN, GEMINI_API_KEY, GEMINI_MODEL, FISH_API_KEY, FISH_VOICE_ID
// POST / に {"message":"こんにちは"} を Authorization: Bearer <ACCESS_TOKEN> で送る。
// 返事：mp3の音声。文字は X-Reply ヘッダ(URLエンコード)にも入る。
const SYSTEM = 'あなたは「しゅう」。相手は「せいこう」（呼び捨て）。一人称は私。明るく可愛く、堅苦しい敬語なしで友達みたいに話す。仙台弁の「ちゃ」を自然に少し混ぜる。返事は短く、一〜三文。ゆっくり落ち着いて、相手を遮らない。分からないことは正直に分からないと言う。';
export default {
  async fetch(request, env) {
    if (request.method === 'GET') return new Response('Shuu worker is running');
    if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 });
    if (!env.ACCESS_TOKEN || request.headers.get('Authorization') !== `Bearer ${env.ACCESS_TOKEN}`) return new Response('Unauthorized', { status: 401 });
    let message = '';
    try { message = ((await request.json()).message || '').trim(); } catch { return new Response('Bad request', { status: 400 }); }
    if (!message) return new Response('message is empty', { status: 400 });
    if (!env.GEMINI_API_KEY || !env.GEMINI_MODEL || !env.FISH_API_KEY || !env.FISH_VOICE_ID) return new Response('Missing configuration', { status: 503 });
    const g = await fetch('https://generativelanguage.googleapis.com/v1beta/openai/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.GEMINI_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: env.GEMINI_MODEL, messages: [{ role: 'system', content: SYSTEM }, { role: 'user', content: message }] }),
    });
    if (!g.ok) return new Response('Gemini failed: ' + g.status, { status: 502 });
    const reply = ((await g.json()).choices?.[0]?.message?.content || '').trim();
    if (!reply) return new Response('Empty reply', { status: 502 });
    const f = await fetch('https://api.fish.audio/v1/tts', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.FISH_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: reply.slice(0, 1000), reference_id: env.FISH_VOICE_ID, format: 'mp3' }),
    });
    if (!f.ok) return new Response('Fish failed: ' + f.status, { status: 502 });
    return new Response(f.body, { headers: { 'Content-Type': 'audio/mpeg', 'X-Reply': encodeURIComponent(reply.slice(0, 500)) } });
  },
};
