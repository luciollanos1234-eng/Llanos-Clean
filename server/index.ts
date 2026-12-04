import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { Store } from './db.js';
import { CatalogStore } from './catalog.js';

const config = loadConfig();
const store = await Store.open(config.dataFile);
const catalog = await CatalogStore.open(config.productsFile);
const app = createApp(config, store, catalog);

app.listen(config.port, () => {
  console.log(`API lista en http://localhost:${config.port}  (datos: ${config.dataFile})`);
});
