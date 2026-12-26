#include "interface.h"
#include "audio.h"
#include "pad.h"
#define WIN32_LEAN_AND_MEAN
#define NOMINMAX
#include <windows.h>
#include <mmsystem.h>
#include <wincodec.h>
#include <xinput.h>
HWND hwnd;
HDC dc;
HGLRC rc;
bool active = true, keys[256], hit[256];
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
const unsigned char *pixels(int id, int w, int h) {
    // One staging buffer shared across the three embedded JPGs.
    static B bytes[1672 * 941 * 3];
    const B *data[] = {skyData, backdropData, materialData};
    DWORD sizes[] = {sizeof(skyData) - 1, sizeof(backdropData) - 1, sizeof(materialData) - 1};
    if (size_t(w * h * 3) > sizeof(bytes))
        fail("Unexpected texture size");
    IWICImagingFactory *factory = nullptr;
    IWICStream *stream = nullptr;
    IWICBitmapDecoder *decoder = nullptr;
    IWICBitmapFrameDecode *frame = nullptr;
    IWICFormatConverter *fmt = nullptr;
    CoInitializeEx(nullptr, COINIT_APARTMENTTHREADED);
    if (FAILED(CoCreateInstance(CLSID_WICImagingFactory, nullptr, CLSCTX_INPROC_SERVER,
                                IID_IWICImagingFactory, (void **)&factory)) ||
        FAILED(factory->CreateStream(&stream)) ||
        FAILED(stream->InitializeFromMemory((BYTE *)data[id], sizes[id])) ||
        FAILED(factory->CreateDecoderFromStream(stream, nullptr, WICDecodeMetadataCacheOnLoad, &decoder)) ||
        FAILED(decoder->GetFrame(0, &frame)) || FAILED(factory->CreateFormatConverter(&fmt)) ||
        FAILED(fmt->Initialize(frame, GUID_WICPixelFormat24bppRGB, WICBitmapDitherTypeNone, nullptr, 0,
                               WICBitmapPaletteTypeCustom)) ||
        FAILED(fmt->CopyPixels(nullptr, w * 3, w * h * 3, bytes)))
        fail("Could not decode a station texture.");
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
    case WM_MOUSEWHEEL:
        in.cycle = GET_WHEEL_DELTA_WPARAM(k) > 0 ? -1 : 1;
        controller = false;
        return 0;
    case WM_RBUTTONDOWN:
        controller = false;
        keys[2] = true;
        hit[2] = true;
        return 0;
    case WM_RBUTTONUP:
        keys[2] = false;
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
using PadWrite = DWORD(WINAPI *)(DWORD, XINPUT_VIBRATION *);
PadWrite writePad;
int activePad = -1;
PadState padState;
void motors(bool enabled) {
    static WORD low = 0, high = 0;
    if (!writePad || activePad < 0)
        return;
    V r = enabled ? rumble() : V{};
    WORD a = WORD(r.x * 62000), b = WORD(r.y * 57000);
    if (a != low || b != high) {
        XINPUT_VIBRATION v = {a, b};
        writePad(activePad, &v);
        low = a;
        high = b;
    }
}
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
    in.use = keys[1] || hit[1];
    in.accept = hit[VK_RETURN] || hit[VK_SPACE];
    in.click = hit[1];
    in.back = hit[VK_ESCAPE];
    in.kit = hit[VK_TAB] || hit['I'];
    in.scan = hit['Q'];
    in.stow = hit['R'];
    in.swap = hit[2];
    in.focus = keys[2] ? 1.f : 0.f;
    in.crouch = hit['C'] || hit[VK_CONTROL];
    in.fast = keys[VK_SHIFT];
    for (int i = 0; i < slots; i++)
        if (hit['1' + i])
            in.quick = i + 1;
    in.flash = hit['F'];
    in.full = hit[VK_F11];
    in.preset = hit[VK_F2];
    in.stats = hit[VK_F3];
    in.prev = hit[VK_UP] || hit['W'];
    in.next = hit[VK_DOWN] || hit['S'];
    in.minus = hit[VK_LEFT] || hit['A'];
    in.plus = hit[VK_RIGHT] || hit['D'];
    static DWORD pollAt[4];
    static unsigned prevPacket[4];
    if (!readPad)
        return;
    DWORD now = GetTickCount();
    XINPUT_STATE sample[4] = {};
    int chosen = -1;
    for (int k = 0; k < 4; k++) {
        if (pollAt[k] && LONG(now - pollAt[k]) < 0)
            continue;
        if (readPad(k, &sample[k]) != ERROR_SUCCESS) {
            pollAt[k] = now + 1100;
            if (k == activePad) {
                motors(false);
                activePad = -1;
                padState.reset();
                controller = false;
                if (mode == PLAY)
                    change(PAUSE);
            }
            continue;
        }
        pollAt[k] = 0;
        auto &q = sample[k].Gamepad;
        bool input = q.wButtons || q.bRightTrigger > 57 || q.bLeftTrigger > 27 ||
                     stick(q.sThumbLX, q.sThumbLY, .18f).len() > .04f ||
                     stick(q.sThumbRX, q.sThumbRY, .16f).len() > .04f;
        if (chosen < 0 || k == activePad)
            chosen = k;
        if (input && sample[k].dwPacketNumber != prevPacket[k] && k != activePad) {
            motors(false);
            activePad = chosen = k;
            padState.reset(false);
        }
        prevPacket[k] = sample[k].dwPacketNumber;
    }
    if (chosen < 0)
        return;
    if (chosen != activePad) {
        motors(false);
        activePad = chosen;
        padState.reset(false);
    }
    auto &q = sample[activePad].Gamepad;
    if (applyPad(
            padState,
            {q.wButtons, q.sThumbLX, q.sThumbLY, q.sThumbRX, q.sThumbRY, q.bLeftTrigger, q.bRightTrigger},
            in))
        controller = true;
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
// Write a new record first. Interrupted writes never replace a usable shift.
WCHAR profilePath[MAX_PATH], staging[MAX_PATH];
Profile previousProfile = {};
bool loadProfile() {
    WCHAR dir[MAX_PATH];
    DWORD n = GetEnvironmentVariableW(L"LOCALAPPDATA", dir, MAX_PATH);
    if (!n || n > MAX_PATH - 35) {
        saveFailed = true;
        return false;
    }
    lstrcatW(dir, L"\\Earthshift");
    CreateDirectoryW(dir, nullptr);
    lstrcpyW(profilePath, dir);
    lstrcatW(profilePath, L"\\relay09.dat");
    lstrcpyW(staging, dir);
    lstrcatW(staging, L"\\relay09.tmp");
    HANDLE h = CreateFileW(profilePath, GENERIC_READ, FILE_SHARE_READ, nullptr, OPEN_EXISTING, 0, nullptr);
    if (h == INVALID_HANDLE_VALUE)
        return false;
    DWORD nread;
    bool ok = ReadFile(h, &previousProfile, sizeof(Profile), &nread, nullptr) && nread == sizeof(Profile);
    CloseHandle(h);
    return ok && previousProfile.load() && previousProfile.fullscreen;
}
void persistProfile() {
    if (!profilePath[0])
        return;
    if (mode != TITLE)
        checkpoint.store();
    Profile profile = {};
    profile.save(full);
    if (!memcmp(&profile, &previousProfile, sizeof profile))
        return;
    saveFailed = true;
    HANDLE h = CreateFileW(staging, GENERIC_WRITE, 0, nullptr, CREATE_ALWAYS, 0, nullptr);
    if (h == INVALID_HANDLE_VALUE)
        return;
    DWORD written;
    bool ok = WriteFile(h, &profile, sizeof profile, &written, nullptr) && written == sizeof profile;
    CloseHandle(h);
    if (ok && MoveFileExW(staging, profilePath, MOVEFILE_REPLACE_EXISTING)) {
        previousProfile = profile;
        saveFailed = false;
    }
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
    if (pad) {
        readPad = (PadRead)GetProcAddress(pad, "XInputGetState");
        writePad = (PadWrite)GetProcAddress(pad, "XInputSetState");
    }
    InitializeCriticalSection(&guard);
    ending = CreateEvent(0, TRUE, FALSE, 0);
    HANDLE audio = CreateThread(0, 0, soundThread, 0, 0, 0);
    if (loadProfile())
        toggleFull();
    ShowWindow(hwnd, SW_SHOW);
    UpdateWindow(hwnd);
    timeBeginPeriod(1);
    double last = seconds(), nextSave = last + 2, presented = 0;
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
        if (now >= nextSave) {
            persistProfile();
            nextSave = now + 2;
        }
        motors(active && running);
        MixState s = gather(active);
        EnterCriticalSection(&guard);
        s.events |= streamState.events;
        streamState = s;
        LeaveCriticalSection(&guard);
        if (!active || W < 8 || H < 8) {
            presented = 0;
            Sleep(45);
            continue;
        }
        render();
        SwapBuffers(dc);
        double stamp = seconds();
        if (mode == PLAY && presented > 0) {
            float elapsed = float((stamp - presented) * 1000.);
            meter.add(elapsed);
            resolution.sample(elapsed);
        }
        presented = mode == PLAY ? stamp : 0;
        double remain = 1. / 60 - (seconds() - last);
        if (remain > .002)
            Sleep(DWORD(remain * 1000 - 1));
    }
    persistProfile();
    motors(false);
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
