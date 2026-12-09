// Encode a directory of frames (png/jpg, sorted by name) into a silent H.264 mp4.
// usage: swift tools/cg-mp4.swift out.mp4 fps framesDir
import AVFoundation
import CoreGraphics
import Foundation
import ImageIO

let args = CommandLine.arguments
guard args.count == 4, let fps = Int32(args[2]), fps > 0 else {
  fputs("usage: cg-mp4.swift out.mp4 fps framesDir\n", stderr)
  exit(1)
}
let out = URL(fileURLWithPath: args[1])
let dir = URL(fileURLWithPath: args[3], isDirectory: true)
let files = (try FileManager.default.contentsOfDirectory(at: dir, includingPropertiesForKeys: nil))
  .filter { ["png", "jpg", "jpeg"].contains($0.pathExtension.lowercased()) }
  .sorted { $0.lastPathComponent < $1.lastPathComponent }
guard !files.isEmpty, let first = cgImage(files[0]) else { fputs("no frames\n", stderr); exit(1) }
let w = first.width
let h = first.height
if FileManager.default.fileExists(atPath: out.path) { try FileManager.default.removeItem(at: out) }

let writer = try AVAssetWriter(outputURL: out, fileType: .mp4)
let input = AVAssetWriterInput(mediaType: .video, outputSettings: [
  AVVideoCodecKey: AVVideoCodecType.h264,
  AVVideoWidthKey: w,
  AVVideoHeightKey: h,
  AVVideoCompressionPropertiesKey: [
    AVVideoAverageBitRateKey: 5_000_000,
    AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel,
    AVVideoMaxKeyFrameIntervalKey: fps,
  ],
])
input.expectsMediaDataInRealTime = false
let adaptor = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: input, sourcePixelBufferAttributes: [
  kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA,
  kCVPixelBufferWidthKey as String: w,
  kCVPixelBufferHeightKey as String: h,
])
writer.add(input)
guard writer.startWriting() else {
  fputs("startWriting: \(writer.error?.localizedDescription ?? "?")\n", stderr)
  exit(1)
}
writer.startSession(atSourceTime: .zero)

let done = DispatchSemaphore(value: 0)
let queue = DispatchQueue(label: "cg-frames")
var index = 0
input.requestMediaDataWhenReady(on: queue) {
  while input.isReadyForMoreMediaData {
    if index >= files.count {
      input.markAsFinished()
      writer.finishWriting { done.signal() }
      return
    }
    let i = index
    index += 1
    guard let img = cgImage(files[i]), let buf = pixelBuffer(img, w, h) else { continue }
    if !adaptor.append(buf, withPresentationTime: CMTime(value: Int64(i), timescale: fps)) {
      fputs("append failed at \(i): \(writer.error?.localizedDescription ?? "?")\n", stderr)
      done.signal()
      return
    }
  }
}
done.wait()
if writer.status != .completed {
  fputs("finish: \(writer.error?.localizedDescription ?? String(writer.status.rawValue))\n", stderr)
  exit(1)
}
fputs("\(out.path) \(w)x\(h) \(files.count) frames @ \(fps)fps\n", stderr)

func cgImage(_ url: URL) -> CGImage? {
  guard let src = CGImageSourceCreateWithURL(url as CFURL, nil) else { return nil }
  return CGImageSourceCreateImageAtIndex(src, 0, nil)
}

func pixelBuffer(_ image: CGImage, _ w: Int, _ h: Int) -> CVPixelBuffer? {
  var pb: CVPixelBuffer?
  CVPixelBufferCreate(kCFAllocatorDefault, w, h, kCVPixelFormatType_32BGRA, [
    kCVPixelBufferCGImageCompatibilityKey: true,
    kCVPixelBufferCGBitmapContextCompatibilityKey: true,
  ] as CFDictionary, &pb)
  guard let pb else { return nil }
  CVPixelBufferLockBaseAddress(pb, [])
  defer { CVPixelBufferUnlockBaseAddress(pb, []) }
  guard let ctx = CGContext(
    data: CVPixelBufferGetBaseAddress(pb), width: w, height: h,
    bitsPerComponent: 8, bytesPerRow: CVPixelBufferGetBytesPerRow(pb),
    space: CGColorSpaceCreateDeviceRGB(),
    bitmapInfo: CGBitmapInfo.byteOrder32Little.rawValue | CGImageAlphaInfo.premultipliedFirst.rawValue
  ) else { return nil }
  ctx.interpolationQuality = .high
  ctx.draw(image, in: CGRect(x: 0, y: 0, width: w, height: h))
  return pb
}
