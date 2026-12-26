#pragma once
// Render directly into textures where supported. The original back-buffer
// path remains available on 2.1 drivers without framebuffer objects.
struct RenderTargets {
    static constexpr U framebuffer = 0x8D40, renderbuffer = 0x8D41;
    static constexpr U color = 0x8CE0, depth = 0x8D00, complete = 0x8CD5;
    U scene = 0, effects = 0, zBuffer = 0;
    bool enabled = false;
    void(API *create)(I, U *);
    void(API *activate)(U, U);
    U(API *status)(U);
    void(API *attach)(U, U, U, U, I);
    void(API *createDepth)(I, U *);
    void(API *bindDepth)(U, U);
    void(API *storage)(U, U, I, I);
    void(API *attachDepth)(U, U, U, U);

    void init() {
#define GET(member, fn)                                                                                      \
    member = (decltype(member))loadGL("gl" #fn);                                                             \
    if (!member)                                                                                             \
    return
        GET(create, GenFramebuffers);
        GET(activate, BindFramebuffer);
        GET(status, CheckFramebufferStatus);
        GET(attach, FramebufferTexture2D);
        GET(createDepth, GenRenderbuffers);
        GET(bindDepth, BindRenderbuffer);
        GET(storage, RenderbufferStorage);
        GET(attachDepth, FramebufferRenderbuffer);
#undef GET
        create(1, &scene);
        create(1, &effects);
        createDepth(1, &zBuffer);
        enabled = true;
    }
    void target(U buffer, U texture) {
        if (!enabled)
            return;
        activate(framebuffer, buffer);
        if (buffer)
            attach(framebuffer, color, TEX, texture, 0);
    }
    void resize(int w, int h, U sceneTex, U bloomTex) {
        if (!enabled)
            return;
        target(scene, sceneTex);
        bindDepth(renderbuffer, zBuffer);
        storage(renderbuffer, 0x81A6, w, h);
        attachDepth(framebuffer, depth, renderbuffer, zBuffer);
        bool ready = status(framebuffer) == complete;
        target(effects, bloomTex);
        ready = ready && status(framebuffer) == complete;
        target(0, 0);
        enabled = ready;
    }
    void source(int unit, U texture, int width, int height) {
        bind(unit, texture);
        if (!enabled)
            glCopyTexSubImage2D(TEX, 0, 0, 0, 0, 0, width, height);
    }
} targets;
