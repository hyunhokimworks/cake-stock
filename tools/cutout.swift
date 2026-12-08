// 사용: cutout <입력> <출력.png> [x0 y0 x1 y1]  — 상자 안에서 가운데에 가장 가까운 물체만 남기고 배경을 투명하게
import Foundation
import Vision
import CoreImage
import AppKit

let a = CommandLine.arguments
let inURL = URL(fileURLWithPath: a[1]); let outURL = URL(fileURLWithPath: a[2])
var ci = CIImage(contentsOf: inURL)!
let H = ci.extent.height
if a.count >= 7 {
  let x0 = Double(a[3])!, y0 = Double(a[4])!, x1 = Double(a[5])!, y1 = Double(a[6])!
  ci = ci.cropped(to: CGRect(x: x0, y: H - y1, width: x1 - x0, height: y1 - y0))
  ci = ci.transformed(by: CGAffineTransform(translationX: -x0, y: -(H - y1)))
}
let req = VNGenerateForegroundInstanceMaskRequest()
let handler = VNImageRequestHandler(ciImage: ci)
try handler.perform([req])
guard let obs = req.results?.first else { print("NO_FOREGROUND"); exit(1) }
// 인스턴스별로 하나씩 마스크를 만들어, 상자 중심에 가장 가까운(또는 가장 큰) 것을 고른다
let mode = ProcessInfo.processInfo.environment["MODE"] ?? "center"
var best: IndexSet = obs.allInstances
if mode != "all" && obs.allInstances.count > 1 {
  var bestScore = -Double.infinity
  for inst in obs.allInstances {
    let m = try obs.generateScaledMaskForImage(forInstances: IndexSet(integer: inst), from: handler)
    let mi = CIImage(cvPixelBuffer: m)
    let ctx = CIContext()
    let w = Int(mi.extent.width), h = Int(mi.extent.height)
    var buf = [UInt8](repeating: 0, count: w * h)
    ctx.render(mi, toBitmap: &buf, rowBytes: w, bounds: mi.extent, format: .L8, colorSpace: nil)
    var n = 0.0, sx = 0.0, sy = 0.0
    for y in stride(from: 0, to: h, by: 2) { for x in stride(from: 0, to: w, by: 2) where buf[y*w+x] > 127 { n += 1; sx += Double(x); sy += Double(y) } }
    if n == 0 { continue }
    let dx = sx/n/Double(w) - 0.5, dy = sy/n/Double(h) - 0.5
    let score = mode == "largest" ? n : n / (1 + 12 * (dx*dx + dy*dy))
    if score > bestScore { bestScore = score; best = IndexSet(integer: inst) }
  }
}
let mask = try obs.generateScaledMaskForImage(forInstances: best, from: handler)
let maskCI = CIImage(cvPixelBuffer: mask)
let out = ci.applyingFilter("CIBlendWithMask", parameters: [kCIInputBackgroundImageKey: CIImage.empty(), kCIInputMaskImageKey: maskCI])
let ctx = CIContext()
let cg = ctx.createCGImage(out, from: ci.extent, format: .RGBA8, colorSpace: CGColorSpace(name: CGColorSpace.sRGB)!)!
let rep = NSBitmapImageRep(cgImage: cg)
try rep.representation(using: .png, properties: [:])!.write(to: outURL)
print("OK instances=\(obs.allInstances.count)")
