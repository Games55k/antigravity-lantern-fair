import Foundation
import Metal
import MetalPerformanceShaders
import CoreText
import CoreGraphics
import ImageIO
import simd

let directory = URL(fileURLWithPath: "film/out",isDirectory:true)
let args=CommandLine.arguments
let full = args.contains("--full") || args.contains("--movie")
let movie = args.contains("--movie")
let W=full ? 1920:960, H=W*9/16
let device=MTLCreateSystemDefaultDevice()!
let queue=device.makeCommandQueue()!
let source=try String(contentsOfFile:"film/Light.metal",encoding:.utf8)
let lib:MTLLibrary
do { lib=try device.makeLibrary(source: source, options: nil) }
catch { FileHandle.standardError.write(Data("\(error)\n".utf8)); exit(1) }
func compute(_ name:String) -> MTLComputePipelineState {
    try! device.makeComputePipelineState(function:lib.makeFunction(name:name)!)
}
func texture(_ w:Int, _ h:Int, _ format:MTLPixelFormat = .rgba16Float,
             _ samples:Int=1, shared:Bool=false) -> MTLTexture {
    let d=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:format,width:w,height:h,mipmapped:false)
    d.usage = samples>1 ? [.renderTarget] : [.renderTarget,.shaderRead,.shaderWrite]
    if samples>1 {
        d.textureType = .type2DMultisample
        d.sampleCount=samples
    }
    d.storageMode=shared ? .shared : .private
    return device.makeTexture(descriptor:d)!
}
let samples=4
func pipeline(_ vert:String,_ frag:String,_ additive:Bool=false) -> MTLRenderPipelineState {
    let d=MTLRenderPipelineDescriptor()
    d.vertexFunction=lib.makeFunction(name:vert)!
    d.fragmentFunction=lib.makeFunction(name:frag)!
    d.rasterSampleCount=samples
    let c=d.colorAttachments[0]!
    c.pixelFormat = .rgba16Float
    if additive {
        c.isBlendingEnabled=true
        c.sourceRGBBlendFactor = .one
        c.destinationRGBBlendFactor = .one
        c.writeMask=[.red,.green,.blue]
    }
    d.depthAttachmentPixelFormat = .depth32Float
    return try! device.makeRenderPipelineState(descriptor:d)
}
func depthState(_ write:Bool) -> MTLDepthStencilState {
    let d=MTLDepthStencilDescriptor()
    d.isDepthWriteEnabled=write
    d.depthCompareFunction = .lessEqual
    return device.makeDepthStencilState(descriptor:d)!
}
let geometry=pipeline("model","porcelain"), fx=pipeline("effects","light",true)
let solid=depthState(true), transparent=depthState(false)
let develop=compute("develop"), dof=compute("lens"), finish=compute("printFilm")
let raw=texture(W,H,.rgba16Float,samples), depth=texture(W,H,.depth32Float,samples)
let hdr=texture(W,H), frame=texture(W,H), blur=texture(W/2,H/2), lights=texture(W/2,H/2)
let small=texture(W/2,H/2), large=texture(W/2,H/2)
let gaussian=MPSImageGaussianBlur(device:device,sigma:Float(W)*0.002)
let diffusion=MPSImageGaussianBlur(device:device,sigma:Float(W)*0.0155)
let final=texture(W,H,.rgba8Unorm,shared:true)
let exposed=texture(W,H), integrated=texture(W,H), shutter=compute("shutter")
let group=MTLSize(width:16,height:8,depth:1)
let canvas=MTLSize(width:W,height:H,depth:1)
let halfSize=MTLSize(width:W/2,height:H/2,depth:1)

struct DataSet:Decodable {
    let clips:[String:[Int]]
    let lights:[[Float]]
}
let data=try JSONDecoder().decode(DataSet.self,from:Data(contentsOf: directory.appendingPathComponent("scene.json")))
func read(_ name:String) -> MTLBuffer {
    let d=try! Data(contentsOf:directory.appendingPathComponent(name))
    return d.withUnsafeBytes { device.makeBuffer(bytes:$0.baseAddress!,length:d.count)! }
}
let vertices=read("models.bin"), indices=read("faces.bin")
let grid=(0..<88).flatMap { (i:Int) -> [Float] in
    let x=Float(i*8+4)
    return data.lights.sorted { abs($0[0]-x)<abs($1[0]-x) }.prefix(10).flatMap{$0}
}
let lamps=device.makeBuffer(bytes:grid,length:grid.count*4)!
let street=data.clips["street"]!
func checked(_ command:MTLCommandBuffer) {
    command.commit()
    command.waitUntilCompleted()
    if let e=command.error {fatalError(e.localizedDescription)}
}
func bake() -> MTLBuffer {
    let ao=device.makeBuffer(length:street[1]*4)!
    if !device.supportsRaytracing {
        ao.contents().assumingMemoryBound(to:Float.self).initialize(repeating:1,count:street[1])
        return ao
    }
    let triangles=MTLAccelerationStructureTriangleGeometryDescriptor()
    triangles.vertexBuffer=vertices
    triangles.vertexStride=48
    triangles.vertexFormat = .float3
    triangles.indexBuffer=indices
    triangles.indexType = .uint32
    triangles.triangleCount=street[3]/3
    triangles.opaque=true
    let acc=MTLPrimitiveAccelerationStructureDescriptor()
    acc.geometryDescriptors=[triangles]
    let sizes=device.accelerationStructureSizes(descriptor:acc)
    let tree=device.makeAccelerationStructure(size:sizes.accelerationStructureSize)!
    let scratch=device.makeBuffer(length:sizes.buildScratchBufferSize,options:.storageModePrivate)!
    let command=queue.makeCommandBuffer()!
    let builder=command.makeAccelerationStructureCommandEncoder()!
    builder.build(accelerationStructure:tree,descriptor:acc,scratchBuffer:scratch,scratchBufferOffset:0)
    builder.endEncoding()
    let enc=command.makeComputeCommandEncoder()!
    enc.setComputePipelineState(compute("occlude"))
    enc.setBuffer(vertices,offset:0,index:0)
    enc.setBuffer(ao,offset:0,index:1)
    enc.setAccelerationStructure(tree,bufferIndex:2)
    enc.dispatchThreads(MTLSize(width:street[1],height:1,depth:1),threadsPerThreadgroup:MTLSize(width:128,height:1,depth:1))
    enc.endEncoding()
    checked(command)
    return ao
}
let occlusion=bake()
struct Motion {
    var place, spin: Q
    var offsets:SIMD4<UInt32>
}

// Three subframes over a 198 degree shutter. Begin on the cut to avoid
// mixing shots. Keep the real UI at its native frame cadence.
func expose(_ number:Int, _ sample:Int, _ temporal:Bool, _ command:MTLCommandBuffer) {
    let time=(Float(number)+Float(sample)*0.18333)/30
    let jitter=temporal ? [SIMD2<Float>(-0.62,0.26),SIMD2(0.15,-0.65),SIMD2(0.47,0.39)][sample] : SIMD2.zero
    let shot=camera(time), entries=cast(time)
    let front=normalize(shot.target-shot.eye)
    let right=normalize(cross(front,V(0,0,1)))
    let up=cross(right,front)
    let fxData=sparks(time)
    let caption=lettering(time)
    let app=preview(number)
    var uniform=[Q(shot.eye,time),Q(right,dot(front,shot.focus-shot.eye)),
                 Q(up,shot.aperture),Q(front,1/tan(shot.angle * .pi / 360)),
                 Q(traveller(time)+V(6.4,4.35,12.6),fxData.flash),
                 Q(caption.alpha,jitter.x/Float(W),jitter.y/Float(H),Float(sample))]
    let pass=MTLRenderPassDescriptor()
    pass.colorAttachments[0].texture=raw
    pass.colorAttachments[0].resolveTexture=hdr
    pass.colorAttachments[0].loadAction = .clear
    pass.colorAttachments[0].clearColor=MTLClearColorMake(0,0,0,0)
    pass.colorAttachments[0].storeAction = .multisampleResolve
    pass.depthAttachment.texture=depth
    pass.depthAttachment.loadAction = .clear
    pass.depthAttachment.storeAction = .dontCare
    pass.depthAttachment.clearDepth=1
    let enc=command.makeRenderCommandEncoder(descriptor:pass)!
    enc.setRenderPipelineState(geometry)
    enc.setDepthStencilState(solid)
    enc.setVertexBuffer(vertices,offset:0,index:0)
    enc.setVertexBuffer(occlusion,offset:0,index:3)
    enc.setVertexBytes(&uniform,length:96,index:1)
    enc.setFragmentBytes(&uniform,length:96,index:1)
    enc.setFragmentBuffer(lamps,offset:0,index:4)
    for mirror in [Float(1),-1] {
        if mirror<0 && (time<15.5 || time>=30) {continue}
        for obj in entries {
            guard let c=data.clips[obj.name] else {continue}
            let k=Int(obj.pose)%c[4]
            let a=UInt32(c[0]+k*c[1]), b=UInt32(c[0]+(k+1)%c[4]*c[1])
            var motion=Motion(place:Q(obj.position,obj.scale),
                              spin:Q(obj.pose-floor(obj.pose),obj.angle,obj.roll,mirror),
                              offsets: SIMD4(a,b,obj.name=="street" ? 1:0,0))
            enc.setVertexBytes(&motion,length:48,index:2)
            enc.drawIndexedPrimitives(type:.triangle,indexCount:c[3],indexType:.uint32,
                                      indexBuffer:indices,indexBufferOffset:c[2]*4)
        }
    }
    if !fxData.pts.isEmpty {
        enc.setRenderPipelineState(fx)
        enc.setDepthStencilState(transparent)
        let buffer=device.makeBuffer(bytes:fxData.pts,length:fxData.pts.count*48)!
        enc.setVertexBuffer(buffer,offset:0,index:0)
        enc.drawPrimitives(type:.triangleStrip,vertexStart:0,vertexCount:4,instanceCount:fxData.pts.count)
    }
    enc.endEncoding()
    func post(_ function:MTLComputePipelineState, _ textures:[MTLTexture], _ gridSize:MTLSize) {
        let encoder=command.makeComputeCommandEncoder()!
        encoder.setComputePipelineState(function)
        encoder.setBytes(&uniform,length:96,index:0)
        for (i,tex) in textures.enumerated() {encoder.setTexture(tex,index:i)}
        encoder.dispatchThreads(gridSize,threadsPerThreadgroup:group)
        encoder.endEncoding()
    }
    post(develop,[hdr,frame],canvas)
    post(dof,[frame,blur,lights],halfSize)
    gaussian.encode(commandBuffer:command,sourceTexture:lights,destinationTexture:small)
    diffusion.encode(commandBuffer:command,sourceTexture:small,destinationTexture:large)
    post(finish,[frame,blur,small,large,caption.art,app,temporal ? exposed:final],canvas)
    if temporal {post(shutter,[exposed,integrated,final],canvas)}
}
func draw(_ number:Int) {
    let command=queue.makeCommandBuffer()!
    let temporal=full && !(900..<1125).contains(number)
    for i in 0..<(temporal ? 3:1) {
        expose(number,i,temporal,command)
    }
    checked(command)
    var pixels=Data(count:W*H*4)
    pixels.withUnsafeMutableBytes {
        final.getBytes($0.baseAddress!,bytesPerRow:W*4,from:MTLRegionMake2D(0,0,W,H),mipmapLevel:0)
    }
    if movie {
        FileHandle.standardOutput.write(pixels)
    } else {
        let png=directory.appendingPathComponent(String(format:"frame-%04d.png",number))
        let dest=CGImageDestinationCreateWithURL(png as CFURL,"public.png" as CFString,1,nil)!
        let image=CGImage(width:W,height:H,bitsPerComponent:8,bitsPerPixel:32,bytesPerRow:W*4,
                          space:CGColorSpaceCreateDeviceRGB(),bitmapInfo:CGBitmapInfo(rawValue:1),
                          provider:CGDataProvider(data:pixels as CFData)!,decode:nil,shouldInterpolate:false,
                          intent:.defaultIntent)!
        CGImageDestinationAddImage(dest,image,nil)
        precondition(CGImageDestinationFinalize(dest))
    }
}
let selected=args.dropFirst().compactMap{Int($0)}
let start=Date()
let list=movie ? Array((selected.first ?? 0)..<(selected.last ?? 1200)):selected
for i in list {
    autoreleasepool{draw(i)}
    if i%60==0 || !movie {
        let msg=String(format:"%04d / 1200     %.2fs\n",i,Date().timeIntervalSince(start))
        FileHandle.standardError.write(Data(msg.utf8))
    }
}
