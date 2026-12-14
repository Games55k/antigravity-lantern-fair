import Foundation
import simd

struct Particle { let head, tail, tint: Q }
private struct Stream {
    var seed:UInt32
    mutating func unit() -> Float {
        seed = seed &* 1664525 &+ 1013904223
        return Float(seed>>8)/16777216
    }
    mutating func range(_ a: Float,_ b: Float) -> Float {lerp(a,b,unit())}
}
private func cycle(_ x: Float) -> Float { x-floor(x) }
private let copper=V(1,0.22,0.035), goldLight=V(1,0.48,0.098), whiteHot=V(1,0.79,0.36)
private let lanterns:[(V,Float,Float)] = [
    (V(441,28,5),24.87,0.87), (V(498,16,8),25.58,0.83),
    (V(365,26,4),26.17,1.08), (V(525,36,6),26.95,1.13),
    (V(449,15,8),27.54,1.13), (V(309,26,8),28.12,1.15),
    (V(487,20,7),28.6,1.23)
]
func sparks(_ t: Float) -> (pts:[Particle], flash:Float) {
    var pts=[Particle]()
    var light:Float=0
    func point(_ pos:V, _ r:Float,_ rgb:V, _ strength:Float,_ type:Float=0,_ tail:V?=nil) {
        pts.append(Particle(head:Q(pos,r),tail:Q(tail ?? pos,type),tint:Q(rgb,strength)))
    }
    // Drifting fireflies travel relative to the set, giving scale to the camera moves.
    var rng=Stream(seed:1998)
    for i in 0..<2500 {
        let phase=rng.unit()*6.283
        let x=rng.range(191,690)+sin(t*0.88+phase)*2.1
        let y=rng.range(-46,61)+3*sin(0.5*t+phase)
        let z=84*cycle(rng.unit()+t*rng.range(0.016,0.049))
        let weight=(0.55+0.45*sin(phase+1.39*t))*s(0,8,z)*s(84,72,z)
        let r=rng.range(0.046,0.19)
        let strength=rng.range(0.4,3.0)
        if i%5==0 {
            point(V(x,y,z),r*3,goldLight,weight*0.34,1)
        } else {
            point(V(x,y,z),r,goldLight,strength*weight)
        }
    }
    // Distant drifting lanterns above the roofs.
    for _ in 0..<220 {
        let x=rng.range(30,880)+3*sin(t*0.56)
        let y=rng.range(81,290)
        let h=34+cycle(rng.unit()+t*0.024)*180
        let r=rng.range(0.45,1.75)
        let base=V(x,y,h)
        point(base,r,V(1,0.28,0.024),1.3,3,base-V(0,0,r))
        point(base,6*r,copper,0.18,1)
    }
    // Steam from each bamboo steamer: two filaments, widening and cooling.
    for (idx,origin) in [V(247,9,13),V(258,9,13),V(268,9,17.2)].enumerated() {
        for j in 0..<2 {
            let theta=Float(idx)*3.88+Float(j)*3.14
            for i in 0..<34 {
                let u=cycle(Float(i)/34+t*0.57+theta)
                let wind=theta+t*2.7-u*8
                let x=0.86*cos(theta)+u*(1.37*sin(wind)+1.12)
                let y=0.92*sin(theta+6*u-t*1.34)
                let loc=origin+V(x,y,u*9.3)
                let f=s(0,0.11,u)*s(1,0.25,u)
                point(loc,0.48+u*2.55,V(1,0.91,0.83),0.051*f,1)
            }
        }
    }
    if t>=23.4 && t<25 {
        for i in 3..<14 {
            var start:Float=23.43, end:Float=24.75
            for _ in 0..<12 {
                let k=(start+end)*0.5
                if amount(k)>Float(i)+0.52 {start=k} else {end=k}
            }
            let age=t-start
            if age<0 || age>0.78 { continue }
            let side:Float=i%2==1 ? 1 : -1
            let pos=bob(start,Float(i))+V(side*2.1,-1.48,-1.24)
            let flash=s(0.16,0,age)
            light=max(light,flash)
            point(pos,4.2,whiteHot,flash*5,1)
            rng=Stream(seed:UInt32(i*19727))
            for j in 0..<57 {
                let v=V(side*rng.range(-8,26),rng.range(-12,4),rng.range(-13,29))
                let p=pos+age*v-V(0,0,age*age*36)
                let fade=s(rng.range(0.37,0.8),0.09,age)
                let spin=rng.range(10,23)*age
                if j%5==0 {
                    let w=0.04+0.14*abs(cos(spin))
                    point(p,w,V(0.95,0.05,0.001),fade*1.35,3,p+V(sin(spin),0,cos(spin))*0.62)
                } else {
                    let tail=p-0.021*(v-V(0,0,age*72))
                    point(p,0.059,goldLight,fade*3.7,2,tail)
                }
            }
        }
    }
    // A fan of hot metal follows ballistic arcs with a short luminous trail.
    // A second, finer spray falls from the leading sparks.
    if t>=25 && t<30 {
        for (j,event) in lanterns.enumerated() {
            let (base,onset,scale)=event
            let age=t-onset
            if age<0 || age>3.1 {continue}
            rng=Stream(seed:UInt32(77089+j*317))
            let flash=exp(-age*3.9)
            light+=flash
            point(base+V(0,0,11),36,goldLight,flash*1.68,1)
            let gravity=V(0,0,-121*scale)
            for i in 0..<850 {
                let a=rng.range(-1,1)
                let speed=rng.range(0.53,1.03)*scale
                let dy=rng.range(-44,44)
                let rising=V(77*a,dy,151-49*a*a)*speed
                let delay=rng.range(0,0.165)
                let lifetime=rng.range(1.1,2.86)
                let radius=rng.range(0.059,0.234)
                let tint=rng.unit()
                let phase=rng.unit()*6.283
                let v=age-delay
                if v<0 || v>lifetime {continue}
                let p=base+rising*v+gravity*(0.5*v*v)
                if p.z<0 {continue}
                let velocity=rising+gravity*v
                let speedFactor=length(velocity)
                let f=s(lifetime,lifetime*0.46,v)*(0.72+0.28*sin(phase+t*16))
                let rgb=mix3(copper,mix3(goldLight,whiteHot,tint),s(2.3,0.28,v))
                let tail=p-velocity*(0.029+0.034*tint)
                point(p,radius,rgb,6.2*f,2,tail)
                if i%3==0 {
                    point(p,radius*4,rgb,0.73*f,1)
                    point(tail,radius*0.74,copper,1.78*f,2,tail-velocity*0.05)
                }
                if i%2==0 && v>0.64 {
                    let offset=(v-0.64)*V(12*sin(phase),6*cos(phase),-14*tint)
                    point(p+offset,radius*0.59,goldLight,f*3.2,2,p+offset-velocity*0.014)
                }
                if i%3==0 && speedFactor>4 {
                    let reflection=V(p.x,p.y,-6-p.z)
                    point(reflection,radius*1.86,copper,0.62*f,2,reflection-velocity*V(1,1,-1)*0.042)
                }
            }
        }
    }
    return (pts,light)
}
