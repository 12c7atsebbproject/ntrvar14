const base = Netlify.env.get("D3F") ? Netlify.env.get("D3F").replace(/\/+$/, "") : "";

const skips = new Set();
["host","connection","keep-alive","proxy-authenticate","proxy-authorization","te","trailer","transfer-encoding","upgrade","forwarded","x-forwarded-host","x-forwarded-proto","x-forwarded-port"].forEach(item => skips.add(item));

export default async function relay(req) {
  if (!base) return new Response("Configuration error", {status: 500});

  try {
    const url = new URL(req.url);
    const target = base + url.pathname + url.search;

    const headers = new Headers();
    let ip = null;

    for (const [key, value] of req.headers) {
      const lk = key.toLowerCase();
      if (skips.has(lk) || lk.startsWith("x-nf-") || lk.startsWith("x-netlify-")) continue;
      if (lk === "x-real-ip") ip = value;
      else if (lk === "x-forwarded-for" && !ip) ip = value;
      else headers.set(key, value);
    }
    if (ip) headers.set("x-forwarded-for", ip);

    const opts = { method: req.method, headers: headers, redirect: "manual" };
    if (req.method !== "GET" && req.method !== "HEAD") opts.body = req.body;

    const upstream = await fetch(target, opts);

    const out = new Headers();
    for (const [k,v] of upstream.headers) {
      if (k.toLowerCase() !== "transfer-encoding") out.set(k, v);
    }

    return new Response(upstream.body, {status: upstream.status, headers: out});
  } catch (e) {
    return new Response("Gateway error", {status: 502});
  }
}