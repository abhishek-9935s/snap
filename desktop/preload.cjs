const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('snapCatalogDesktop', {
  platform: process.platform,
});
