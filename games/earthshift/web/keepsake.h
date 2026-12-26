#pragma once
// The small print stays on locker B/16 across shifts. The full-sized frame
// only leaves memory when the player chooses Save PNG.
namespace keepsakes {
const V pin = {-2.723f, .933f, 1.139f};
const V horizontal = (Z - Y * .064f).unit(), vertical = (Y + Z * .064f).unit();
const char *filmFS = R"GLSL(#version 300 es
uniform sampler2D photoT;
uniform float brightness;
varying vec3 T;
void main(){
    vec3 c=texture(photoT,T.xy).rgb;
    c=pow(c,vec3(.94))*vec3(.93,.959,1.);
    gl_FragColor=vec4(c*brightness+vec3(.018,.026,.039),1.);
}
)GLSL";
U film;
float aspect;
float width() {
    return lo(.531f, aspect * .354f);
}
float height() {
    return lo(.354f, .531f / aspect);
}
EXPOSE(pin) void setPin(float ratio) {
    aspect = ratio > 0 ? clamp(ratio, .17f, 5.f) : 0;
    if (aspect && !film)
        film = program(worldVS, filmFS);
}
EXPOSE(inspect) int inspect() {
    if (eva::outside || here() != 0 || kit.open || webPhoto || forward.x > -.22f)
        return 0;
    float t = (pin.x - eye.x) / forward.x;
    V p = eye + forward * t - pin;
    if (t <= 0 || t >= 2.4f)
        return 0;
    if (fabsf(p.z) < .193f && fabsf(p.y - .537f) < .187f)
        return 2;
    return aspect && fabsf(horizontal.dot(p)) < width() * .5f + .048f &&
           fabsf(vertical.dot(p)) < height() * .5f + .048f;
}
void paper() {
    if (!aspect)
        return;
    V p = pin - X * .013;
    solid(p, horizontal * (width() + .009f), vertical * (height() + .008f), X * .015, ink);
    V top = pin + vertical * (height() * .5f);
    solid(top + X * .006, Z * .136, Y * .038, X * .009, rgb(0xb5a48b));
}
void face() {
    if (!aspect || forward.dot(pin - eye) < -.3f)
        return;
    use(film);
    viewUniforms();
    glUniform1i(loc("photoT"), 7);
    uni("brightness", .677f + .13f * g.power[0] + (torch ? .13f : 0));
    plane(pin, horizontal * width(), vertical * height(), white);
    flush();
    use(quality ? worldP : ecoP);
}
} // namespace keepsakes
