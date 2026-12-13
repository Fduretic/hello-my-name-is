import { createServer } from 'node:http';
import { once } from 'node:events';
import { stickerApi } from './stickers.mjs';

// Each ng serve process owns an ephemeral loopback API, even when its preview port changes.
const api = createServer(stickerApi('.cache/visitor-wall'));
api.listen(0, '127.0.0.1');
await once(api, 'listening');
api.unref();

export default { '/api/stickers': { target: 'http://127.0.0.1:' + api.address().port } };
