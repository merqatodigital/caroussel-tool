import { prepareInk, printInk, type InkRequest } from "./ink";

let separation: ReturnType<typeof prepareInk> | undefined;
self.onmessage = ({ data }: MessageEvent<InkRequest>) => {
  if (data.original) separation = prepareInk(data.original);
  if (!separation) throw new Error("No source image");
  const pixels = printInk(separation, data.style, data.weight, data.taper);
  self.postMessage({ id: data.id, pixels }, { transfer: [pixels.buffer] });
};
