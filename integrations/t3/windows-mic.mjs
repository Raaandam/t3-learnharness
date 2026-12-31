import koffi from "koffi";

const winmm = koffi.load("winmm.dll");
const open = winmm.func("uint32_t waveInOpen(void *, uint32_t, void *, uintptr_t, uintptr_t, uint32_t)");
const start = winmm.func("uint32_t waveInStart(void *)");
const reset = winmm.func("uint32_t waveInReset(void *)");
const close = winmm.func("uint32_t waveInClose(void *)");
const prepare = winmm.func("uint32_t waveInPrepareHeader(void *, void *, uint32_t)");
const enqueue = winmm.func("uint32_t waveInAddBuffer(void *, void *, uint32_t)");
const release = winmm.func("uint32_t waveInUnprepareHeader(void *, void *, uint32_t)");

function consent() {
  const ask = koffi.load("user32.dll").func("int MessageBoxW(void *, str16, str16, uint32_t)");
  const message = "Allow LearnHarness to use your microphone when you press Dictate in a T3 lesson card?\n\n" +
    "Your selected dictation engine receives the audio. A cloud engine sends audio to its provider. " +
    "LearnHarness remembers this choice on this PC. You can revoke it in Dictation settings.";
  return ask(null, message, "LearnHarness microphone access", 0x10000 | 0x100 | 0x20 | 4) === 6;
}

function check(code) {
  if (code) throw new Error("Windows microphone error " + code);
}

// WAVEFORMATEX for 16 kHz, mono, signed 16-bit PCM.
const format = Buffer.from([1,0, 1,0, 128,62,0,0, 0,125,0,0, 2,0, 16,0, 0,0]);
const handle = Buffer.alloc(8);
const buffers = [];
let device, timer, index = 0;

function record() {
  if (koffi.sizeof("void *") !== 8) throw new Error("Use 64-bit Node for Windows dictation.");
  check(open(handle, 0xffffffff, format, 0, 0, 0));
  device = handle.readBigUInt64LE();
  // Keep each WAVEHDR and its 40 ms audio buffer alive until the driver returns it.
  for (let i = 0; i < 12; i++) {
    const data = Buffer.alloc(1280);
    const header = Buffer.alloc(48);
    header.writeBigUInt64LE(koffi.address(data));
    header.writeUInt32LE(data.length, 8);
    check(prepare(device, header, header.length));
    buffers.push({ header, data });
    check(enqueue(device, header, header.length));
  }
  check(start(device));
  process.send("ready");
  timer = setInterval(() => drain(false), 15);
}

function drain(final) {
  for (let count = 0; count < buffers.length; count++) {
    const { header, data } = buffers[index];
    if (!(header.readUInt32LE(24) & 1)) break; // WHDR_DONE
    const size = header.readUInt32LE(12);
    if (size) process.send(Buffer.from(data.subarray(0, size)));
    if (!final) check(enqueue(device, header, header.length));
    index = (index + 1) % buffers.length;
  }
}

function stop() {
  clearInterval(timer);
  check(reset(device));
  drain(true);
  for (const { header } of buffers) check(release(device, header, header.length));
  check(close(device));
  process.send("done", () => process.exit(0));
}

process.on("disconnect", () => process.exit(1));
process.once("message", command => {
  if (command === "ask" && !consent()) return process.send("denied", () => process.exit(0));
  if (command !== "ask" && command !== "start") return process.exit(1);
  if (command === "ask") process.send("allowed");
  record();
  process.once("message", command => { if (command === "stop") stop(); });
  setTimeout(stop, 600_000).unref();
});
