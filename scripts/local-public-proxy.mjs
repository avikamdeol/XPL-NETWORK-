#!/usr/bin/env node
/**
 * Security-hardened local loopback proxy for exposing XPL Network RPC + REST
 * through a Cloudflare Tunnel (cloudflared) to https://xpl.xploreon.space.
 *
 * - Listens strictly on 127.0.0.1:8787 (never 0.0.0.0)
 * - Routes /rpc/* -> http://127.0.0.1:26657/* (blocks admin/debug paths)
 * - Routes /api/* -> http://127.0.0.1:1317/*
 * - Strict CORS allowlist (no wildcard '*')
 * - 1 MB request body limit
 */
import http from 'node:http';

const HOST = process.env.HOST || '127.0.0.1';
const PORT = Number(process.env.PORT || 8787);
const RPC_TARGET = process.env.RPC_TARGET || 'http://127.0.0.1:26657';
const API_TARGET = process.env.API_TARGET || 'http://127.0.0.1:1317';
const MAX_BODY_BYTES = 1024 * 1024; // 1 MB

const ALLOWED_ORIGINS = new Set([
  'https://xpl.xploreon.space',
  'http://127.0.0.1:5173',
  'http://localhost:5173',
  ...(process.env.EXTRA_ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
]);

const BLOCKED_RPC_PREFIXES = [
  '/unsafe',
  '/dial_seeds',
  '/dial_peers',
  '/debug',
  '/dump_consensus_state',
];

function applyCors(req, res) {
  const origin = req.headers.origin;
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept');
  res.setHeader('Access-Control-Max-Age', '600');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
}

function sendJson(res, status, payload) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(payload));
}

function proxyRequest(req, res, targetBase, strippedPath) {
  const url = new URL(strippedPath, targetBase);
  const chunks = [];
  let bytes = 0;
  let aborted = false;

  req.on('data', (chunk) => {
    bytes += chunk.length;
    if (bytes > MAX_BODY_BYTES) {
      aborted = true;
      sendJson(res, 413, { error: 'request body too large' });
      req.destroy();
      return;
    }
    chunks.push(chunk);
  });

  req.on('end', () => {
    if (aborted) return;
    const body = Buffer.concat(chunks);
    const headers = {
      accept: req.headers.accept || 'application/json',
    };
    if (req.headers['content-type']) {
      headers['content-type'] = req.headers['content-type'];
    }
    if (body.length > 0) {
      headers['content-length'] = String(body.length);
    }

    const upstreamReq = http.request(
      url,
      { method: req.method, headers, timeout: 15_000 },
      (upstreamRes) => {
        res.statusCode = upstreamRes.statusCode || 502;
        const ct = upstreamRes.headers['content-type'];
        if (ct) res.setHeader('Content-Type', ct);
        upstreamRes.pipe(res);
      }
    );

    upstreamReq.on('timeout', () => {
      upstreamReq.destroy();
      if (!res.headersSent) sendJson(res, 504, { error: 'upstream timeout' });
    });

    upstreamReq.on('error', () => {
      if (!res.headersSent) sendJson(res, 502, { error: 'upstream unavailable' });
    });

    if (body.length > 0) upstreamReq.write(body);
    upstreamReq.end();
  });
}

const server = http.createServer((req, res) => {
  applyCors(req, res);

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method !== 'GET' && req.method !== 'POST') {
    sendJson(res, 405, { error: 'method not allowed' });
    return;
  }

  const rawUrl = req.url || '/';
  const pathname = rawUrl.split('?')[0];

  if (pathname === '/health') {
    sendJson(res, 200, { ok: true, service: 'xpl-local-public-proxy' });
    return;
  }

  if (pathname === '/rpc' || pathname.startsWith('/rpc/')) {
    const stripped = rawUrl.slice('/rpc'.length) || '/';
    const strippedPath = stripped.split('?')[0];
    if (BLOCKED_RPC_PREFIXES.some((p) => strippedPath.startsWith(p))) {
      sendJson(res, 403, { error: 'endpoint blocked on public proxy' });
      return;
    }
    proxyRequest(req, res, RPC_TARGET, stripped);
    return;
  }

  if (pathname === '/api' || pathname.startsWith('/api/')) {
    const stripped = rawUrl.slice('/api'.length) || '/';
    proxyRequest(req, res, API_TARGET, stripped);
    return;
  }

  sendJson(res, 404, { error: 'use /rpc or /api' });
});

server.listen(PORT, HOST, () => {
  console.log(`XPL local public proxy listening on http://${HOST}:${PORT} (/rpc, /api)`);
});
