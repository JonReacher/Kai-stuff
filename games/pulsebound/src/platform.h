// Semitone indices above C3. One square channel carries the arpeggio,
// the other plays short game cues. The web host receives the same score.
#if defined(GBA) || defined(__wasm__)
static int melody(void) {
    static const u8 notes[]={
        10,17,22,26,29,22,26,17, 6,13,18,22,25,18,22,13,
        1,8,13,17,20,13,17,8, 8,15,20,24,27,20,24,15
    };
    int step=screen==PLAY?5:7;
    if(screen==PAUSE||frame%step) return 0;
    return notes[(frame/step)&31];
}
static int tone(void) {
    static const u8 cuePitch[]={0,25,32,6,22,18,29,37,5,3,34,8,39};
    if(screen==REPORT && age>0 && age<16 && age%5==0)
        return cleared?25+age:19-age;
    return sound==CRACK?27+streak:cuePitch[sound];
}
#endif

#ifdef GBA
#define REG16(addr) (*(volatile u16*)(0x04000000+(addr)))
static const char sramMarker[] __attribute__((used,retain))="SRAM_V113";
static void waitVBlank(void) {
    while(REG16(6)>=160) {}
    while(REG16(6)<160) {}
}
static void audio(void) {
    static const u16 freq[]={0,1046,1102,1155,1205,1253,1297,1339,1379,1417,1452,1486,1517,1547,1575,1602,1627,1650,1673,1694,1714,1732,1750,1767,1783,1798,1812,1825,1837,1849,1860,1871,1881,1890,1899,1907,1915,1923,1930,1936,1943};
    REG16(0x84)=muted?0:128;
    if(muted) return;
    REG16(0x80)=0x3377;
    REG16(0x82)=1;
    int fx=tone(),music=melody();
    if(fx) {
        REG16(0x60)=0;
        REG16(0x62)=sound==SHOCK||sound==HURT?0xb480:0x8140;
        REG16(0x64)=0x8000|freq[fx];
    }
    if(music) {
        REG16(0x68)=0x2280;
        REG16(0x6c)=0x8000|freq[music];
    }
}
void game(void) {
    volatile u8 *sram=(volatile u8*)0x0e000000;
    REG16(0)=0x80;
    for(int i=0;i<32;i++) saveBytes[i]=sram[i];
    init();
    for(unsigned i=0;i<sizeof(palette)/2;i++) ((volatile u16*)0x05000000)[i]=palette[i];
    int page=0;
    waitVBlank();
    for(;;) {
        // Timer 0 runs at CPU/64, or 4389 counts per scanout.
        REG16(0x102)=0;
        REG16(0x100)=0;
        REG16(0x102)=0x81;
        video=(u16*)(page?0x0600a000u:0x06000000u);
        update(~REG16(0x130)&1023,0,0,0);
        audio();
        if(dirty) {
            for(int i=0;i<32;i++) sram[i]=saveBytes[i];
            dirty=0;
        }
        render();
        while(REG16(0x100)<8700) {}
        while(REG16(6)<160) {}

        REG16(0)=0x404|(page<<4);
        page^=1;
    }
}
#elif defined(__wasm__)
static u16 pixels[19200];
#define EXPORT __attribute__((visibility("default")))
EXPORT u16 *buffer(void) { return pixels; }
EXPORT const u16 *colors(void) { return palette; }
EXPORT u8 *storage(void) { return saveBytes; }
EXPORT int state(void) { return screen; }
EXPORT int silent(void) { return muted; }
EXPORT void boot(void) { video=pixels; init(); render(); }
EXPORT int tick(int keys,int x,int y,int action) {
    update(keys,x,y,action);
    render();
    int events=tone()|(dirty<<8)|(melody()<<9);
    dirty=0;
    return events;
}
#endif
