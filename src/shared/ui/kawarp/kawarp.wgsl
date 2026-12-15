// Album work stays at 160². Only warp and finish run on an ordinary frame.
@group(0) @binding(0) var source: texture_2d<f32>;
@group(0) @binding(1) var linear: sampler;
@group(0) @binding(2) var dest: texture_storage_2d<rgba8unorm, write>;
@group(0) @binding(3) var<uniform> params: vec4f;
@group(0) @binding(4) var next_album: texture_2d<f32>;

fn uv_at(pixel: vec2u) -> vec2f {
    return (vec2f(pixel) + 0.5) / vec2f(textureDimensions(dest));
}

fn sample_at(uv: vec2f) -> vec4f {
    return textureSampleLevel(source, linear, uv, 0.0);
}

const luma = vec3f(0.299, 0.587, 0.114);

@compute @workgroup_size(8, 8)
fn prepare(@builtin(global_invocation_id) id: vec3u) {
    let uv = uv_at(id.xy);
    if params.x == 0.0 {
        let c = sample_at(uv);
        let dark = 1.0 - smoothstep(0.0, 0.5, dot(c.rgb, luma));
        let tint = mix(c.rgb, vec3f(0.157, 0.157, 0.235), dark * 0.15);
        textureStore(dest, id.xy, vec4f(tint, c.a));
        return;
    }
    // Each tap lies halfway between four texels. Sum in float to avoid
    // accumulating hardware bilinear rounding bias over eight passes.
    let p = vec2i(id.xy);
    let hi = i32(params.x);
    let lo = -hi - 1;
    let a = four(p + vec2i(lo, lo)) + four(p + vec2i(hi, lo));
    let b = four(p + vec2i(lo, hi)) + four(p + vec2i(hi, hi));
    textureStore(dest, id.xy, (a + b) * 0.0625);
}

fn texel(p: vec2i) -> vec4f {
    return textureLoad(source, clamp(p, vec2i(0), vec2i(textureDimensions(source)) - 1), 0);
}

fn four(p: vec2i) -> vec4f {
    return texel(p) + texel(p + vec2i(1,0)) + texel(p + vec2i(0,1)) + texel(p + vec2i(1,1));
}

@compute @workgroup_size(8, 8)
fn blend(@builtin(global_invocation_id) id: vec3u) {
    let uv = uv_at(id.xy);
    let b = textureSampleLevel(next_album, linear, uv, 0.0);
    textureStore(dest, id.xy, mix(sample_at(uv), b, params.y));
}

fn permute(x: vec3f) -> vec3f {
    let n = ((x * 34.0) + 1.0) * x;
    return n - floor(n * (1.0 / 289.0)) * 289.0;
}

// Keep main's simplex lattice and operation order: even small changes
// in the first two samples shift the entire second domain.
fn snoise(v: vec2f) -> f32 {
    let c = vec4f(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
    let cell = floor(v + dot(v, c.yy));
    let x0 = v - cell + dot(cell, c.xx);
    let step1 = select(vec2f(0.0, 1.0), vec2f(1.0, 0.0), x0.x > x0.y);
    let x1 = x0 + c.xx - step1;
    let x2 = x0 + c.zz;
    let i = cell - floor(cell * (1.0 / 289.0)) * 289.0;
    let p = permute(permute(i.y + vec3f(0.0, step1.y, 1.0)) + i.x + vec3f(0.0, step1.x, 1.0));
    var m = max(0.5 - vec3f(dot(x0,x0), dot(x1,x1), dot(x2,x2)), vec3f(0.0));
    m *= m;
    m *= m;
    let x = 2.0 * fract(p * c.www) - 1.0;
    let h = abs(x) - 0.5;
    let a = x - floor(x + 0.5);
    m *= 1.79284291400159 - 0.85373472095314 * (a*a + h*h);
    let g = a * vec3f(x0.x, x1.x, x2.x) + h * vec3f(x0.y, x1.y, x2.y);
    return 130.0 * dot(m, g);
}

@compute @workgroup_size(8, 8)
fn warp(@builtin(global_invocation_id) id: vec3u) {
    if any(id.xy >= textureDimensions(dest)) { return; }
    let uv = uv_at(id.xy);
    let t = params.x * 0.08;
    let q = vec2f(
        snoise(uv * 0.5 + vec2f(t * 0.6, t * 0.4)),
        snoise(uv * 0.5 + vec2f(-t * 0.5, t * 0.7) + vec2f(43.12, 17.89))
    );
    let r = vec2f(
        snoise(uv * 1.1 + q * 0.7 + vec2f(t * 0.9, -t * 0.7)),
        snoise(uv * 1.1 + q * 0.7 + vec2f(-t * 0.6, t) + vec2f(92.41, 61.27))
    );
    let warped = uv + (q * 0.6 + r * 0.4) * (1.1 * 0.28);
    textureStore(dest, id.xy, sample_at(warped));
}

fn hash(pos: vec3f) -> f32 {
    let p = fract(pos * 0.1031);
    let q = p + dot(p, p.zyx + 31.32);
    return fract((q.x + q.y) * q.z);
}

@compute @workgroup_size(16, 16)
fn finish(@builtin(global_invocation_id) id: vec3u) {
    if any(id.xy >= textureDimensions(dest)) { return; }
    // WebGL's quad maps the first uploaded row to the bottom edge.
    let pixel = vec2u(id.x, textureDimensions(dest).y - 1u - id.y);
    let center = uv_at(pixel) - 0.5;
    let color = sample_at(center / 1.18 + 0.5).rgb * (1.0 - dot(center, center) * 0.3);
    let saturated = mix(vec3f(dot(color, luma)), color, 1.3);
    let noise = hash(vec3f(vec2f(pixel), floor(params.x * 60.0)));
    textureStore(dest, id.xy, vec4f(saturated.bgr + (noise - 0.5) * 0.008, 1.0));
}
