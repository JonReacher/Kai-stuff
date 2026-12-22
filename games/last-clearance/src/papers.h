#pragma once
#include "cases.h"
typedef struct { char row[4][40]; } Papers;
void documents(Papers *page, const Desk *d, const File *f, int tab, int tested, const char *name);
void format(char *out, const char *pattern, ...);
