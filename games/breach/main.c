#include "engine.h"

enum { WIDTH=22, HEIGHT=14, CELLS=WIDTH*HEIGHT };
typedef struct {
    const char *name,*dispatch;
    int floor;
    char map[CELLS];
} Mission;
#include "build/levels.h"
enum { TITLE, FILES, MANUAL, BRIEF, PLAY, ORDERS, PAUSE, REPORT, END, ACADEMY, EDITOR };
enum { STORY, SHUFFLE, IRON, PRACTICE, CUSTOM };
static char custom[CELLS];
static int screen,mode,level,choice,page,streak;
static void title(void){
    DISPLAY=BLANK;
    dma(VRAM,splash,sizeof(splash));
    screen=TITLE;
    display=TITLE_BG;
    choice=0;
    used=0;
}

#include "play.h"
#include "screens.h"
#include "academy.h"

void game(void){
    init();
    readSave();
    title();
    for(;;){
        present();
        random16();
        if(screen==TITLE) music();
        if(screen!=PLAY && (pressed&255)) tone(1830,0x5100);
        switch(screen){
            case TITLE: home(); break;
            case FILES: files(); break;
            case MANUAL: guide(); break;
            case BRIEF: brief(); break;
            case PLAY: update(); break;
            case ORDERS: orders(); break;
            case PAUSE: pauseMap(); break;
            case REPORT: report(); break;
            case ACADEMY: academy(); break;
            case EDITOR: editor(); break;
            case END: credits(); break;
        }
    }
}
