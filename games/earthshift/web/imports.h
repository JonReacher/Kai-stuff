#pragma once
// Typed WebAssembly imports. WebGL objects stay in JavaScript, indexed by
// integer names just as in desktop GL. No compatibility context or JS eval.
#define WEB_GL(ret, name, ...)                                                                               \
    extern "C" ret gl##name(__VA_ARGS__) __attribute__((import_module("gl"), import_name(#name)));
GL_REFS(WEB_GL)
MESH_REFS(WEB_GL)
WEB_GL(void, GenerateMipmap, U)
WEB_GL(void, Photo, I)
WEB_GL(void, DepthOnly, void)
WEB_GL(void, RestoreDepth, U, U, I)
WEB_GL(void, PolygonOffset, F, F)
WEB_GL(void, Volume, I, I, I, const void *)
WEB_GL(void, GenFramebuffers, I, U *)
WEB_GL(void, BindFramebuffer, U, U)
WEB_GL(U, CheckFramebufferStatus, U)
WEB_GL(void, FramebufferTexture2D, U, U, U, U, I)
WEB_GL(void, GenRenderbuffers, I, U *)
WEB_GL(void, BindRenderbuffer, U, U)
WEB_GL(void, RenderbufferStorage, U, U, I, I)
WEB_GL(void, FramebufferRenderbuffer, U, U, U, U)
WEB_GL(void, GenVertexArrays, I, U *)
WEB_GL(void, BindVertexArray, U)
#undef WEB_GL
void glInit() {
}
const B *pixels(int id, int, int) {
    return (const B *)(uintptr_t(id) + 1);
}

#define EXPOSE(name) extern "C" __attribute__((export_name(#name)))
#define PLATFORM(ret, name, ...)                                                                             \
    extern "C" ret name(__VA_ARGS__) __attribute__((import_module("host"), import_name(#name)));
