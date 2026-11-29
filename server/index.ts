import { createApp } from './app';
import { loadConfig } from './config';
import { Store } from './db';

const config = loadConfig();
const store = await Store.open(config.dataFile);
const app = createApp(config, store);

app.listen(config.port, () => {
  console.log(`API lista en http://localhost:${config.port}  (datos: ${config.dataFile})`);
});
