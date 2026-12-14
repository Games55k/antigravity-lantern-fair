#include <metal_stdlib>
#include <metal_raytracing>
using namespace metal;
using namespace metal::raytracing;
constant float tau = 6.28318530718;
constant float water = -3.0;
struct Mesh { float4 p, n, tint; };
struct Camera {
    float4 eye, right, up, front; // time, distance to focus, aperture, focal length
    float4 actor, parameters;
};
struct Motion { float4 place, spin; uint4 offsets; };
struct Lamp { float4 pos, tint; };
struct Vary {
    float4 p [[position]];
    float3 world, normal;
    float4 finish;
    float4 stuff;
};
float hash(float2 p) {
    float3 q = fract(float3(p.xyx)*float3(.1031,.103,.0973));
    q += dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
}
float noise(float2 p) {
    float2 i=floor(p), f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(hash(i), hash(i+float2(1,0)),f.x),
               mix(hash(i+float2(0,1)),hash(i+1),f.x),f.y);
}
float sq(float a) {return a*a;}
float2 rotate2(float2 v, float a) {
    float s=sin(a), c=cos(a);
    return float2(c*v.x-s*v.y,s*v.x+c*v.y);
}

// Sample the hemisphere once per static vertex. The ambient contact shadows
// are independent of the camera, including in the reflected set.
kernel void occlude(device const Mesh *models [[buffer(0)]],
                    device float *ao [[buffer(1)]],
                    primitive_acceleration_structure geometry [[buffer(2)]],
                    uint i [[thread_position_in_grid]]) {
    float3 p = models[i].p.xyz;
    float3 n = models[i].n.xyz;
    if (length(n)<.5 || models[i].n.w>1.) {ao[i]=1.;return;}
    float3 u=normalize(cross(abs(n.z)>.8 ? float3(1,0,0) : float3(0,0,1),n));
    float3 v=cross(n,u);
    float h=hash(p.xy+float2(p.z,0.));
    float energy=0;
    intersector<triangle_data> cast;
    cast.assume_geometry_type(geometry_type::triangle);
    for(int k=0;k<48;k++){
        float f=(k+.5)/48.;
        float a=2.3999632*k+tau*h;
        float3 d=n*sqrt(1.-f)+(u*cos(a)+v*sin(a))*sqrt(f);
        ray r(p+n*.025,d,.015,15.);
        auto hit=cast.intersect(r,geometry);
        if (hit.type==intersection_type::triangle)
            energy+=1.-smoothstep(0.,13.,hit.distance);
    }
    ao[i]=max(.12,1.-energy*.0197);
}

float4 project(float3 p, constant Camera &c) {
    float3 d=p-c.eye.xyz;
    float z=dot(c.front.xyz,d);
    return float4(dot(d,c.right.xyz)*c.front.w*.5625+z*c.parameters.y,dot(d,c.up.xyz)*c.front.w+z*c.parameters.z,
                  z*1.00035-.5,z);
}
vertex Vary model(uint id [[vertex_id]], device const Mesh *v [[buffer(0)]],
                  constant Camera &cam [[buffer(1)]], constant Motion &obj [[buffer(2)]],
                  device const float *ao [[buffer(3)]]) {
    Mesh a=v[obj.offsets.x+id], b=v[obj.offsets.y+id];
    float3 p=mix(a.p.xyz,b.p.xyz,obj.spin.x);
    float3 n=mix(a.n.xyz,b.n.xyz,obj.spin.x);
    p.xz=rotate2(p.xz,obj.spin.z);
    n.xz=rotate2(n.xz,obj.spin.z);
    p.xy=rotate2(p.xy,obj.spin.y);
    n.xy=rotate2(n.xy,obj.spin.y);
    p=p*obj.place.w+obj.place.xyz;
    float3 eye=p;
    if (obj.spin.w<0.) eye.z=2.*water-eye.z;
    float occ = obj.offsets.z==1 ? ao[id] : 1.;
    return Vary{project(eye,cam),p,n,a.tint,float4(a.n.w,a.p.w,occ,obj.spin.w)};
}
float3 fog(float3 col,float3 p,float z) {
    float f=1.-exp(-max(0.,p.y-25.)*.0062-max(0.,z-120.)*.0009);
    float3 haze=mix(float3(.041,.073,.135),float3(.015,.03,.086),smoothstep(0.,170.,p.z));
    return mix(col,haze,min(.97,f));
}
float3 illuminate(float3 delta,float3 intensity,float3 n,float3 view,float softness,
                  float shine,float3 specular) {
    float d2=dot(delta,delta);
    float3 l=delta*rsqrt(.0001+d2);
    float nd=saturate(.18+.82*dot(n,l));
    float spec=pow(saturate(dot(n,normalize(l+view))),shine);
    return (nd+spec*specular)*intensity/(d2+softness);
}
fragment float4 porcelain(Vary o [[stage_in]],constant Camera &cam [[buffer(1)]],
                           device const Lamp *lights [[buffer(4)]]) {
    float3 p=o.world;
    bool mirror=o.stuff.w<0;
    if (p.z<water) discard_fragment();
    float3 eye=cam.eye.xyz;
    if(mirror) eye.z=2.*water-eye.z;
    float z=dot((p-eye)*float3(1,1,mirror?-1:1),cam.front.xyz);
    float3 v=normalize(eye-p), n=o.normal;
    n=length(n)<.05 ? normalize(cross(dfdx(p),dfdy(p))) : normalize(n);
    n=faceforward(n,-v,n);
    float emit=o.stuff.x, kind=o.stuff.y, metalness=o.finish.w;
    float3 tex=o.finish.rgb;
    float t=cam.eye.w;
    float3 l1=normalize(float3(-.48,-.59,.82)), l2=normalize(float3(.4,.63,.6));
    float occ=o.stuff.z;
    float2 uv=float2(p.x+.68*p.y,p.z+.73*p.y);
    float gain=1.;
    if(kind==2.) {
        float a=noise(uv*2.)-.5;
        gain=.86+.12*a+.19*noise(uv*.33);
        n=normalize(n+.067*float3(a,noise(uv*2.4)-.5,0));
    } else if (kind==3.) {
        gain=.78+.22*noise(uv*float2(.62,5.))+.058*sin(uv.y*23.+2.*sin(uv.x));
    } else if(kind==1. || kind==7. || kind==4.) {
        float fibre=smoothstep(.3,.04,length(fwidth(uv)));
        gain=1.+.065*fibre*sin(uv.x*47.)*sin(uv.y*50.)+.045*(noise(uv*15.)-.5);
    } else if(kind==6.) {
        gain=.8+.36*noise(uv*6.);
    }
    float nv=saturate(dot(n,v)), fres=pow(1.-nv,3.);
    float spec=(.095+metalness*1.93+(kind==5.?.65:0.));
    float shine=kind==5. ? 72. : 20.+metalness*40.;
    float3 bounce=float3(.122,.16,.291)*(.8+.52*n.z)+float3(.1,.046,.017)*(.55-.5*n.z);
    float3 lighting=bounce + float3(.53,.39,.25)*saturate(dot(n,l1))
        +float3(.45,.65,1.07)*saturate(dot(n,l2));
    float3 highlight=spec*float3(.98,.89,.73)*pow(saturate(dot(normalize(l1+v),n)),shine);
    highlight+=float3(.86,.59,.27)*fres*(.10+.7*metalness)*saturate(n.z+.5);
    float3 env=0.;
    if (p.y<60.) {
        int base=clamp(int(p.x/8),0,87)*10;
        for (int k=0;k<10;++k) {
            Lamp l=lights[base+k];
            float3 d=l.pos.xyz-p;
            if(dot(d,d)>2100.) continue;
            env+=illuminate(d,l.tint.xyz*(l.tint.w*.49),n,v,sq(l.pos.w)*1.6,shine,float3(spec));
        }
        if (t>12.45 && t<20.05) {
            env+=illuminate(cam.actor.xyz-p,float3(39.,18.,4.),n,v,4.,shine,float3(spec));
        }
        if (p.x>580. && t>=20. && t<=25.) {
            env+=illuminate(float3(609,-25,24)-p,float3(175,81,23),n,v,32.,shine,float3(spec));
            env+=illuminate(float3(620,-21,10)-p,float3(230,110,49),n,v,52.,shine,float3(spec));
        }
        float fire=cam.actor.w;
        env+=fire*float3(1.9,.87,.26)*saturate(.3+dot(n,float3(0,.7,.85)));
        float2 ground=p.xy-cam.actor.xy+float2(6.,1.);
        if(p.z<cam.actor.z-6 && t>12.5 && t<20.)
            occ*=1.-.83*exp(-dot(ground,ground)*.08);
        if(p.z<1.2) {
            float2 d=(p.xy-float2(400.8,0))*float2(.14,.32);
            occ*=1.-.79*exp(-dot(d,d));
        }
    }
    if(kind==2. && p.z<1.2) {
        float2 shadows[] = { float2(208,-3),float2(294,-7),float2(335,-2),
                            float2(517,-7),float2(537,-9),float2(576,-12)};
        for(int i=0;i<6;i++){
            float2 d=p.xy-shadows[i];
            occ*=1.-.82*exp(-dot(d,d)*.06);
        }
        float x=fmod((t-5.)*12.8,116.);
        if(t<12.5 || t>20) {
            float2 d=p.xy-float2(221.+x,-7.);
            float2 e=p.xy-float2(376.-x,-1.7);
            occ*=1.-.8*exp(-dot(d,d)*.06)-.8*exp(-dot(e,e)*.06);
        }
        float2 d=max(abs(p.xy-float2(258,9))-float2(17.,4.),0.);
        float2 e=max(abs(p.xy-float2(311,8))-float2(9.,3.),0.);
        float2 f=max(abs(p.xy-float2(360,8))-float2(18.,4.),0.);
        occ*=1.-.77*exp(-min(min(dot(d,d),dot(e,e)),dot(f,f))*.048);
    }
    if(p.z<13. && p.x>419. && p.x<501.) {
        float2 d=p.xy-float2(473,3.4);
        occ*=1.-.84*exp(-dot(d,d)*.08);
    }
    float3 color=tex*gain*(lighting+env)*occ+highlight*occ;
    if (kind==7.) {
        float core=pow(nv,2.)*(.55+.45*(1.-abs(n.z)));
        if(tex.g<.15) {
            color=tex*.44+mix(float3(.6,.019,.002),float3(4.2,.55,.032),core)*gain;
        } else color=tex*(1.+core*4.);
    } else if (emit>0.) {
        float flicker=.968+.023*sin(t*5.1+p.x*.08)+.009*cos(t*8.);
        float silk=kind==1. ? (.66+.66*nv+.32*(1.-abs(n.z))) : 1.;
        color=color*(1.-saturate(emit)*.67)+tex*gain*(emit*silk*flicker);
        if(kind==1.)color+=float3(.62,.095,.008)*pow(nv,3.)*emit;
    }
    if(kind==1. && p.z>27. && abs(p.x-309)<17. && abs(p.y)<8.){
        color.g*=.67;
        color*=.74+.43*nv;
    }
    if(p.y>60) color*=.38;
    return float4(fog(color,p,z),z*(mirror?-1.:1.));
}

struct Speck { float4 head, tail, tint; };
struct Sprite {float4 p [[position]]; float2 xy; float4 tint; float type;};
vertex Sprite effects(uint id [[vertex_id]],uint i [[instance_id]],
                      device const Speck *particles [[buffer(0)]],constant Camera &cam [[buffer(1)]]) {
    Speck a=particles[i];
    float2 uv=float2((id&1)?1.:-1., (id&2)?1.:-1.);
    float4 h=project(a.head.xyz,cam), t=project(a.tail.xyz,cam);
    float2 axis=normalize((h.xy*t.w-t.xy*h.w)*float2(1.77778,1.)+float2(0,1e-6));
    float4 p=uv.y>0?h:t;
    float2 radius=cam.front.w*max(a.head.w,p.w*.00058);
    p.xy+=(axis*uv.y+float2(axis.y,-axis.x)*uv.x)*radius*float2(.5625,1.);
    return Sprite{p,uv,a.tint,a.tail.w};
}
fragment float4 light(Sprite in [[stage_in]]) {
    float d=dot(in.xy,in.xy);
    float glow=sq(saturate(1.-d));
    if (in.type==1) glow=exp(-d*4.3)*smoothstep(1.,.45,d);
    if (in.type==2) glow=(1.-abs(in.xy.x))*(.58+.4*in.xy.y)*smoothstep(1.,.83,abs(in.xy.y));
    if (in.type==3) glow=smoothstep(1.,.8,max(abs(in.xy.x),abs(in.xy.y)));
    return float4(in.tint.rgb*(glow*in.tint.w),0);
}

constexpr sampler linearTap(coord::normalized, address::clamp_to_edge, filter::linear);
float2 sizeOf(texture2d<half,access::write> tex) {
    return float2(tex.get_width(),tex.get_height());
}
kernel void develop(texture2d<half> src [[texture(0)]],
                    texture2d<half,access::write> frame [[texture(1)]],
                    constant Camera &c [[buffer(0)]],uint2 i [[thread_position_in_grid]]) {
    float2 size=sizeOf(frame);
    float2 uv=(float2(i)+.5)/size;
    float2 q=((uv-.5)*float2(2.,-2.)-c.parameters.yz)*float2(1.77778,1.)/c.front.w;
    float3 ray=normalize(c.front.xyz+q.x*c.right.xyz+q.y*c.up.xyz);
    float t=c.eye.w;
    float4 a=float4(src.read(i));
    float3 sky=mix(float3(.053,.073,.142),float3(.004,.013,.059),smoothstep(0.,.43,ray.z));
    float2 uvMoon=ray.xz-float2(-.09,.171);
    float moon=(t>=25. && t<30.) ? length(uvMoon):3.;
    sky+=float3(1.,.54,.23)*(.27*exp(-moon*14.)+3.3*smoothstep(.0505,.049,moon));
    sky+=hash(floor(ray.xz*600.))>.999?float3(.5,.37,.28):float3(0.);
    float shore=0.015+.044*noise(float2(ray.x*13.,9.))+.016*noise(float2(ray.x*49.,6.));
    sky=mix(float3(.032,.046,.092),sky,smoothstep(shore-.003,shore+.003,ray.z));
    if(a.w<=0. && ray.z<-.003){
        float3 pos=c.eye.xyz+ray*(water-c.eye.z)/ray.z;
        float2 r=pos.xy;
        float wave=noise(r*float2(.16,1.2)+float2(t*.34,t*.72))-.5;
        float wave2=noise(r*float2(.41,3.1)-float2(t*.51,t*.89))-.5;
        float2 d=float2(wave2*.004,wave*.053+wave2*.017);
        float4 b=float4(src.sample(linearTap,uv+d));
        if(b.w<0.) a.rgb=b.rgb;
        a.rgb=a.rgb*float3(.32,.41,.5)+float3(.006,.022,.037)*(1.+.5*wave);
        a.w=dot(pos-c.eye.xyz,c.front.xyz);
        a.rgb=mix(a.rgb,sky,smoothstep(480.,850.,a.w));
    } else if(a.w==0) {
        a.rgb+=sky;
        a.w=900.;
    }
    float z=max(abs(a.w),.5);
    if(a.w>0. && a.w<225.) {
        float oc=0.;
        float2 d=float2(.781,.625);
        for(int j=0;j<18;j++) {
            float radius=(.13+float(j)*.11);
            float2 v=uv+d*float2(.5625,1.)*radius*c.front.w/(2.*z);
            float dz=z-abs(float(src.sample(linearTap,v).w));
            oc+=smoothstep(.2,.72,dz/radius)*(1.-smoothstep(2.,4.9,dz));
            d=float2(-.737368878*d.x-.675490294*d.y,.675490294*d.x-.737368878*d.y);
        }
        a.rgb*=max(.39,1.-oc*.053);
    }
    float coc=min(.037,abs(1.-c.right.w/z)*c.up.w/1080.);
    frame.write(half4(half3(min(a.rgb,32.)),half(coc)),i);
}

// Thin-lens approximation. A depth-aware circular kernel keeps luminous
// lanterns round and prevents out-of-focus windows bleeding onto faces.
kernel void lens(texture2d<half> frame [[texture(0)]],
                 texture2d<half,access::write> blur [[texture(1)]],
                 texture2d<half,access::write> bright [[texture(2)]],
                 constant Camera &c [[buffer(0)]],
                 uint2 i [[thread_position_in_grid]]) {
    float2 uv=(float2(i)+.5)/sizeOf(blur);
    float4 a=float4(frame.sample(linearTap,uv));
    float radius=max(.001,a.w);
    float2 d=rotate2(float2(1.,0.),.85*c.parameters.w);
    float w=1.;
    float3 sum=a.xyz;
    for(int k=0;k<68;k++){
        float r=radius*sqrt((k+.5)/68.);
        float4 tap=float4(frame.sample(linearTap,uv+float2(.5625,1.)*d*r));
        float f=smoothstep(-.003,.0001,tap.w-r);
        float b=max(tap.r,max(tap.g,tap.b));
        f*=1.+min(1.5,b*.5);
        sum+=tap.xyz*f;
        w+=f;
        d=float2(-.737368878*d.x-.675490294*d.y,.675490294*d.x-.737368878*d.y);
    }
    float3 v=sum/w;
    blur.write(half4(half3(v),1.),i);
    float lum=dot(v,float3(.65,.28,.07));
    bright.write(half4(half3(v*smoothstep(.17,1.,lum)),1.),i);
}

float3 grade(float3 x) {
    x=max(x*.83,0.);
    float3 curve=x*(2.15*x+.18)/(x*(2.24*x+.87)+.23);
    return pow(saturate(curve),float3(.484,.491,.495));
}
float paper(float2 p) {
    return noise(p*float2(1.4,5.))*.56+noise(p*float2(5.,.62))*.44;
}
kernel void printFilm(texture2d<half> frame [[texture(0)]],texture2d<half> blur [[texture(1)]],
                      texture2d<half> bloom1 [[texture(2)]],texture2d<half> bloom2 [[texture(3)]],
                      texture2d<half> title [[texture(4)]],texture2d<half> product [[texture(5)]],
                      texture2d<half,access::write> output [[texture(6)]],
                      constant Camera &c [[buffer(0)]],uint2 i [[thread_position_in_grid]]) {
    float2 uv=(float2(i)+.5)/sizeOf(output);
    float2 p=uv-.5;
    float t=c.eye.w;
    float4 a=float4(frame.read(i));
    float3 b=float3(blur.sample(linearTap,uv).rgb);
    float3 g=float3(bloom1.sample(linearTap,uv).rgb);
    float3 h=float3(bloom2.sample(linearTap,uv).rgb);
    float vignette=saturate(1.-dot(p,p)*.98);
    float3 rgb=mix(a.rgb,b,smoothstep(.00045,.0028,a.w));
    rgb+=g*float3(.16,.139,.11)+h*float3(.31,.22,.154);
    float3 col=grade(rgb*vignette);
    col=saturate(col*1.05-.027);
    col=mix(float3(.043,.048,.11),col,.986);
    float opacity=c.parameters.x;
    float2 textuv=uv+float2(0.,-.015*(1.-opacity));
    float4 text=float4(title.sample(linearTap,textuv))*opacity;
    if(t<5. || t>=37.5) {
        float mask=(1.-smoothstep(.08,.59,uv.x))*opacity;
        col=mix(col,float3(.065,.041,.057),mask*.74);
    } else if (t>=20. && t<25.) {
        float mask=1.-smoothstep(.19,.61,uv.x);
        col=mix(col,float3(.068,.031,.048),mask*.85);
    } else if (t>=5. && t<30.) {
        float mask=smoothstep(.66,.98,uv.y)*(1.-smoothstep(.16,.57,uv.x));
        col=mix(col,float3(.041,.023,.046),mask*.94*opacity);
    }
    if(t>=30. && t<37.5) {
        float2 v=uv-float2(.5,.53);
        float u=smoothstep(30.,37.5,t);
        // Follow the feathered wipe in product.mjs. Keep contrasting ink
        // on both sides so the title remains legible at the midpoint.
        float edge=(smoothstep(34.1,34.9,t)*2100.-1050.)/1800.;
        float local=edge-v.x/(.9375*(1.01-.097*u));
        float lvl=smoothstep(-.16,.16,local);
        float daylight=smoothstep(-.018,.018,local+.006);
        float3 floor=mix(float3(.075,.045,.06),float3(.965,.905,.78),lvl);
        float ambient=exp(-5.*dot(v,v));
        float3 base=floor+mix(float3(.18,.078,.027),float3(.057,.063,.096),lvl)*ambient;
        col=mix(base,col,.095*(1.-lvl)+.028);
        col+=.025*(paper(uv*1000.)-.5);
        float scale=1.01-.097*u;
        float2 coord=v*float2(1920./1800.,1080./400.)/scale;
        coord*=1.+.08*coord.x*pow(1.-u,2.);
        coord.y+=coord.x*.036*(1.-u);
        float4 ui=float4(product.sample(linearTap,coord+.5));
        float sh=exp(-sq((coord.y-.38)*8.))*(1.-smoothstep(.34,.54,abs(coord.x)));
        col*=1.-.18*sh;
        col=col*(1.-ui.a)+ui.rgb;
        text.rgb=mix(text.rgb,float3(.32,.142,.074)*text.a,daylight);
    }
    col=col*(1.-text.a)+text.rgb;
    float fade=smoothstep(-.17,.55,t)*(1.-smoothstep(39.38,40.,t));
    float dissolve=smoothstep(29.62,30.,t)*(1.-smoothstep(30.,30.46,t));
    col=mix(col,float3(1.,.843,.59),dissolve);
    float dip=smoothstep(37.13,37.5,t)*(1.-smoothstep(37.5,37.82,t));
    col=mix(col,float3(.06,.031,.042),dip);
    col+=(hash(float2(i)+fract(t)*74.)-.5)*.015;
    output.write(half4(half3(col*fade),1.),i);
}

// Integrate the open shutter in linear light before video quantisation.
kernel void shutter(texture2d<half> src [[texture(0)]],
                    texture2d<half,access::read_write> acc [[texture(1)]],
                    texture2d<half,access::write> dst [[texture(2)]],
                    constant Camera &c [[buffer(0)]],uint2 i [[thread_position_in_grid]]) {
    half3 v=src.read(i).rgb;
    int j=int(c.parameters.w);
    half3 sum=j==0 ? half3(0.):acc.read(i).rgb;
    sum+=v*v;
    acc.write(half4(sum,1.),i);
    if (j==2) dst.write(half4(sqrt(sum/3.h),1.),i);
}
