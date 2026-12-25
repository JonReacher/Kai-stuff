#include "interface.h"
#include "audio.h"
#define WIN32_LEAN_AND_MEAN
#define NOMINMAX
#include <windows.h>
#include <mmsystem.h>
#include <wincodec.h>
#include <xinput.h>
HWND hwnd;
HDC dc;
HGLRC rc;
bool active = true, full = false, keys[256], hit[256];
RECT original;
void fail(const char *s) {
    MessageBoxA(0, s, "Earthshift", MB_ICONERROR);
    ExitProcess(1);
}
HMODULE dll;
void *loadGL(const char *name) {
    PROC p = wglGetProcAddress(name);
    if (!p || uintptr_t(p) < 4 || intptr_t(p) == -1)
        p = GetProcAddress(dll, name);
    return (void *)p;
}
const unsigned char *pixels() {
    // Windows Imaging Component, single embedded JPEG.
    static B bytes[1536 * 1024 * 3];
    IWICImagingFactory *factory = nullptr;
    IWICStream *stream = nullptr;
    IWICBitmapDecoder *decoder = nullptr;
    IWICBitmapFrameDecode *frame = nullptr;
    IWICFormatConverter *fmt = nullptr;
    CoInitializeEx(nullptr, COINIT_APARTMENTTHREADED);
    if (FAILED(CoCreateInstance(CLSID_WICImagingFactory, nullptr, CLSCTX_INPROC_SERVER,
                                IID_IWICImagingFactory, (void **)&factory)) ||
        FAILED(factory->CreateStream(&stream)) ||
        FAILED(stream->InitializeFromMemory((BYTE *)skyData, sizeof(skyData) - 1)) ||
        FAILED(factory->CreateDecoderFromStream(stream, nullptr, WICDecodeMetadataCacheOnLoad, &decoder)) ||
        FAILED(decoder->GetFrame(0, &frame)) || FAILED(factory->CreateFormatConverter(&fmt)) ||
        FAILED(fmt->Initialize(frame, GUID_WICPixelFormat24bppRGB, WICBitmapDitherTypeNone, nullptr, 0,
                               WICBitmapPaletteTypeCustom)) ||
        FAILED(fmt->CopyPixels(nullptr, 1536 * 3, sizeof bytes, bytes)))
        fail("Could not load the lunar panorama.");
    fmt->Release();
    frame->Release();
    decoder->Release();
    stream->Release();
    factory->Release();
    CoUninitialize();
    return bytes;
}
void clip() {
    if (!mouseLock || !active) {
        ClipCursor(nullptr);
        return;
    }
    RECT r;
    GetClientRect(hwnd, &r);
    MapWindowPoints(hwnd, 0, (POINT *)&r, 2);
    ClipCursor(&r);
}
void captureMouse(bool on) {
    if (on == mouseLock)
        return;
    mouseLock = on;
    clip();
    ShowCursor(!on);
    if (!on) {
        POINT p = {W / 2, H / 2};
        ClientToScreen(hwnd, &p);
        SetCursorPos(p.x, p.y);
    }
}
void toggleFull() {
    if (!full) {
        GetWindowRect(hwnd, &original);
        MONITORINFO mi = {sizeof mi};
        GetMonitorInfo(MonitorFromWindow(hwnd, MONITOR_DEFAULTTONEAREST), &mi);
        RECT m = mi.rcMonitor;
        SetWindowLongPtr(hwnd, GWL_STYLE, WS_POPUP | WS_VISIBLE);
        SetWindowPos(hwnd, HWND_TOP, m.left, m.top, m.right - m.left, m.bottom - m.top, SWP_FRAMECHANGED);
    } else {
        SetWindowLongPtr(hwnd, GWL_STYLE, WS_OVERLAPPEDWINDOW | WS_VISIBLE);
        auto m = original;
        SetWindowPos(hwnd, 0, m.left, m.top, m.right - m.left, m.bottom - m.top,
                     SWP_FRAMECHANGED | SWP_NOZORDER);
    }
    full = !full;
    clip();
}
LRESULT CALLBACK proc(HWND w, UINT m, WPARAM k, LPARAM l) {
    switch (m) {
    case WM_INPUT:
        if (active && mouseLock) {
            RAWINPUT data = {};
            UINT bytes = sizeof data;
            if (GetRawInputData((HRAWINPUT)l, RID_INPUT, &data, &bytes, sizeof(RAWINPUTHEADER)) == bytes &&
                data.header.dwType == RIM_TYPEMOUSE) {
                in.dx += float(data.data.mouse.lLastX);
                in.dy += float(data.data.mouse.lLastY);
                if (in.dx || in.dy)
                    controller = false;
            }
        }
        break;
    case WM_GETMINMAXINFO:
        ((MINMAXINFO *)l)->ptMinTrackSize = {820, 520};
        return 0;
    case WM_SIZE:
        if (k != SIZE_MINIMIZED) {
            W = LOWORD(l);
            H = HIWORD(l);
            clip();
        }
        return 0;
    case WM_SETFOCUS:
        active = true;
        break;
    case WM_KILLFOCUS:
        active = false;
        memset(keys, 0, sizeof keys);
        memset(hit, 0, sizeof hit);
        if (mode == PLAY)
            change(PAUSE);
        break;
    case WM_KEYDOWN:
        if (k < 256) {
            if (!keys[k])
                hit[k] = true;
            keys[k] = true;
            controller = false;
        }
        return 0;
    case WM_KEYUP:
        if (k < 256)
            keys[k] = false;
        return 0;
    case WM_LBUTTONDOWN:
        controller = false;
        keys[1] = true;
        hit[1] = true;
        return 0;
    case WM_LBUTTONUP:
        keys[1] = false;
        return 0;
    case WM_CLOSE:
        running = false;
        return 0;
    }
    return DefWindowProc(w, m, k, l);
}
using PadRead = DWORD(WINAPI *)(DWORD, XINPUT_STATE *);
PadRead readPad;
void inputs() {
    static POINT last;
    POINT p;
    GetCursorPos(&p);
    ScreenToClient(hwnd, &p);
    in.mx = p.x;
    in.my = p.y;
    in.move = (p.x != last.x || p.y != last.y);
    last = p;
    in.x = keys['D'] - keys['A'];
    in.z = keys['W'] - keys['S'];
    in.turn = keys[VK_RIGHT] - keys[VK_LEFT];
    in.tilt = keys[VK_DOWN] - keys[VK_UP];
    in.use = keys['E'] || keys[1] || hit['E'] || hit[1];
    in.accept = hit[VK_RETURN] || hit[VK_SPACE];
    in.click = hit[1];
    in.back = hit[VK_ESCAPE];
    in.help = hit[VK_TAB];
    in.flash = hit['F'];
    in.full = hit[VK_F11];
    in.preset = hit[VK_F2];
    in.prev = hit[VK_UP] || hit['W'];
    in.next = hit[VK_DOWN] || hit['S'];
    in.minus = hit[VK_LEFT] || hit['A'];
    in.plus = hit[VK_RIGHT] || hit['D'];
    static DWORD nextCheck;
    static WORD old;
    XINPUT_STATE ps = {};
    if (!readPad || (nextCheck && LONG(GetTickCount() - nextCheck) < 0))
        return;
    if (readPad(0, &ps) != ERROR_SUCCESS) {
        nextCheck = GetTickCount() + 1750;
        old = 0;
        controller = false;
        return;
    }
    nextCheck = GetTickCount();
    auto axis = [](SHORT x) { return clamp((fabsf(x / 32768.f) - .19f) / .81f) * (x < 0 ? -1 : 1); };
    auto &a = ps.Gamepad;
    float x = axis(a.sThumbLX), z = axis(a.sThumbLY), dx = axis(a.sThumbRX), dy = axis(a.sThumbRY);
    WORD b = a.wButtons & ~old;
    old = a.wButtons;
    if (x || z || dx || dy || b || a.bRightTrigger > 60)
        controller = true;
    in.x += x;
    in.z += z;
    in.turn += dx * fabsf(dx);
    in.tilt -= dy * fabsf(dy);
    in.accept |= bool(b & XINPUT_GAMEPAD_A);
    in.use |= a.bRightTrigger > 60;
    in.back |= bool(b & (XINPUT_GAMEPAD_START | XINPUT_GAMEPAD_B));
    in.flash |= bool(b & XINPUT_GAMEPAD_Y);
    in.help |= bool(b & XINPUT_GAMEPAD_BACK);
    in.prev |= bool(b & 1);
    in.next |= bool(b & 2);
    in.minus |= bool(b & 4);
    in.plus |= bool(b & 8);
}
CRITICAL_SECTION guard;
MixState streamState;
HANDLE ending;
DWORD WINAPI soundThread(void *) {
    WAVEFORMATEX fmt = {WAVE_FORMAT_PCM, 2, RATE, RATE * 4, 4, 16, 0};
    HWAVEOUT device;
    if (waveOutOpen(&device, WAVE_MAPPER, &fmt, 0, 0, CALLBACK_NULL) != MMSYSERR_NOERROR)
        return 0;
    const int n = 640;
    static Mixer mixer;
    static int16_t buffers[4][2 * n];
    WAVEHDR hdr[4] = {};
    mixer.init();
    for (int j = 0; j < 4; j++) {
        hdr[j].lpData = (LPSTR)buffers[j];
        hdr[j].dwBufferLength = 4 * n;
        waveOutPrepareHeader(device, &hdr[j], sizeof(WAVEHDR));
    }
    int i = 0;
    while (WaitForSingleObject(ending, 3) == WAIT_TIMEOUT) {
        if (hdr[i].dwFlags & WHDR_INQUEUE)
            continue;
        EnterCriticalSection(&guard);
        MixState s = streamState;
        streamState.events = 0;
        LeaveCriticalSection(&guard);
        mixer.buffer(buffers[i], n, s);
        waveOutWrite(device, &hdr[i], sizeof(WAVEHDR));
        i = (i + 1) % 4;
    }
    waveOutReset(device);
    for (auto &h : hdr)
        waveOutUnprepareHeader(device, &h, sizeof h);
    waveOutClose(device);
    return 0;
}
double seconds() {
    LARGE_INTEGER t, f;
    QueryPerformanceCounter(&t);
    QueryPerformanceFrequency(&f);
    return t.QuadPart / double(f.QuadPart);
}
int WINAPI WinMain(HINSTANCE h, HINSTANCE, LPSTR, int) {
    SetProcessDPIAware();
    WNDCLASSA wc = {};
    wc.lpfnWndProc = proc;
    wc.lpszClassName = "Earthshift";
    wc.hInstance = h;
    wc.style = CS_OWNDC;
    wc.hCursor = LoadCursor(0, IDC_ARROW);
    wc.hIcon = LoadIcon(h, MAKEINTRESOURCE(1));
    RegisterClassA(&wc);
    int sw = GetSystemMetrics(SM_CXSCREEN), sh = GetSystemMetrics(SM_CYSCREEN);
    int w = (int)lo(1280, lo(sw * .92f, (sh - 100) * 16.f / 9));
    if (w < 900)
        w = 900;
    RECT r = {0, 0, w, w * 9 / 16};
    AdjustWindowRect(&r, WS_OVERLAPPEDWINDOW, FALSE);
    int wx = r.right - r.left, wy = r.bottom - r.top;
    hwnd = CreateWindowA(wc.lpszClassName, "Earthshift  /  Lunar Relay 09", WS_OVERLAPPEDWINDOW,
                         (sw - wx) / 2, (sh - wy) / 2, wx, wy, 0, 0, h, 0);
    if (!hwnd)
        fail("Could not open a game window.");
    dc = GetDC(hwnd);
    PIXELFORMATDESCRIPTOR pf = {};
    pf.nSize = sizeof pf;
    pf.nVersion = 1;
    pf.dwFlags = PFD_DRAW_TO_WINDOW | PFD_SUPPORT_OPENGL | PFD_DOUBLEBUFFER;
    pf.iPixelType = PFD_TYPE_RGBA;
    pf.cColorBits = 32;
    pf.cDepthBits = 24;
    int pixel = ChoosePixelFormat(dc, &pf);
    if (!pixel || !SetPixelFormat(dc, pixel, &pf) || !(rc = wglCreateContext(dc)) || !wglMakeCurrent(dc, rc))
        fail("Could not start OpenGL. Check the graphics driver.");
    dll = LoadLibraryA("opengl32.dll");
    initRenderer();
    buildStation();
    auto swap = (BOOL(WINAPI *)(int))loadGL("wglSwapIntervalEXT");
    if (swap)
        swap(1);
    RAWINPUTDEVICE raw = {1, 2, 0, hwnd};
    RegisterRawInputDevices(&raw, 1, sizeof raw);
    HMODULE pad = LoadLibraryExA("xinput1_4.dll", nullptr, LOAD_LIBRARY_SEARCH_SYSTEM32);
    if (pad)
        readPad = (PadRead)GetProcAddress(pad, "XInputGetState");
    InitializeCriticalSection(&guard);
    ending = CreateEvent(0, TRUE, FALSE, 0);
    HANDLE audio = CreateThread(0, 0, soundThread, 0, 0, 0);
    ShowWindow(hwnd, SW_SHOW);
    UpdateWindow(hwnd);
    timeBeginPeriod(1);
    double last = seconds();
    while (running) {
        memset(hit, 0, sizeof hit);
        in = {};
        MSG msg;
        while (PeekMessage(&msg, 0, 0, 0, PM_REMOVE)) {
            TranslateMessage(&msg);
            DispatchMessage(&msg);
        }
        double now = seconds();
        dt = clamp(float(now - last), .0001f, .067f);
        last = now;
        if (active && W >= 8 && H >= 8 && running) {
            inputs();
            controls();
            update();
        }
        MixState s = gather(active);
        EnterCriticalSection(&guard);
        s.events |= streamState.events;
        streamState = s;
        LeaveCriticalSection(&guard);
        if (!active || W < 8 || H < 8) {
            Sleep(45);
            continue;
        }
        render();
        SwapBuffers(dc);
        double remain = 1. / 60 - (seconds() - last);
        if (remain > .002)
            Sleep(DWORD(remain * 1000 - 1));
    }
    timeEndPeriod(1);
    SetEvent(ending);
    WaitForSingleObject(audio, INFINITE);
    CloseHandle(audio);
    CloseHandle(ending);
    DeleteCriticalSection(&guard);
    captureMouse(false);
    wglMakeCurrent(nullptr, nullptr);
    wglDeleteContext(rc);
    ReleaseDC(hwnd, dc);
    DestroyWindow(hwnd);
    return 0;
}
