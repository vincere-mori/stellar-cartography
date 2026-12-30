self.onmessage = async ({ data: url }) => {
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(response.statusText);
    const image = await createImageBitmap(await response.blob(), {
      imageOrientation: "flipY",
      colorSpaceConversion: "none",
    });
    const { width, height } = image;
    const canvas = new OffscreenCanvas(width, height);
    const context = canvas.getContext("2d", { willReadFrequently: true });
    context.drawImage(image, 0, 0);
    image.close();
    const { data } = context.getImageData(0, 0, width, height);
    self.postMessage({ width, height, pixels: data.buffer }, [data.buffer]);
  } catch {
    self.postMessage(null);
  }
};
