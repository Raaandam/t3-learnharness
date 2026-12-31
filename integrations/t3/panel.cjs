const { app, BrowserWindow, dialog, shell } = require("electron");

const origin = process.argv[2];
if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(origin) || !process.send) app.exit(1);
const windows = new Map();
app.setName("LearnHarness");
app.on("window-all-closed", () => app.quit());
process.on("disconnect", () => app.quit());

function createWindow(key) {
  const win = new BrowserWindow({
    title: "LearnHarness", width: 1100, height: 820, minWidth: 420, minHeight: 360,
    show: false, autoHideMenuBar: true, backgroundColor: "#1c1c1c",
    webPreferences: { partition: "lesson", sandbox: true, contextIsolation: true, nodeIntegration: false },
  });
  windows.set(key, win);
  win.on("closed", () => windows.delete(key));
  const web = win.webContents;
  web.setUserAgent(web.getUserAgent() + " LearnHarnessWindow/1");
  web.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url)) {
      void dialog.showMessageBox(win, { message: "Open this link in your browser?", detail: url,
        buttons: ["Cancel", "Open"], defaultId: 0, cancelId: 0 }).then(({ response }) => {
          if (response === 1) void shell.openExternal(url);
        });
    }
    return { action: "deny" };
  });
  web.on("will-navigate", event => event.preventDefault());
  web.on("will-frame-navigate", event => {
    if (event.isMainFrame || (event.frame?.parent === web.mainFrame && new URL(event.url).origin !== origin)) event.preventDefault();
  });
  web.session.setPermissionCheckHandler((_web, permission, requestingOrigin) =>
    permission === "clipboard-sanitized-write" && requestingOrigin === origin);
  web.session.setPermissionRequestHandler((_web, permission, callback, details) =>
    callback(permission === "clipboard-sanitized-write" && new URL(details.requestingUrl).origin === origin));
  return win;
}

process.on("message", async ({ id, key, link }) => {
  let win;
  try {
    if (!link.startsWith(origin + "/panel#")) throw new Error("Invalid lesson link");
    await app.whenReady();
    win = windows.get(key);
    if (!win) {
      win = createWindow(key);
      await win.loadURL(link);
    }
    if (win.isMinimized()) win.restore();
    win.show();
    win.focus();
    process.send({ id, opened: true });
  } catch {
    if (win && !win.isDestroyed()) win.destroy();
    if (process.connected) process.send({ id, opened: false });
  }
});
