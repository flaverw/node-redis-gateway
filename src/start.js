/**
 * Entry point: start the gateway. Uses Redis when REDIS_URL is set, else an
 * in-memory store (fine for local testing).
 * Run: node src/start.js
 */
import { createGateway } from './server.js';
import { createRedisStore } from './redisStore.js';

const store = process.env.REDIS_URL ? await createRedisStore() : undefined;
const { app } = createGateway(store ? { store } : {});
const port = Number(process.env.PORT || 3000);
app.listen(port, () => console.log(`gateway listening on :${port}`));
