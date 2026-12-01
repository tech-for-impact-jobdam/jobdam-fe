export const MAX_AUDIO_BYTES = 10 * 1024 * 1024;
export const AUDIO_MIME_TYPES = [
  "audio/webm;codecs=opus",
  "audio/mp4",
  "audio/webm",
  "audio/ogg;codecs=opus",
];
export type CaptureState = "idle" | "requesting" | "recording";
export function createVoiceCapture(
  callbacks: {
    state: (state: CaptureState) => void;
    error: (message: string) => void;
    complete: (audio: Blob) => void;
  },
  dependencies: {
    getMedia: () => Promise<MediaStream>;
    Recorder: typeof MediaRecorder;
  },
) {
  let recorder: MediaRecorder | null = null,
    stream: MediaStream | null = null,
    timer: ReturnType<typeof setTimeout> | undefined,
    generation = 0;
  const release = () => {
    clearTimeout(timer);
    stream?.getTracks().forEach((t) => t.stop());
    stream = null;
  };
  const cancel = () => {
    generation++;
    if (recorder && recorder.state !== "inactive") recorder.stop();
    recorder = null;
    release();
    callbacks.state("idle");
  };
  return {
    cancel,
    stop() {
      if (recorder?.state === "recording") recorder.stop();
    },
    async start() {
      cancel();
      const current = generation;
      callbacks.state("requesting");
      try {
        const media = await dependencies.getMedia();
        if (current !== generation) {
          media.getTracks().forEach((t) => t.stop());
          return;
        }
        stream = media;
        const mimeType = AUDIO_MIME_TYPES.find((t) =>
          dependencies.Recorder.isTypeSupported(t),
        );
        if (!mimeType) throw Error("UNSUPPORTED");
        recorder = new dependencies.Recorder(media, {
          mimeType,
          audioBitsPerSecond: 64000,
        });
        const chunks: Blob[] = [];
        let size = 0;
        recorder.ondataavailable = (e) => {
          if (current !== generation || !e.data.size) return;
          size += e.data.size;
          if (size > MAX_AUDIO_BYTES) {
            cancel();
            callbacks.error("녹음이 너무 길어요. 짧게 나누어 말씀해 주세요.");
            return;
          }
          chunks.push(e.data);
        };
        recorder.onerror = () => {
          if (current !== generation) return;
          cancel();
          callbacks.error("녹음 중 문제가 생겼어요. 다시 시도해 주세요.");
        };
        recorder.onstop = () => {
          if (current !== generation) return;
          release();
          recorder = null;
          callbacks.state("idle");
          const blob = new Blob(chunks, { type: mimeType });
          if (blob.size) callbacks.complete(blob);
          else callbacks.error("녹음된 소리가 없어요. 다시 말씀해 주세요.");
        };
        recorder.start(1000);
        callbacks.state("recording");
        timer = setTimeout(() => {
          if (recorder?.state === "recording") recorder.stop();
        }, 180000);
      } catch (error) {
        if (current !== generation) return;
        release();
        recorder = null;
        callbacks.state("idle");
        callbacks.error(
          error instanceof Error && error.name === "NotAllowedError"
            ? "마이크 사용을 허용해 주세요. 직접 쓰기로도 답할 수 있어요."
            : "마이크를 사용할 수 없어요. 다른 브라우저나 직접 쓰기를 이용해 주세요.",
        );
      }
    },
  };
}
