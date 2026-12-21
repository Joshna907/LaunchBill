import { createApp } from './api.js';

const port = Number(process.env.PORT ?? 3001);
const host = process.env.HOST ?? '127.0.0.1';
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT must be 1–65535');
const app = createApp();
app.listen({port, host}).catch(error => { app.log.error(error); process.exitCode = 1; });
