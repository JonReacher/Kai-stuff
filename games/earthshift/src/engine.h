#pragma once
const int signs[] = {-1, 1};
const float farSides[] = {-.8f, .8f}, bands[] = {.18f, 1.86f, 2.21f};
#include <stdint.h>
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "../build/embedded.h"

const float PI = 3.14159265f;
float hi(float a, float b) {
    return a > b ? a : b;
}
float lo(float a, float b) {
    return a < b ? a : b;
}
float clamp(float a, float l = 0, float h = 1) {
    return lo(h, hi(a, l));
}
float smooth(float a) {
    a = clamp(a);
    return a * a * (3 - 2 * a);
}
float sq(float a) {
    return a * a;
}
struct V {
    float x, y, z;
    V operator+(V b) const { return {x + b.x, y + b.y, z + b.z}; }
    V operator-(V b) const { return {x - b.x, y - b.y, z - b.z}; }
    V operator*(float b) const { return {x * b, y * b, z * b}; }
    V operator-() const { return {-x, -y, -z}; }
    float dot(V b) const { return x * b.x + y * b.y + z * b.z; }
    V cross(V b) const { return {y * b.z - z * b.y, z * b.x - x * b.z, x * b.y - y * b.x}; }
    float len() const { return sqrtf(dot(*this)); }
    V unit() const { return *this * (1 / hi(.000001f, len())); }
};
const V X = {1, 0, 0}, Y = {0, 1, 0}, Z = {0, 0, 1};
V mix(V a, V b, float k) {
    return a + (b - a) * k;
}
V rgb(int n) {
    return V{float(n >> 16 & 255), float(n >> 8 & 255), float(n & 255)} * (1.f / 255);
}
uint32_t seed = 745;
float rnd() {
    seed ^= seed << 13;
    seed ^= seed >> 17;
    seed ^= seed << 5;
    return (seed & 65535) / 65535.f;
}
void fail(const char *s);
void *loadGL(const char *);
const unsigned char *pixels(int id, int w, int h);
#ifdef _WIN32
#define API __stdcall
#else
#define API
#endif
using U = unsigned int;
using I = int;
using B = unsigned char;
using F = float;
#define GL_REFS(M)                                                                                           \
    M(void, ColorMask, B, B, B, B)                                                                           \
    M(void, DepthFunc, U)                                                                                    \
    M(void, PixelStorei, U, I)                                                                               \
    M(void, Viewport, I, I, I, I) M(void, ClearColor, F, F, F, F) M(void, Clear, U) M(void, Enable, U)       \
        M(void, Disable, U) M(void, BlendFunc, U, U) M(void, DepthMask, B) M(void, GenTextures, I, U *)      \
            M(void, BindTexture, U, U) M(void, TexParameteri, U, U, I) M(void, TexImage2D, U, I, I, I, I, I, \
                                                                         U, U, const void *)                 \
                M(void, CopyTexSubImage2D, U, I, I, I, I, I, I,                                              \
                  I) M(void, ActiveTexture, U) M(void, GenBuffers, I, U *) M(void, BindBuffer, U, U)         \
                    M(void, BufferData, U, intptr_t, const void *, U) M(U, CreateShader, U)                  \
                        M(void, ShaderSource, U, I, const char **, const int *) M(void, CompileShader, U)    \
                            M(void, GetShaderiv, U, U, I *) M(void, GetShaderInfoLog, U, I, I *, char *)     \
                                M(U, CreateProgram) M(void, AttachShader, U, U) M(void, LinkProgram, U) M(   \
                                    void, GetProgramiv, U, U, I *) M(void, GetProgramInfoLog, U,             \
                                                                     I, I *, char *) M(void, UseProgram, U)  \
                                    M(I, GetUniformLocation, U, const char *) M(void, Uniform1f, I, F)       \
                                        M(void, Uniform1i, I, I) M(void, Uniform2f, I, F, F)                 \
                                            M(void, Uniform3f, I, F, F, F) M(void, Uniform4f, I, F, F, F, F) \
                                                M(void, BindAttribLocation, U, U, const char *)              \
                                                    M(void, EnableVertexAttribArray, U)                      \
                                                        M(void, VertexAttribPointer, U, I, U, B, I,          \
                                                          const void *) M(void, DrawArrays, U, I, I)         \
                                                            M(void, ReadPixels, I, I, I, I, U, U, void *)    \
                                                                M(U, GetError) M(const B *, GetString, U)
#define MESH_REFS(M) M(void, DrawElements, U, I, U, const void *)
#ifdef __wasm__
#include "../web/imports.h"
#else
#define DECLARE(ret, name, ...) ret(API *gl##name)(__VA_ARGS__);
GL_REFS(DECLARE)
MESH_REFS(DECLARE)
#define LOAD(ret, name, ...)                                                                                 \
    gl##name = (decltype(gl##name))loadGL("gl" #name);                                                       \
    if (!gl##name)                                                                                           \
        fail("OpenGL 2.1 required. Missing gl" #name);
void glInit() {
    GL_REFS(LOAD)
    MESH_REFS(LOAD)
}
#endif
const U TEX = 3553, RGB = 6407, RGBA = 6408, DEPTH = 2929, BLEND = 3042, BUFFER = 34962;
void bind(int slot, U tex) {
    glActiveTexture(33984 + slot);
    glBindTexture(TEX, tex);
}
U texture(int w, int h, U fmt, const void *data, bool tile = false, bool mips = false) {
    U t;
    glGenTextures(1, &t);
    bind(0, t);
    glTexParameteri(TEX, 10241, mips ? 9987 : 9729);
    glTexParameteri(TEX, 10240, 9729);
    glTexParameteri(TEX, 10242, tile ? 10497 : 33071);
    glTexParameteri(TEX, 10243, tile ? 10497 : 33071);
#ifdef __wasm__
    // Browser image decoding goes directly to the texture. Avoid extra RGBA
    // copies of the JPEGs in linear memory, especially on integrated GPUs.
    if (fmt == RGB)
        glPhoto(int(uintptr_t(data)) - 1);
    else {
        bool red = fmt == 6409; // legacy LUMINANCE -> R8
        glTexImage2D(TEX, 0, red ? 0x8229 : fmt, w, h, 0, red ? 0x1903 : fmt, 5121, data);
    }
    if (mips)
        glGenerateMipmap(TEX);
#else
    if (mips)
        glTexParameteri(TEX, 33169, 1); // GL_GENERATE_MIPMAP on compatibility contexts
    glTexImage2D(TEX, 0, fmt, w, h, 0, fmt, 5121, data);
#endif
    return t;
}
U shader(U type, const char *s, bool opaque = false) {
    U a = glCreateShader(type);
#ifdef __wasm__
    // Share shader bodies with the desktop renderer.
    const char *lines[] = {
        "#version 300 es\nprecision highp float;\nprecision highp int;\n#define texture2D texture\n",
        type == 35633 ? "#define attribute in\n#define varying out\n"
                      : "#define varying in\nout vec4 outColor;\n#define gl_FragColor outColor\n",
        opaque ? "#define OPAQUE\n" : "", strchr(s, '\n') + 1};
    glShaderSource(a, 4, lines, 0);
#else
    if (opaque) {
        const char *lines[] = {"#version 120\n#define OPAQUE\n", strchr(s, '\n') + 1};
        glShaderSource(a, 2, lines, 0);
    } else
        glShaderSource(a, 1, &s, 0);
#endif
    glCompileShader(a);
    // WebGL batches shader validation in the host after program linking.
#ifndef __wasm__
    int ok;
    glGetShaderiv(a, 35713, &ok);
    if (!ok) {
        char log[4096] = {};
        glGetShaderInfoLog(a, 4095, 0, log);
        fail(log);
    }
#endif
    return a;
}
U program(const char *v, const char *f, bool opaque = false) {
    U a = glCreateProgram();
    glAttachShader(a, shader(35633, v));
    glAttachShader(a, shader(35632, f, opaque));
    const char *names[] = {"position", "normal", "tint", "coord"};
    for (U i = 0; i < 4; i++)
        glBindAttribLocation(a, i, names[i]);
    glLinkProgram(a);
#ifndef __wasm__
    I ok;
    glGetProgramiv(a, 35714, &ok);
    if (!ok) {
        char log[4096] = {};
        glGetProgramInfoLog(a, 4095, 0, log);
        fail(log);
    }
#endif
    return a;
}
U prog;
void use(U p) {
    glUseProgram(prog = p);
}
I loc(const char *s) {
    return glGetUniformLocation(prog, s);
}
void uniform(const char *s, V a) {
    glUniform3f(loc(s), a.x, a.y, a.z);
}
void uni(const char *s, float a) {
    glUniform1f(loc(s), a);
}
struct Vertex {
    V p, n, c, uv;
};
#ifdef __wasm__
#include "../web/mesh.h"
#endif
struct Batch {
    U buf;
    int count, solid;
    U elements;
    int depthCount;
#ifdef __wasm__
    U vao, indexType;
    visibility::Mesh *mesh;
#endif
};
Vertex *verts;
int count;
const int MAXV = 600000;
void vertexLayout() {
    for (int j = 0; j < 4; j++) {
        glEnableVertexAttribArray(j);
        glVertexAttribPointer(j, 3, 5126, 0, sizeof(Vertex), (void *)(j * sizeof(V)));
    }
}
void upload(Batch &b, bool stream = false, bool partition = false) {
#ifdef __wasm__
    bool fresh = !b.vao;
    if (fresh)
        glGenVertexArrays(1, &b.vao);
    glBindVertexArray(b.vao);
#endif
    if (!b.buf)
        glGenBuffers(1, &b.buf);
    glBindBuffer(BUFFER, b.buf);
#ifdef __wasm__
    if (fresh)
        vertexLayout();
#endif
    b.count = count;
    b.solid = count;
    // Partition world batches by coverage. Printed letters and dust have alpha
    // cutouts, so only the solid range belongs in the depth prepass.
    if (!stream || partition)
        for (int i = 0; i < b.solid;) {
            int m = int(verts[i].uv.z);
            if (m != 4 && m != 6 && m != 9) {
                i += 3;
                continue;
            }
            b.solid -= 3;
            for (int k = 0; k < 3; k++) {
                Vertex t = verts[i + k];
                verts[i + k] = verts[b.solid + k];
                verts[b.solid + k] = t;
            }
        }
    int size = count;
#ifdef __wasm__
    b.indexType = stream ? 0 : 5125;
    if (stream && partition && count <= visibility::maxShortVertices) {
        size = visibility::indexStream(verts, b.count, b.solid);
        if (!b.elements)
            glGenBuffers(1, &b.elements);
        glBindBuffer(34963, b.elements);
        glBufferData(34963, b.count * sizeof(unsigned short), visibility::stream, 35040);
        b.indexType = 5123;
    }
#endif
    // Immutable batches reuse the shared corners of each panel, flange
    // and tube. Only broad faces earn a place in the early depth pass.
    // Fine details remain in the color pass with LEQUAL depth testing.
    if (!stream && count > 0) {
        U *indices = (U *)malloc(2 * count * sizeof(U));
        if (!indices)
            fail("Could not allocate mesh indices");
#ifdef __wasm__
        visibility::VertexCache cache;
        for (int i = 0; i < count; i++)
            indices[i] = cache.insert(verts, i);
        size = cache.unique;
#else
        size = 0;
        for (int i = 0; i < count; i++) {
            int j = size;
            while (j > 0 && size - j < 24 && memcmp(verts + i, verts + j - 1, sizeof(Vertex)))
                --j;
            if (j > 0 && size - j < 24)
                indices[i] = j - 1;
            else {
                indices[i] = size;
                verts[size++] = verts[i];
            }
        }
#endif
        b.depthCount = 0;
        for (int j = 0; j < b.solid; j += 3) {
            V p = verts[indices[j]].p;
            V cross = (verts[indices[j + 1]].p - p).cross(verts[indices[j + 2]].p - p);
            if (cross.dot(cross) < .0004f)
                continue;
            for (int k = 0; k < 3; k++)
                indices[count + b.depthCount++] = indices[j + k];
        }
        if (!b.elements)
            glGenBuffers(1, &b.elements);
        glBindBuffer(34963, b.elements);
#ifdef __wasm__
        // Room batches opt in. Other immutable batches retain their full
        // 32-bit index range and have no station visibility assumptions.
        if (partition && size <= visibility::maxShortVertices) {
            b.indexType = 5123;
            b.mesh = visibility::Mesh::build(verts, indices, b.solid, count, b.depthCount);
            glBufferData(34963, (count + b.depthCount) * sizeof(unsigned short), b.mesh->source, 35048);
        } else
#endif
            glBufferData(34963, (count + b.depthCount) * sizeof(U), indices, 35044);
        free(indices);
    }
    glBufferData(BUFFER, size * sizeof(Vertex), verts, stream ? 35040 : 35044);
    count = 0;
}
void draw(Batch b, bool solidsOnly = false, int first = 0, bool depthPass = false) {
    if (first >= b.count)
        return;
#ifdef __wasm__
    U type = b.indexType;
    glBindVertexArray(b.vao);
#else
    U type = b.elements ? 5125 : 0;
    glBindBuffer(BUFFER, b.buf);
    vertexLayout();
    if (b.elements)
        glBindBuffer(34963, b.elements);
#endif
    int length = (solidsOnly ? b.solid : b.count) - first;
    if (depthPass && type) {
        first = b.count;
        length = b.depthCount;
    }
    if (length <= 0)
        return;
    if (type) {
        uintptr_t stride = type == 5123 ? sizeof(unsigned short) : sizeof(U);
        glDrawElements(4, length, type, (void *)(first * stride));
    } else
        glDrawArrays(4, first, length);
}
#ifdef __wasm__
void filterRoom(Batch &b) {
    if (!b.mesh || !b.mesh->update(b.solid, b.count, b.depthCount) || !b.count)
        return;
    glBindVertexArray(b.vao);
    glBufferData(34963, (b.count + b.depthCount) * sizeof(unsigned short), b.mesh->dest, 35048);
}
#endif
Batch scratch;
void flush() {
    if (count) {
        upload(scratch, true);
        draw(scratch);
    }
}
void quad(V a, V b, V c, V d, V n, V col, int mat = 0, float u = 0, float v = 0, float r = 1, float s = 1) {
    if (count + 6 > MAXV)
        fail("Scene vertex limit");
    float m = float(mat);
    Vertex A = {a, n, col, {u, v, m}}, D = {d, n, col, {u, s, m}}, C = {c, n, col, {r, s, m}};
    verts[count++] = A;
    verts[count++] = {b, n, col, {r, v, m}};
    verts[count++] = C;
    verts[count++] = C;
    verts[count++] = D;
    verts[count++] = A;
}
void plane(V p, V a, V b, V color, int mat = 0) {
    V n = b.cross(a).unit();
    a = a * .5f;
    b = b * .5f;
    quad(p - a + b, p + a + b, p + a - b, p - a - b, n, color, mat);
}
// Only animated fixtures and hands know the viewer position at mesh
// construction time. Station geometry remains valid from both directions.
bool liveGeometry = false;
extern V eye;
void solid(V p, V a, V b, V c, V color, int mat = 0) {
    if (liveGeometry) {
        V v = eye - p;
        auto face = [&](V axis, V x, V y) {
            float distance = axis.dot(v);
            if (fabsf(distance) > .5f * axis.dot(axis))
                plane(p + axis * (distance > 0 ? .5f : -.5f), x, y, color, mat);
        };
        face(c, a, b);
        face(a, c, b);
        face(b, a, c);
        return;
    }
    for (float s = -.5f; s < 1; s += 1) {
        plane(p + c * s, a, b, color, mat);
        plane(p + a * s, c, b, color, mat);
        plane(p + b * s, a, c, color, mat);
    }
}
void box(V p, float w, float h, float l, V c, int mat = 0) {
    solid(p, X * w, Y * h, Z * l, c, mat);
}
// Smooth turned steel sides with independent normals at the ends. The caps
// use one triangle per sector, with a continuous circular UV projection.
void rod(V a, V b, float r, V col, int mat = 0, int steps = 12) {
    if (count + 12 * steps > MAXV)
        fail("Scene vertex limit");
    V axis = (b - a).unit(), u = axis.cross(fabsf(axis.y) > .9f ? X : Y).unit(), v = axis.cross(u);
    float m = mat == 0 ? 14 : mat;
    V toEye = eye - a;
    int cap = !liveGeometry ? 0 : axis.dot(toEye) < 0 ? -1 : axis.dot(eye - b) > 0 ? 1 : 2;
    float pitch = 2 * PI / steps, c = cosf(pitch), s = sinf(pitch), x = 1, y = 0;
    V p = u;
    for (int j = 0; j < steps; j++) {
        float X2 = x * c - y * s, Y2 = x * s + y * c;
        V q = u * X2 + v * Y2;
        V L = steps > 6 ? p : (p + q).unit(), R = steps > 6 ? q : L;
        float t = float(j) / steps, h = float(j + 1) / steps;
        Vertex A = {a + p * r, L, col, {t, 0, m}}, B = {a + q * r, R, col, {h, 0, m}},
               C = {b + q * r, R, col, {h, 1, m}}, D = {b + p * r, L, col, {t, 1, m}};
        if (!liveGeometry || (p + q).dot(toEye - p * r) > -.0001f) {
            verts[count++] = A;
            verts[count++] = B;
            verts[count++] = C;
            verts[count++] = C;
            verts[count++] = D;
            verts[count++] = A;
        }
        for (int k : signs) {
            if (cap && k != cap)
                continue;
            V ctr = k < 0 ? a : b, n = axis * k;
            verts[count++] = {ctr, n, col, {.5, .5, m}};
            verts[count++] = {ctr + p * r, n, col, {.5f + .5f * x, .5f + .5f * y, m}};
            verts[count++] = {ctr + q * r, n, col, {.5f + .5f * X2, .5f + .5f * Y2, m}};
        }
        x = X2;
        y = Y2;
        p = q;
    }
}
// Chamfered die-cast enclosures. The bevels catch a real specular edge.
void casting(V o, V a, V b, V c, float r, V tint, int mat = 0) {
    V ax[] = {a * .5f, b * .5f, c * .5f}, e[] = {a.unit() * r, b.unit() * r, c.unit() * r};
    V f[] = {ax[0] - e[0], ax[1] - e[1], ax[2] - e[2]};
    for (int i = 0; i < 3; i++) {
        int j = (i + 1) % 3, k = (i + 2) % 3;
        for (int s : signs) {
            plane(o + ax[i] * s, f[j] * 2, f[k] * 2, tint, mat);
            for (int t : signs) {
                V base = o + f[i] * s + f[j] * t;
                plane(base + (e[i] * s + e[j] * t) * .5f, f[k] * 2, e[i] * s - e[j] * t, tint * 1.13f, 14);
            }
        }
    }
    for (int x : signs)
        for (int y : signs)
            for (int z : signs) {
                V h = o + f[0] * x + f[1] * y + f[2] * z;
                V u = e[0] * x, v = e[1] * y, w = e[2] * z;
                quad(h + u, h + v, h + w, h + w, (u + v + w).unit(), tint, 14);
            }
}
void ring(V p, V a, V b, float r, float tube, V col, int mat = 0, int steps = 24) {
    V q = p + a * r;
    for (int j = 1; j <= steps; j++) {
        float t = j * 2 * PI / steps;
        V k = p + (a * cosf(t) + b * sinf(t)) * r;
        rod(q, k, tube, col, mat, 6);
        q = k;
    }
}
struct Glyph {
    short x, y, w, h, l, t, advance;
};
Glyph glyph[4][95];
float sizeF[] = {44, 36, 76, 54};
float width(const char *s, int font, float size, float space = 0) {
    float d = 0;
    for (; *s; s++)
        d += glyph[font][*s - 32].advance * size / (16 * sizeF[font]) + space;
    return d - space;
}
// Text anchors sit on the baseline. Materials 4 and 9 are luminous and printed type.
void letters(V p, V right, V up, const char *s, V color, int font, float size, float space = 0,
             float align = .5f, int mat = 4) {
    p = p - right * (width(s, font, size, space) * align);
    float unit = size / sizeF[font];
    for (; *s; s++) {
        auto &g = glyph[font][*s - 32];
        V a = p + right * (g.l * unit) - up * (g.t * unit), b = a + right * (g.w * unit),
          h = up * (g.h * unit);
        if (*s != ' ')
            quad(a, b, b - h, a - h, up.cross(right).unit(), color, mat, g.x / 1024.f, g.y / 1024.f,
                 (g.x + g.w) / 1024.f, (g.y + g.h) / 1024.f);
        p = p + right * (g.advance * unit / 16 + space);
    }
}
int W = 1280, H = 720, quality = 2;
float aspect = 16 / 9.f, clockS = 0, dt = 0, focal = 1.66f;
V eye = {0, 1.6f, 1}, forward = Z, right = X, up = Y;
void camera(V pos, float yaw, float pitch) {
    eye = pos;
    right = X * cosf(yaw) - Z * sinf(yaw);
    forward = (Z * cosf(yaw) + X * sinf(yaw)) * cosf(pitch) + Y * sinf(pitch);
    up = forward.cross(right);
}
float noiseGrid[512 * 512];
float noise(float x, float y, int m) {
    int i = int(x), j = int(y);
    float a = smooth(x - i), b = smooth(y - j);
    auto at = [m](int i, int j) { return noiseGrid[(i % m) + (j % m) * 512]; };
    return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) +
           (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
}
U fontT, noiseT, skyT, backdropT, materialT;
void loadAssets() {
    static B atlas[1024 * 1024], steel[512 * 512 * 4];
    memcpy(glyph, faceData, sizeof(glyph));
    int j = 0;
    for (int i = sizeof(glyph); i < int(sizeof(faceData)) - 1; i++) {
        if (faceData[i])
            atlas[j++] = faceData[i];
        else
            j += faceData[++i];
    }
    if (j != 1024 * 1024)
        fail("Broken type atlas");
    fontT = texture(1024, 1024, 6409, atlas, false, true);
    for (float &v : noiseGrid)
        v = rnd();
    for (int y = 0; y < 512; y++)
        for (int x = 0; x < 512; x++) {
            int i = (x + y * 512) * 4;
            float f = 0, a = .44f;
            for (int k = 8; k <= 512; k *= 2) {
                f += a * noise(x * k / 512.f, y * k / 512.f, k);
                a *= .58f;
            }
            steel[i] = B(clamp(f) * 255);
            steel[i + 1] = B(rnd() * 255);
            steel[i + 2] = B((noise(x / 32.f, y * .5f, 256) * .65f + rnd() * .35f) * 255);
            steel[i + 3] = B(255 * rnd());
        }
    for (int i = 0; i < 410; i++) {
        int x = int(rnd() * 511), y = int(rnd() * 511);
        float slope = (rnd() - .5f) * .36f;
        int n = int(7 + sq(rnd()) * 115);
        for (int k = 0; k < n; k++)
            if (rnd() > .2f)
                steel[4 * (((x + k) & 511) + 512 * ((y + int(slope * k)) & 511)) + 2] = B(20 * rnd());
    }
    noiseT = texture(512, 512, RGBA, steel, true, true);
    glPixelStorei(3317, 1);
    skyT = texture(1536, 1024, RGB, pixels(0, 1536, 1024), false, true);
#ifndef __wasm__
    backdropT = texture(1672, 941, RGB, pixels(1, 1672, 941), false, true);
#endif
    materialT = texture(1254, 1254, RGB, pixels(2, 1254, 1254), false, true);
    glPixelStorei(3317, 4);
}
