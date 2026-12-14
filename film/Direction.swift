import Foundation
import simd

typealias V = SIMD3<Float>
typealias Q = SIMD4<Float>
let zero = V.zero
func ease(_ x: Float) -> Float {
    let a = max(0, min(x, 1))
    return a*a*(3-2*a)
}
func s(_ a: Float, _ b: Float, _ t: Float) -> Float { ease((t-a)/(b-a)) }
func lerp(_ a: Float, _ b: Float, _ k: Float) -> Float { a+(b-a)*k }
func mix3(_ a: V, _ b: V, _ k: Float) -> V { a+(b-a)*k }
func progress(_ start: Float, _ end: Float, _ t: Float) -> Float {
    let u = (t-start)/(end-start)
    return 0.44*u+0.56*ease(u)
}

struct Shot {
    var eye, target, focus: V
    var angle, aperture: Float
    init(_ eye: V, _ target: V, _ angle: Float, _ aperture: Float, _ focus: V? = nil) {
        self.eye = eye
        self.target = target
        self.focus = focus ?? target
        self.angle = angle
        self.aperture = aperture
    }
}

let hook = V(614,-18,31)
let cord = hook - V(0,0,6.4)
let spacing: Float = 1.59
let crackerSize: Float = 0.38
func amount(_ time:Float) -> Float {
    4 + 10*s(20.32,22.93,time) - 11*s(23.43,24.75,time)
}
func bob(_ time: Float, _ i: Float) -> V {
    cord + V(0.085*i*sin(3.6*time-0.11*i), -0.023*i, -i*spacing)
}

func traveller(_ t: Float) -> V {
    if t < 15.5 { return V(380,-2,0.3) }
    let x = min(525, 421+(t-15.5)*17.5)
    let u = (x-460)/41
    return V(x,-1.5,2.14+9.5*max(0,1-u*u))
}

func camera(_ t:Float) -> Shot {
    switch t {
    case ..<5:
        let u = progress(0,5,t)
        let target = mix3(V(298.6,-1,36.0),V(298.1,0,35.8),u)
        let angle = lerp(0.48,-0.23,u)
        let eye = target + V(sin(angle),-cos(angle),0.05+0.044*u)*(54+10*u)
        return Shot(eye,target,31,33,V(309,-2,36))
    case ..<8.5:
        let u = progress(5,8.5,t)
        return Shot(mix3(V(201,-113,68),V(272,-97,53),u),
                    mix3(V(274,5,20),V(310,6,18),u),30,15)
    case ..<12.5:
        let u = progress(8.5,12.5,t)
        let target = V(253+12*u,9,13.7)
        return Shot(target + V(-11+23*u,-33+3*u,9-3*u),target,
                    30,21,V(253+13*u,9.5,14))
    case ..<15.5:
        let u = progress(12.5,15.5,t)
        return Shot(mix3(V(370,-60,19),V(397,-53,15),u),
                    mix3(V(389,0,11.6),V(390,-1,12.2),u),31,24,V(389,-2,12))
    case ..<20:
        let k = progress(15.5,20,t)
        let a = lerp(0.47,-0.36,k)
        let aim = traveller(t) + V(5,1,9.2)
        let offset = V(sin(a),-cos(a),0.14+0.186*k)
        return Shot(aim + offset*(67+13*k),aim,32,21)
    case ..<25:
        let u = progress(20,25,t)
        let a = 0.09 + 0.6*u
        let focus = hook - V(0,0,11+7*s(20,22.5,t)-6*s(23.5,25,t))
        let aim = focus - V(11*cos(a),11*sin(a),0)
        return Shot(aim + V(sin(a),-cos(a),0.09-0.1*u)*(61+22*u),aim,32,34,focus)
    case ..<30:
        let u = progress(25,30,t)
        let a = -0.27 + 0.51*u
        let aim = V(463-35*u,2,37+18*u)
        let eye = aim + V(sin(a),-cos(a),0.022+0.107*u)*(151+142*u)
        return Shot(eye,aim,36,4.5)
    case ..<37.5:
        let u = progress(30,37.5,t)
        return Shot(V(349-56*u,-156,79),V(321,0,32),36,35,V(316,-136,63))
    default:
        let u = progress(37.5,40,t)
        return Shot(V(314-12*u,-62,39),V(296,0,36),31,46,V(309,-1,36))
    }
}

struct Instance {
    var name: String
    var position: V
    var pose, scale, angle, roll: Float
    init(_ name: String, _ position: V = zero, _ pose: Float = 0,
         scale: Float = 1, angle: Float = 0, roll: Float = 0) {
        self.name = name
        self.position = position
        self.pose = pose
        self.scale = scale
        self.angle = angle
        self.roll = roll
    }
}
func cast(_ t: Float) -> [Instance] {
    let offer = s(12.54,13.94,t) * (1-s(14.76,15.7,t))
    let p = traveller(t)
    let sniff: Float = t >= 25 ? 4.8*(1+sin(2.4*t)) : 0.3+18.3*offer
    let a = amount(t)
    var objects = [
        Instance("street"), Instance("town"),
        Instance("carp",V(309,0,45.8),angle:0.12*sin(t*1.71),roll:0.094*sin(2.44*t-0.7)),
        Instance("shop0", V(254,14.5,0.28),5.5+5.44*sin(2.19*t-2)),
        Instance("shop1", V(309,13,0.28),5+4.97*sin(2.67*t)),
        Instance("shop2", V(358,15.1,0.28),5.6+5.39*sin(1.74*t)),
        Instance("ram",V(400.8,0,0.3),sniff),
        Instance("greet",V(473,3.4,10.74),11.99*s(17.5,18.3,t)*(1-s(18.8,19.7,t))),
        Instance("beam",hook,scale:crackerSize),
        Instance("pendant",bob(t,a),scale:crackerSize,roll:0.09*sin(3.6*t-0.11*a))
    ]
    if t < 15.5 {
        objects.append(Instance("offer",p,offer*16))
    } else if t < 21.3 {
        objects.append(Instance("walk",p,(p.x-421)/(23*0.62)*24))
    }
    for i in 0..<Int(ceil(a)) {
        let f = Float(i)
        let portion = min(1,a-f)
        objects.append(Instance("cracker"+String(i%2),bob(t,f),
                                scale:crackerSize*sqrt(portion),roll:0.046*sin(t*3.6-f*0.11)))
    }
    let step = (t-5)*12.8
    if (t >= 5 && t < 12.5) || (t > 20 && t < 37.5) {
        let d = step.truncatingRemainder(dividingBy:116)
        objects.append(Instance("stroll", V(221+d,-7,0.28), (160+step/13.64)*24))
        objects.append(Instance("visitor", V(376-d,-1.7,0.28), (160+step/12.4)*24))
    }
    return objects
}
