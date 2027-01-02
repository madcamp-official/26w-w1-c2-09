import express from 'express';
import { fileURLToPath } from 'node:url';
import { createApi } from './api.js';

const app = await createApi();
const dist = fileURLToPath(new URL('../../dist', import.meta.url));
app.use(express.static(dist));
app.get('/', (_req, res) => res.sendFile('index.html', { root: dist }));

const host = process.env.HOST || (process.env.RAILWAY_ENVIRONMENT_ID ? '0.0.0.0' : '127.0.0.1');
const port = Number(process.env.PORT || 3000);
app.listen(port, host, () => console.log(`모찌나가요 · http://${host}:${port}`));
