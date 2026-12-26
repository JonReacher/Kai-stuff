#pragma once
#include "tools.h"
const char *maps[] = {"North Quay", "Juniper Row", "Market Street", "High Beam", "Saltworks"};
const char *siteType[] = {"Industrial complex", "Suburban neighborhood", "Downtown district",
                          "Construction site", "Coastal facility"};
struct Site : Play {
    void house(int x, int z, Byte m) {
        floorPlan(x, 8, z, 44, 38, m, false, false);
        for (int i = 0; i < 11; i++)
            for (int a : {-1, 1}) {
                fill(x - 2, 24 + i, z + (a < 0 ? -2 + i * 2 : 39 - i * 2), 48, 1, 3, Tile);
                if (i < 10)
                    for (int k : {x, x + 43})
                        fill(k, 24 + i, z + i * 2, 1, 1, 38 - 4 * i, m);
            }
        fill(x + 7, 24, z + 10, 4, 14, 4, Brick);
        fill(x + 4, 8, z + 5, 6, 2, 10, Oak);
        fill(x + 4, 10, z + 5, 6, 1, 10, Cream);
        fill(x + 4, 11, z + 8, 6, 1, 7, Blue);
        for (int i = 0; i < 4; i++) {
            fill(x + 2 + 3 * i, 8, z + 27, 3, 3, 4, Teal);
            fill(x + 2 + 3 * i, 11, z + 27, 3, 1, 4, White);
        }
        fill(x + 8, 12, z + 28, 3, 1, 2, Ink);
        fill(x + 19, 8, z + 28, 4, 3, 4, Oak);
        int a = x + 47;
        fill(a, 8, z + 9, 22, 15, 29, Paint);
        fill(a + 1, 8, z + 10, 20, 14, 27, Air);
        fill(a + 2, 8, z + 37, 18, 11, 1, m);
        fill(a - 1, 23, z + 8, 24, 1, 31, Slate);
        for (int i = 0; i < 72; i++) {
            if (i >= 17 && i <= 27)
                continue;
            if (i > 45)
                break;
            fill(x + i, 8, z + 45, 1, i % 2 ? 3 : 5, 1, Paint);
        }
        tree(x - 3, z + 30);
        prop({float(a + 7), 8, float(z + 13)}, CRATE);
    }
    void suburb() {
        base();
        for (int x : {16, 151})
            for (int z : {21, 107, 177})
                fill(x, 7, z, 83, 1, 55, Grass);
        house(26, 21, Teal);
        house(157, 21, Brick);
        house(29, 106, Paint);
        house(159, 106, Copper);
        house(21, 177, Brick);
        house(158, 177, Teal);
        for (int a : {18, 151})
            for (int i = 0; i < 5; i++)
                fill(a, 8, 111 + i * 5, 4, 3, 4, Moss);
    }
    void cafe(int x, int z) {
        office(x, z, 3, Stone, 46, 44);
        for (int i = 0; i < 44; i++)
            fill(x + 1 + i, 19, z + 44, 1, 2, 7, i % 6 < 3 ? Red : Paint);
        for (int i = 0; i < 4; i++) {
            int a = x + 4 + i * 11;
            fill(a + 2, 8, z + 54, 1, 4, 1, Steel);
            fill(a, 12, z + 52, 5, 1, 5, Wood);
            for (int d : {-3, 6})
                fill(a + d, 8, z + 53, 2, 2, 3, Teal);
        }
    }
    void frameSite(int x, int z, int w, int l, int stories) {
        for (int i = 0; i < stories; i++) {
            int y = G + i * 16;
            for (int a = 0; a <= w; a += 16)
                for (int b = 0; b <= l; b += 16)
                    fill(x + a, y, z + b, 3, 15, 3, Crete);
            fill(x, y + 14, z, w + 3, 2, l + 3, White);
            fill(x + 4, y + 14, z + 12, 7, 2, 15, Air);
            stairs(x + 4, y, z + 28, 16);
            for (int a = 0; a <= w; a += 8)
                fill(x + a, y, z + l + 4, 1, 18, 1, Gold);
            fill(x, y + 12, z + l + 3, w + 1, 1, 4, Wood);
            fill(x, y + 16, z + l + 4, w + 1, 1, 1, Rust);
        }
    }
    void city() {
        base();
        cafe(25, 101);
        cafe(163, 102);
        office(22, 17, 3, Brick, 66, 46);
        office(154, 17, 4, Slate, 59, 44);
        office(13, 181, 2, Teal);
        frameSite(169, 176, 48, 48, 2);
        for (int i = 0; i < 5; i++) {
            fill(75, 7, 175 + i * 12, 28, 1, 1, Paint);
            prop({93, 8, float(175 + i * 12)}, BARREL);
        }
        for (int x : {113, 138})
            for (int j = 0; j < 6; j++)
                fill(x, 7, 77 + j * 4, 9, 1, 2, White);
    }
    void works() {
        base();
        frameSite(21, 104, 64, 48, 3);
        frameSite(161, 16, 48, 48, 2);
        gantry(36, 68);
        office(158, 111, 1, Paint);
        tower();
        for (int i = 0; i < 5; i++) {
            fill(17, 8 + i * 2, 24 + i * 4, 56, 2, 4, Wood);
            fill(17, 8, 24 + i * 4, 2, i * 2, 4, Oak);
            fill(70, 8, 24 + i * 4, 2, i * 2, 4, Oak);
        }
        for (int j = 0; j < 12; j++)
            fill(181 + j, 8 + j, 180 + j, 48 - 2 * j, 1, 46 - 2 * j, Sand);
        container(20, 180, Teal);
        container(212, 123, Rust);
    }
    void coast() {
        base(true);
        warehouse(24, 104);
        office(26, 19, 2, Teal, 55, 44);
        gantry(35, 68);
        for (int z : {27, 103, 171}) {
            for (int i = 0; i < 3; i++)
                container(153 + i * 15, z, i == 0 ? Blue : Rust);
            fill(193, 7, z + 10, 51, 1, 11, Wood);
            for (int i = 0; i < 4; i++)
                for (int a : {9, 20})
                    fill(196 + 15 * i, 1, z + a, 2, 9, 2, Oak);
            // Moored workboat with a cabin and stern deck
            fill(207, 4, z - 4, 27, 4, 12, Blue);
            fill(207, 7, z - 4, 27, 1, 12, Paint);
            fill(210, 8, z - 3, 12, 7, 10, Cream);
            fill(209, 11, z - 3, 14, 3, 10, Glass);
            fill(209, 15, z - 4, 14, 1, 12, Rust);
            fill(215, 16, z + 1, 1, 10, 1, Steel);
            fill(215, 25, z + 1, 4, 2, 1, Red);
            fill(208, 7, z + 7, 2, 1, 4, Wood);
        }
    }
    void resetMap(int id, bool graphics = true) {
        gpu = graphics;
        state.map = id;
        switch (id) {
        case 0:
            industry();
            break;
        case 1:
            suburb();
            break;
        case 2:
            city();
            break;
        case 3:
            works();
            break;
        case 4:
            coast();
            break;
        }
        if (id == 0 || id == 3) {
            vehicle(0, {100, 8, 192}, -.48f);
            vehicle(1, {163, 8, 197}, .15f);
            vehicle(2, {107, 8, 174}, .23f);
            vehicle(3, {76, 8, 212}, .32f);
            vehicle(4, {52, 8, 222});
            vehicle(5, {223, 8, 86});
            vehicle(6, {134, 8, 114});
            if (id == 0) {
                cars[5]->body->move({224, 10.7, 93}, QuaternionFromAxisAngle(up, PI * .5f));
                cars[5]->pose();
            }
        } else {
            vehicle(6, {125, 8, 175});
            vehicle(1, {138, 8, 58});
            vehicle(0, {103, 8, 208});
            if (id == 4) {
                vehicle(2, {71, 8, 189});
                vehicle(4, {112, 8, 60});
            }
        }
        if (id == 1 || id == 2)
            spawn = {128, 8.1, 213};
        pl.spawn(*this, spawn);
        pl.yaw = -.4f;
        pl.pitch = -.05f;
        flush(true);
    }
};
