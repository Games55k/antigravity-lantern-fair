import Foundation
import CoreText
import CoreGraphics
import ImageIO
import Metal

private let cream=CGColor(red:1,green:0.937,blue:0.783,alpha:1)
private let gold=CGColor(red:1,green:0.751,blue:0.436,alpha:1)
private let white=CGColor(red:1,green:0.951,blue:0.872,alpha:1)
private let cinnabar=CGColor(red:0.75,green:0.157,blue:0.054,alpha:1)
private let song="STSongti-SC-Bold", sans="PingFangSC-Regular"
private var titles=[Int:MTLTexture]()
private func card(_ w:Int,_ h:Int,_ add:(CGContext)->Void) -> MTLTexture {
    let ctx=CGContext(data:nil,width:w,height:h,bitsPerComponent:8,bytesPerRow:4*w,
                      space:CGColorSpaceCreateDeviceRGB(),bitmapInfo:CGImageAlphaInfo.premultipliedLast.rawValue)!
    add(ctx)
    let img=texture(w,h,.rgba8Unorm,shared:true)
    img.replace(region:MTLRegionMake2D(0,0,w,h),mipmapLevel:0,withBytes:ctx.data!,bytesPerRow:w*4)
    return img
}
private let empty=card(2,2){_ in}
func preview(_ n:Int) -> MTLTexture {
    if n<900 || n>=1125 {return empty}
    let url=directory.appendingPathComponent(String(format:"product/%04d.png",n-900))
    let src=CGImageSourceCreateWithURL(url as CFURL,nil)!
    let image=CGImageSourceCreateImageAtIndex(src,0,nil)!
    return card(1800,400) { $0.draw(image,in:CGRect(x:0,y:0,width:1800,height:400)) }
}
private func design(_ id:Int, _ ctx:CGContext) {
    func text(_ str:String,_ fontName:String,_ size:CGFloat,_ x:CGFloat,_ y:CGFloat,
              _ spacing:CGFloat,_ color:CGColor,_ center:Bool=false) {
        let font=CTFontCreateWithName(fontName as CFString,size,nil)
        let str=NSAttributedString(string:str,attributes:[
            NSAttributedString.Key(kCTFontAttributeName as String):font,
            NSAttributedString.Key(kCTKernAttributeName as String):spacing,
            NSAttributedString.Key(kCTForegroundColorAttributeName as String):color])
        let line=CTLineCreateWithAttributedString(str)
        let width=CTLineGetTypographicBounds(line,nil,nil,nil)
        ctx.textPosition=CGPoint(x:x-(center ? (width-spacing)/2:0),y:1080-y)
        CTLineDraw(line,ctx)
    }
    func rule(_ x:CGFloat,_ y:CGFloat,_ w:CGFloat) {
        ctx.setFillColor(gold)
        ctx.fill(CGRect(x:x,y:1080-y,width:w,height:1.55))
        ctx.saveGState()
        ctx.translateBy(x:x+w+9,y:1080-y)
        ctx.rotate(by:.pi/4)
        ctx.fill(CGRect(x:-3,y:-3,width:6,height:6))
        ctx.restoreGState()
    }
    ctx.setShadow(offset:CGSize(width:0,height:-3),blur:10,color:CGColor(gray:0,alpha:0.72))
    if id==0 || id==8 {
        ctx.translateBy(x:0,y:34)
        ctx.scaleBy(x:0.94,y:0.94)
        text("LANTERN  FAIR","Baskerville",27,149,398,8,gold)
        rule(465,389,159)
        text("上元灯市","STSongti-SC-Black",131,136,564,13,cream)
        ctx.setFillColor(cinnabar)
        ctx.addPath(CGPath(roundedRect:CGRect(x:727,y:533,width:47,height:94),cornerWidth:6,cornerHeight:6,transform:nil))
        ctx.fillPath()
        ctx.setShadow(offset:.zero,blur:0,color:nil)
        text("丁",song,32,750,490,0,cream,true)
        text("未",song,32,750,532,0,cream,true)
        ctx.setShadow(offset:.zero,blur:10,color:CGColor(gray:0,alpha:1))
        text(id==0 ? "Antigravity  输入框皮肤" : "github.com/Games55k/antigravity-lantern-fair",
             id==0 ? sans : "Baskerville",id==0 ? 34:31,149,641,id==0 ? 4:0.65,white)
    } else if id==5 || id==6 {
        text("上下文用量",sans,31,147,426,5,gold)
        rule(373,415,176)
        text(id==5 ? "每增加 5%，接长一枚" : "压缩时，逐枚燃放",song,59,141,534,2.3,cream)
    } else if id==7 {
        ctx.setShadow(offset:.zero,blur:0,color:nil)
        text("上元灯市",song,74,960,224,12,cream,true)
        text("随 Antigravity 自动切换深浅主题",sans,36,960,893,2.5,white,true)
    } else {
        let lines=[
            1:("闲时","输入框上，灯市开张"),
            3:("思考中","提一盏灯，穿街过桥"),
            4:("生成完成","一场打铁花，为你报喜")]
        let (tag,title)=lines[id]!
        text(tag,sans,30,132,879,5,gold)
        let x=CGFloat(tag.count)*35+156
        rule(x,868,96)
        text(title,song,54,128,960,3,white)
    }
}
func lettering(_ t:Float) -> (art:MTLTexture,alpha:Float) {
    let schedule:[(Int,Float,Float)] = [(0,0.22,4.93),(1,5.03,8.47),
        (3,12.62,19.87),(5,20.03,23.03),(6,23.03,25),(4,25.16,29.66),(7,30.1,37.34),(8,37.5,40.4)]
    for (id,start,end) in schedule where t>=start && t<end {
        let k:Float=id==6 || id==5 || id==8 ? 0.23:0.46
        let alpha=s(start,start+k,t)*(1-s(end-k,end,t))
        if titles[id]==nil {titles[id]=card(1920,1080){design(id,$0)}}
        return (titles[id]!,alpha)
    }
    return (empty,0)
}
