// Opens the HTML file named by the last argument, so a test can use Electron as the browser.
const { app, BrowserWindow } = require("electron");

app.whenReady().then(() => {
  const window = new BrowserWindow({ width: 1440, height: 1000 });
  // The computer's own pointer may rest on the page. Only the test's pointer counts.
  window.setIgnoreMouseEvents(true);
  return window.loadFile(process.argv.at(-1));
});
