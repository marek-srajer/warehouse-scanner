// BarcodeDetector is not in the DOM typings yet
interface DetectedBarcode { rawValue: string; format: string }
declare class BarcodeDetector {
  constructor(opts?: { formats?: string[] });
  static getSupportedFormats(): Promise<string[]>;
  detect(src: CanvasImageSource): Promise<DetectedBarcode[]>;
}
