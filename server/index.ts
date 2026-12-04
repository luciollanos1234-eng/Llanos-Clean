import { createApp } from './app';
import { loadConfig } from './config';
import { Store } from './db';
import { CatalogStore } from './catalog';

const config = loadConfig();
const store = await Store.open(config.dataFile);
const catalog = await CatalogStore.open(config.productsFile);
const app = createApp(config, store, catalog);

app.listen(config.port, () => {
  console.log(`API lista en http://localhost:${config.port}  (datos: ${config.dataFile})`);
});
